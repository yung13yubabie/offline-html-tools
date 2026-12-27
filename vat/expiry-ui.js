/* Produce one editable notice for a single customer, without sending it. */
const expiryFilter242={days:0,clientId:''};
function expiryEligible242(row,renewed,days,today=localDate()){
 const status=contractEngine220.status(row,today,renewed);
 if(!days)return status==='upcoming';
 return ['active','upcoming'].includes(status)&&row.endDate<=contractEngine220.shiftDay(today,days);
}
function expiryPeriod242(row){
 return (row.startDate?fmtDate(row.startDate)+' 至 ':'到期日 ')+fmtDate(row.endDate);
}
function expiryContact242(client){
 return JSON.stringify([client.id,client.name,client.address,(client.contacts||[]).map(c=>[c.name,c.title||'',c.contact])]);
}
function checkExpiryClient242(client,clients){
 const live=clients.find(row=>row.id===client.id);
 if(!live||expiryContact242(live)!==expiryContact242(client))throw Error('客戶或聯絡資料已變更，請重新整理後核對通知');
}
function saveExpiryGroup242({client,records,content,days},rows,clients,categories){
 checkExpiryClient242(client,clients);
 const renewed=contractEngine220.successors(rows),at=nowISO(),today=localDate();
 if(!records.length||new Set(records.map(row=>row.id)).size!==records.length)throw Error('請重新勾選合約');
 return records.map(baseline=>{
  const current=rows.find(row=>row.id===baseline.id);
  contractEngine220.assertBaseline(current,baseline);
  if(current.clientId!==client.id||!expiryEligible242(current,renewed.has(current.id),days,today))throw Error('合約狀態已變更，請重新核對到期日');
  const notice={mode:'expiry',at,start:current.startDate,end:current.endDate,content};
  const draft={...current,leaseNotices:[...(current.leaseNotices||[]),notice]};
  return contractEngine220.save({current,baseline,draft,clients,categories,at});
 });
}
// Shared by the single-customer composer and the cross-customer batch (batch-misc247.js).
function expiryNoticeText242(client,person,picked){
 const names=c=>[c.name,c.title].filter(Boolean).join(' ');
 const greeting=[client.name,person&&names(person)].filter(Boolean).join(' ');
 const details=picked.map((row,i)=>[`${i+1}. ${row.title}`,row.rental?.address&&'地址：'+row.rental.address,
  (row.startDate?'期間：':'')+expiryPeriod242(row)].filter(Boolean).join('\n'));
 return picked.length?[greeting+' 您好，',client.address&&'客戶地址：'+client.address,
  '以下合約即將到期，請協助確認是否續約。\n',details.join('\n\n'),'\n如已完成續約，請提供新合約，謝謝。'].filter(Boolean).join('\n'):'';
}
function mountExpiry242(root,client,rows,record){
 const contacts=(client.contacts||[]).filter(c=>c.name||c.title||c.contact);
 const names=c=>[c.name,c.title].filter(Boolean).join(' ');
 const many=rows.length>1;
 root.innerHTML=`<div class="expiry-layout242">
  <section class="expiry-details242">
   <h3>核對收件資料</h3>
   <dl>
    <dt>客戶</dt><dd>${esc(client.name)}</dd>
    <dt>聯絡人</dt><dd>${contacts.length?`<select class="select" aria-label="通知聯絡人" data-contact>${contacts.map((c,i)=>`<option value="${i}">${esc([names(c),c.contact].filter(Boolean).join(' · '))}</option>`).join('')}</select>`:'客戶庫未填，將以客戶名稱稱呼'}</dd>
    <dt>客戶地址</dt><dd>${esc(client.address||'客戶庫未填')}</dd>
   </dl>
   <div class="expiry-selection242"><strong>通知合約</strong>${many?'<label><input type="checkbox" data-all checked> 全選</label>':''}<output aria-live="polite"></output></div>
   <div class="expiry-rows242">${rows.map(row=>{
    const last=row.leaseNotices?.findLast(n=>n.mode==='expiry');
    return `<label>${many?`<input type="checkbox" data-item="${esc(row.id)}" checked>`:''}<span><strong>${esc(row.title)}</strong>
     <small>${esc(row.rental?.address||'未填合約地址')}</small><small>${esc(expiryPeriod242(row))}</small>
     ${last?`<small>上次留存 ${esc(fmtDateTime(last.at))}</small>`:''}</span></label>`;
   }).join('')}</div>
  </section>
  <section class="expiry-preview242">
   <div class="expiry-selection242"><h3>訊息預覽</h3><button class="btn small" type="button" data-reset>重新帶入</button></div>
   <textarea class="textarea" aria-label="即將到期訊息" maxlength="12000" rows="11"></textarea>
   <p class="muted small" role="status"></p>
   <div class="expiry-buttons242"><button class="btn" type="button" data-record>存入紀錄</button><button class="btn primary" type="button" data-copy>複製通知</button></div>
  </section></div>`;
 const el=selector=>root.querySelector(selector);
 const items=[...root.querySelectorAll('[data-item]')],all=el('[data-all]'),who=el('[data-contact]');
 const editor=el('textarea'),save=el('[data-record]'),copy=el('[data-copy]'),hint=el('p');
 const selected=()=>rows.filter((_,i)=>!many||items[i].checked);
 let pending=false;
 function sync(){
  const count=selected().length,tooLong=editor.value.length>12000;
  copy.disabled=save.disabled=!count||!editor.value.trim()||tooLong||pending;
  hint.textContent=tooLong?'訊息超過 12,000 字，請減少勾選份數。':!count?'請至少勾選一份合約。':
   '內容可編輯，將留存在 '+count+' 份合約中。此處不會寄出訊息。';
 }
 function generate(){
  const picked=selected(),person=contacts[Number(who?.value)];
  if(all){all.checked=picked.length===rows.length;all.indeterminate=!!picked.length&&!all.checked;}
  el('output').textContent='已選 '+picked.length+'／'+rows.length+' 份';
  editor.value=expiryNoticeText242(client,person,picked);
  editor.disabled=!picked.length;
  sync();
 }
 root.onchange=event=>{
  if(event.target===all)items.forEach(input=>input.checked=all.checked);
  if(event.target.matches('select,input'))generate();
 };
 el('[data-reset]').onclick=generate;
 editor.oninput=sync;
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(editor.value.trim());toast('已複製到期通知');}
  catch{editor.focus();editor.select();toast('已選取通知，請手動複製');}
 };
 save.onclick=async()=>{
  if(pending||save.disabled)return;
  pending=true;sync();
  try{await record(selected(),editor.value.trim());}
  catch(error){toast(error.message||'通知未能儲存');}
  finally{pending=false;sync();}
 };
 generate();
}
function renderExpiry242(){
 const pane=$('#templateExpiryPane'),filter=expiryFilter242;
 const contracts=contracts220(),renewed=contractEngine220.successors(contracts),today=localDate();
 const groups=new Map();
 for(const row of contracts.filter(r=>expiryEligible242(r,renewed.has(r.id),filter.days,today)&&contractRefsReady237(r)).sort((a,b)=>a.endDate.localeCompare(b.endDate))){
  if(!groups.has(row.clientId))groups.set(row.clientId,[]);
  groups.get(row.clientId).push(row);
 }
 if(!groups.has(filter.clientId))filter.clientId=groups.keys().next().value||'';
 // Preserve the current selection and edited text on refresh or after recording.
 // Contact or contract changes must rebuild the draft before another write.
 const key=JSON.stringify([filter,currentDateMode(),[...groups].map(([id,rows])=>[
  expiryContact242(clientById(id)),rows.map(r=>[r.id,r.title,r.rental?.address,r.startDate,r.endDate,r.revision])
 ])]);
 if(pane.expiryKey===key)return;
 pane.expiryKey=key;
 pane.innerHTML=`<section class="expiry-board242">
  <div class="expiry-header242">
   <div><h2>合約到期通知</h2><p class="muted">${groups.size} 位客戶 · 同一客戶可合併通知</p></div>
   <label class="field">到期範圍<select class="select" id="expiryRange242">
    ${[0,30,60,90].map(n=>`<option value="${n}" ${filter.days===n?'selected':''}>${n?'今天起 '+n+' 天內':'依各合約提前月數'}</option>`).join('')}</select></label>
   <label class="field">客戶<select class="select" id="expiryClient242" ${groups.size?'':'disabled'}>
    ${[...groups].map(([id,rows])=>`<option value="${esc(id)}" ${id===filter.clientId?'selected':''}>${esc([clientById(id).code,clientById(id).name].filter(Boolean).join(' '))} · ${rows.length} 份</option>`).join('')||'<option>尚無符合客戶</option>'}</select></label>
  </div>
  <div id="expiryComposer242">${groups.size?'':'<p class="expiry-empty242">目前沒有即將到期的合約。可調整到期範圍，自有、已續約及結案合約不列入。</p>'}</div>
 </section>`;
 $('#expiryRange242').onchange=e=>{filter.days=Number(e.target.value);renderExpiry242();$('#expiryRange242').focus();};
 $('#expiryClient242').onchange=e=>{filter.clientId=e.target.value;renderExpiry242();$('#expiryClient242').focus();};
 if(!groups.size)return;
 const client=clone(clientById(filter.clientId)),days=filter.days;
 mountExpiry242($('#expiryComposer242'),client,groups.get(client.id),async(records,content)=>{
  const saved=await writeContract220({expiry:{client,records,content,days}});
  // Only restore the exact selection just saved, never another customer's draft.
  const selectedContact=$('#expiryComposer242 [data-contact]')?.value;
  const samePane=pane.expiryKey===key;
  try{
   await loadAll();
   const current=clientById(client.id),root=$('#expiryComposer242');
   if(samePane&&root&&filter.clientId===client.id&&days===filter.days&&current&&expiryContact242(current)===expiryContact242(client)
    &&saved.every(row=>contractID220(row.id)?.revision===row.revision)){
    const select=root.querySelector('[data-contact]');
    if(select&&selectedContact!==undefined)select.value=selectedContact;
    const ids=new Set(records.map(r=>r.id)),items=[...root.querySelectorAll('[data-item]')];
    items.forEach(item=>item.checked=ids.has(item.dataset.item));
    items[0]?.dispatchEvent(new Event('change',{bubbles:true}));
    const text=root.querySelector('textarea');
    if(text){text.value=content;text.dispatchEvent(new Event('input'));}
   }
   toast('已存入 '+records.length+' 份合約的通知紀錄');
  }
  catch{toast('已儲存，請重新整理工作台');}
 });
}
function openExpiry242(clientId=''){

 if(clientId&&!contracts220().some(row=>row.clientId===clientId&&contractRefsReady237(row)&&expiryEligible242(row,!!nextContract220(row.id),0))){
  toast('這位客戶目前沒有即將到期的合約');
  return;
 }
 if(!vatWorkspaceGo241('templates',state.view))return;
 Object.assign(expiryFilter242,{clientId,days:0});
 setTemplateTab('expiry');
}
