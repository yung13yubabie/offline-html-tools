/* Cross-period office requests. Only the summary is customer-facing. */
const officeStatus244={pending:'未完成',doing:'進行中',done:'已完成'};
const officeView244={id:'',filter:'',query:''};
function validateOfficeData244(data){
 const valid=(s,max=500)=>typeof s==='string'&&s.trim()&&s.length<=max;
 for(const r of data.officeRequests||[]){
  const ids=new Set();
  if(typeof r.createdAt!=='string'||!Number.isFinite(Date.parse(r.createdAt))||!valid(r.title,200)||!Number.isSafeInteger(r.revision)||r.revision<1||!Array.isArray(r.members)||!r.members.length)throw Error('交辦摘要或名單格式錯誤');
  for(const m of r.members){
   if(!valid(m?.clientId)||ids.has(m.clientId)||typeof m.status!=='string'||!Object.hasOwn(officeStatus244,m.status)||!Array.isArray(m.steps)||m.steps.some(s=>!valid(s?.text)||typeof s.done!=='boolean'))throw Error('交辦客戶、狀態或步驟格式錯誤');
   ids.add(m.clientId);
  }
 }
 for(const t of [...data.templates||[],...data.notificationTypes||[]]){
  const a=t.recipientIds;
  if(a!=null&&(!Array.isArray(a)||a.some(id=>!valid(id))||new Set(a).size!==a.length))throw Error('通知對象格式錯誤');
 }
}
function clientPicker244(rows,initial){
 const selected=new Set(initial);
 return `<section class="picker244"><input class="input" type="search" id="pickSearch244" placeholder="搜尋客戶名稱或代號" aria-label="搜尋客戶名稱或代號">
 <div class="bar244"><label><input type="checkbox" id="pickAll244"> 全選顯示中的客戶</label><small id="pickCount244" role="status"></small></div>
 <div class="choices244">${rows.map(c=>`<label><input type="checkbox" class="choice244" value="${esc(c.id)}" ${selected.has(c.id)?'checked':''}><span>${esc(c.name)}</span><small>${esc(c.code||'')}</small></label>`).join('')}<p class="empty" id="pickEmpty244">沒有符合的客戶</p></div></section>`;
}
function wirePicker244(){
 const all=$('#pickAll244'),search=$('#pickSearch244'),choices=$$('.choice244');
 function update(){
  const q=search.value.trim().toLowerCase();let count=0,shown=0,checked=0;
  for(const el of choices){
   if(el.checked)count++;
   el.parentNode.hidden=!el.parentNode.textContent.toLowerCase().includes(q);
   if(!el.parentNode.hidden){shown++;if(el.checked)checked++;}
  }
  all.disabled=!shown;all.indeterminate=checked>0&&checked<shown;all.checked=!!shown&&checked===shown;
  $('#pickEmpty244').hidden=!!shown;
  $('#pickCount244').textContent=`已選 ${count} / ${choices.length} 家`;
 }
 search.oninput=update;all.onchange=()=>{for(const el of choices)if(!el.parentNode.hidden)el.checked=all.checked;update();};
 $('.choices244').onchange=update;update();
}
const pickedIds244=()=>$$('.choice244:checked').map(n=>n.value);
async function writeOffice244(before,content){
 const id=before?.id||uid('office'),at=nowISO();
 const next=content&&{...content,id,revision:(before?.revision||0)+1,createdAt:before?.createdAt||at,updatedAt:at};
 if(next)validateOfficeData244({officeRequests:[next]});
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('officeRequests','readwrite'),store=tx.objectStore('officeRequests'),get=store.get(id);
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('交辦已在其他分頁變更，請重新整理後再操作'));
  get.onsuccess=()=>{
   if(JSON.stringify(get.result)!==JSON.stringify(before||undefined)){tx.abort();return;}
   if(next)store.put(next);else store.delete(id);
  };
 });
 state.officeRequests=before?state.officeRequests.flatMap(r=>r.id!==id?[r]:next?[next]:[]):[next,...state.officeRequests];
 if(next)officeView244.id=id;
 renderOffice244();
}
function editOffice244(row){
 const old=new Map(row?.members.map(m=>[m.clientId,m]));
 const initial=row?[...old.keys()]:state.clients.map(c=>c.id);
 const reset=guardedWorkspaceModal(row?'編輯交辦與名單':'新增事務所交辦',`<div class="field"><label for="officeTitle244">交辦摘要（會列入缺件通知）</label><input class="input" id="officeTitle244" maxlength="200" placeholder="例如：請提供本年度薪資表" value="${esc(row?.title||'')}"></div>
 <p class="small muted">跨期追蹤本次勾選的客戶。新增客戶後可在這裡補選。</p>${clientPicker244(state.clients,initial)}`,async()=>{
  const title=$('#officeTitle244').value.trim(),ids=pickedIds244();
  if(!title)throw Error('請輸入交辦摘要');
  if(!ids.length)throw Error('請至少選擇一位客戶');
  const selected=new Set(ids),removed=[...old.keys()].filter(id=>!selected.has(id));
  if(removed.length&&!confirm(`移除 ${removed.length} 位客戶及其交辦進度？`))throw Error('已取消移除，請確認名單');
  await writeOffice244(row,{title,members:ids.map(clientId=>old.get(clientId)||{clientId,status:'pending',steps:[]})});
  Object.assign(officeView244,{filter:'',query:''});renderOffice244();
 },'officeError244');
 wirePicker244();reset();$('#officeTitle244').focus();
}
function statusOptions244(status){
 return Object.entries(officeStatus244).map(([id,label])=>`<option value="${id}" ${id===status?'selected':''}>${label}</option>`).join('');
}
function editSteps244(row,m,name){
 const add=({text='',done=false}={})=>{
  const el=vatElement214('div','step244');
  el.innerHTML=`<input type="checkbox" aria-label="步驟完成" ${done?'checked':''}><input type="text" class="input" maxlength="500" placeholder="輸入步驟" aria-label="步驟內容" value="${esc(text)}"><button class="btn small" type="button">移除</button>`;
  el.lastChild.onclick=()=>el.remove();$('#steps244').append(el);return el;
 };
 const reset=guardedWorkspaceModal('交辦進度',`<strong>${esc(name)} · ${esc(row.title)}</strong><div class="field"><label for="stepStatus244">狀態</label><select id="stepStatus244" class="select">${statusOptions244(m.status)}</select></div>
 <p>內部步驟（選填，不列入通知）</p><div id="steps244"></div><button class="btn" id="addStep244">＋ 新增步驟</button>`,async()=>{
  const steps=$$('.step244').map(el=>({done:el.firstChild.checked,text:el.children[1].value.trim()})).filter(s=>s.text);
  await updateMember244(row,m,{steps,status:$('#stepStatus244').value});
 },'officeError244');
 m.steps.forEach(add);$('#addStep244').onclick=()=>add().children[1].focus();reset();
}
const updateMember244=(row,m,changes)=>writeOffice244(row,{...row,members:row.members.map(x=>x===m?{...x,...changes}:x)});
function renderOffice244(){
 const host=$('#officePane244'),view=officeView244;
 const rows=[...state.officeRequests||[]].sort((a,b)=>b.createdAt?.localeCompare(a.createdAt)||0);
 const row=rows.find(r=>r.id===view.id)||rows[0];view.id=row?.id;
 host.innerHTML=`<div class="bar244"><div><h2>事務所交辦</h2><span class="muted small">跨期追蹤 · 未完成與進行中的摘要會列入缺件通知</span></div><button id="newOffice244" class="btn primary">＋ 新增交辦</button></div>
 <div class="card"><div class="card-b">${row?`<div class="bar244"><label class="field grow244">交辦摘要<select id="chooseOffice244" class="select">${rows.map(r=>`<option value="${esc(r.id)}" ${row===r?'selected':''}>${esc(r.title)} · ${r.members.filter(m=>m.status==='done').length}/${r.members.length}</option>`).join('')}</select></label><button id="editOffice244" class="btn">編輯名單與摘要</button><button id="deleteOffice244" class="btn danger">刪除</button></div><div id="officeBoard244"></div>`:'<div class="empty">尚無交辦。新增摘要後，即可逐戶追蹤薪資表等資料。</div>'}</div></div>`;
 $('#newOffice244').onclick=()=>editOffice244();
 if(!row)return;
 $('#chooseOffice244').onchange=e=>{Object.assign(view,{id:e.target.value,filter:'',query:''});renderOffice244();};
 $('#editOffice244').onclick=()=>editOffice244(row);
 $('#deleteOffice244').onclick=async()=>{if(confirm(`確定刪除「${row.title}」及全部進度？`))try{await writeOffice244(row,null);}catch(e){toast(e.message);}};
 const clients=new Map(state.clients.map(c=>[c.id,c])),count={pending:0,doing:0,done:0};
 for(const m of row.members)count[m.status]++;
 const total=row.members.length;
 $('#officeBoard244').innerHTML=`<div class="bar244"><strong>${esc(row.title)}</strong><span>已完成 ${count.done} / ${total} 家</span></div><progress max="${total}" value="${count.done}" aria-label="交辦完成進度"></progress>
 <div class="bar244"><div class="filters244">${Object.entries({'':'全部',...officeStatus244}).map(([key,label])=>`<button class="btn" data-office-filter="${key}">${label} ${key?count[key]:total}</button>`).join('')}</div>
 <input class="input" type="search" id="officeFind244" aria-label="搜尋交辦客戶" placeholder="搜尋客戶或代號" value="${esc(view.query)}"></div>
 <div id="officeRows244"></div>`;
 const list=$('#officeRows244');
 function draw(){
  for(const b of $$('[data-office-filter]'))b.setAttribute('aria-pressed',String(view.filter===b.dataset.officeFilter));
  list.innerHTML=row.members.map((m,i)=>{
   const c=clients.get(m.clientId),name=c?.name||'已移除客戶';
   if(view.filter&&m.status!==view.filter||![name,c?.code].join(' ').toLowerCase().includes(view.query.trim().toLowerCase()))return '';
   const n=m.steps.length,k=m.steps.filter(s=>s.done).length;
   return `<div class="member244" data-index="${i}"><div><small>${esc(c?.code||'')}</small> <strong>${esc(name)}</strong></div>
   <select class="select" aria-label="${esc(name)} 交辦狀態" data-status="${m.status}">${statusOptions244(m.status)}</select><button class="btn" type="button">${n?`步驟 ${k} / ${n}`:'＋ 步驟'}</button></div>`;
  }).join('')||'<div class="empty">沒有符合的客戶</div>';
 }
 list.onchange=async e=>{
  const select=e.target,i=select.closest('.member244').dataset.index,m=row.members[i];select.disabled=true;
  try{await updateMember244(row,m,{status:select.value});document.querySelector(`.member244[data-index="${i}"] select`)?.focus({preventScroll:true});}
  catch(err){select.value=m.status;select.disabled=false;toast(err.message);}
 };
 list.onclick=e=>{if(e.target.closest('button')){const m=row.members[e.target.closest('.member244').dataset.index];editSteps244(row,m,clients.get(m.clientId)?.name||'已移除客戶');}};
 $('#officeFind244').oninput=e=>{view.query=e.target.value;draw();};
 for(const b of $$('[data-office-filter]'))b.onclick=()=>{view.filter=b.dataset.officeFilter;draw();};
 draw();
}
$('#officeTab244').onclick=()=>switchWorkTab('office');

/* Share one accounting editor with the overview. Park it before rebuilding work. */
const accountingTimes244=new Map();
window.addEventListener('beforeunload',event=>{
 if(accountingTimes244.size||$('#modalRoot .modal')?.pendingEdit244?.()){
  event.preventDefault();event.returnValue='';
 }
});
const accountingNode244=$('#accountingDetail'),accountingHome244=accountingNode244.parentElement;
function alignAccounting244(){
 const host=$('#accountHost244'),active=state.view==='work'&&state.workTab==='main'&&state.workFocusSection==='accounting'&&!!host;
 const target=active?host:accountingHome244;
 const refresh=active&&(state.accountingPCId!==state.selectedPCId||accountingNode244.parentElement!==host);
 if(accountingNode244.parentElement!==target)target.append(accountingNode244);
 $('#workFooter217')?.classList.toggle('hidden',active);
 const unlock=accountingNode244.querySelector('#accountingLocked218 button');
 if(unlock)unlock.textContent=active?'解鎖本期修改':'前往本期工作解鎖';
 if(refresh){
  if(state.accountingPCId!==state.selectedPCId)state.accountingFocus=null;
  state.accountingPCId=state.selectedPCId;renderAccountingDetail();
 }
}
const viewBefore244=switchView;
switchView=function(v){const result=viewBefore244(v);alignAccounting244();return result;};
