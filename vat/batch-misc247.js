/* VAT 2.47 batch gaps and half-wired features. Each batch mirrors its single-record path and commits in one transaction.
   Pure planning lives in batch-misc247-core.js.

   Kept on purpose (item 8 of the 2.47 audit): settings.sectionOrder and settings.sectionCollapsed are still seeded by
   loadAll and still travel in backups, and bindWorkDetail still binds .section-head / .section-card drag and collapse
   handlers. The live v2.4 work detail renders neither class, so those handlers and keys are inert. They stay so that
   older backups and settings round-trip unchanged; removing the superseded renderers is a separate clean-up. */
(function(){
 const core=createVATBatchMisc247();
 const el=(tag,className,text)=>vatElement214(tag,className,text);

 /* Small grouped picker. Rows: {id,group,title,meta}. Not picker244: other modules query its classes document-wide. */
 function picker247(rows,{checked=true,name='筆'}={}){
  const groups=new Map();
  for(const row of rows){if(!groups.has(row.group))groups.set(row.group,[]);groups.get(row.group).push(row);}
  return `<section class="picker247" data-unit247="${esc(name)}"><div class="bar247"><label><input type="checkbox" class="pick-all247" ${checked&&rows.length?'checked':''}> 全選</label><small class="pick-count247" role="status"></small></div>
   <div class="choices247">${[...groups].map(([group,items])=>`<fieldset><legend>${esc(group)}</legend>${items.map(row=>`<label><input type="checkbox" class="choice247" value="${esc(row.id)}" ${checked?'checked':''}><span><strong>${esc(row.title)}</strong>${row.meta?`<small>${esc(row.meta)}</small>`:''}</span></label>`).join('')}</fieldset>`).join('')}</div></section>`;
 }
 function wirePicker247(root,onChange){
  const box=root.querySelector('.picker247');if(!box)return;
  const all=box.querySelector('.pick-all247'),items=[...box.querySelectorAll('.choice247')],unit=box.dataset.unit247;
  const update=()=>{const count=items.filter(n=>n.checked).length;all.checked=!!items.length&&count===items.length;all.indeterminate=count>0&&count<items.length;all.disabled=!items.length;
   box.querySelector('.pick-count247').textContent=`已選 ${count} / ${items.length} ${unit}`;onChange?.();};
  all.onchange=()=>{for(const n of items)n.checked=all.checked;update();};
  box.querySelector('.choices247').onchange=update;update();
 }
 const picked247=()=>$$('#modalRoot .choice247:checked').map(n=>n.value);
 const saveLabel247=(text,danger=false)=>{const b=$('#modalRoot .modal-foot button:last-child');if(b){b.textContent=text;if(danger){b.classList.remove('primary');b.classList.add('danger');}}return b;};
 function storeTransaction247(stores,readStores,plan){
  return new Promise((resolve,reject)=>{
   let tx,failure,result,started=false;
   try{tx=db.transaction(stores,'readwrite');}catch(error){reject(error);return;}
   const reads=readStores.map(store=>tx.objectStore(store).getAll());
   const run=()=>{
    if(started||reads.some(r=>r.readyState!=='done'))return;started=true;
    try{result=plan(Object.fromEntries(readStores.map((store,i)=>[store,reads[i].result])));for(const op of result.puts)tx.objectStore(op.store).put(op.value);}
    catch(error){failure=error;try{tx.abort();}catch{}}
   };
   reads.forEach(r=>r.onsuccess=run);
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(failure||tx.error||Error('資料未完成儲存，變更已取消'));
  });
 }

 /* 1. Expiry notices for several customers: one notice per customer, recorded on each picked contract. */
 function expiryRows247(){
  const contracts=contracts220(),renewed=contractEngine220.successors(contracts),today=localDate();
  return contracts.filter(row=>expiryEligible242(row,renewed.has(row.id),expiryFilter242.days,today)&&contractRefsReady237(row))
   .sort((a,b)=>a.endDate.localeCompare(b.endDate)||a.id.localeCompare(b.id));
 }
 const firstContact247=client=>(client.contacts||[]).filter(c=>c.name||c.title||c.contact)[0];
 function expiryPayload247(ids,days){
  return core.groupExpiry(expiryRows247(),ids).map(group=>{
   const client=clone(clientById(group.clientId));if(!client)throw Error('客戶資料已變更，請重新開啟');
   const records=clone(group.records);
   return {client,records,days,content:expiryNoticeText242(client,firstContact247(client),records)};
  });
 }
 function writeExpiryBatch247(groups){
  return new Promise((resolve,reject)=>{
   let tx,failure,started=false;const saved=[];
   try{tx=db.transaction(['contracts','clients','contractCategories'],'readwrite');}catch(error){reject(error);return;}
   const store=tx.objectStore('contracts'),reads=[store.getAll(),tx.objectStore('clients').getAll(),tx.objectStore('contractCategories').getAll()];
   const run=()=>{
    if(started||reads.some(r=>r.readyState!=='done'))return;started=true;
    try{
     const seen=new Set();
     for(const group of groups){
      if(seen.has(group.client.id))throw Error('客戶重複，請重新開啟');seen.add(group.client.id);
      // The single-customer save, unchanged: contact check, baseline, eligibility, revision and notice record.
      for(const row of saveExpiryGroup242(group,reads[0].result,reads[1].result,reads[2].result)){store.put(row);saved.push(row);}
     }
    }catch(error){failure=error;try{tx.abort();}catch{}}
   };
   reads.forEach(r=>r.onsuccess=run);
   tx.oncomplete=()=>resolve(saved);
   tx.onabort=()=>reject(failure||tx.error||Error('通知紀錄未儲存'));
  });
 }
 function openExpiryBatch247(){
  const rows=expiryRows247();if(!rows.length){toast('目前沒有即將到期的合約');return;}
  const days=expiryFilter242.days;
  const items=rows.map(row=>{const c=clientById(row.clientId);return {id:row.id,group:[c?.code,c?.name].filter(Boolean).join(' '),title:row.title,meta:[row.rental?.address||'未填合約地址',expiryPeriod242(row)].join(' · ')};});
  const reset=guardedWorkspaceModal('跨客戶批次到期通知',`<p class="small">每位客戶產生一則通知（稱呼第一位聯絡人，與單一客戶的預設相同），留存在勾選的每份合約通知紀錄中。此處不會寄出訊息；個別調整文字請用單一客戶的通知。</p>
   ${picker247(items,{name:'份'})}
   <details class="preview247"><summary>預覽通知內容</summary><textarea class="textarea" id="expiryBatchPreview247" rows="10" readonly aria-label="批次到期通知預覽"></textarea>
   <button class="btn small" type="button" id="expiryBatchCopy247">複製全部通知</button></details>`,async()=>{
   const payload=expiryPayload247(picked247(),days);
   const long=payload.find(g=>g.content.length>12000);if(long)throw Error(`${long.client.name} 的通知超過 12,000 字，請減少勾選份數`);
   const saved=await writeExpiryBatch247(payload);
   await loadAll();
   toast(`已為 ${payload.length} 位客戶存入 ${saved.length} 份合約的通知紀錄`);
  },'expiryBatchError247');
  const root=$('#modalRoot');
  const preview=()=>{let text='';try{text=picked247().length?expiryPayload247(picked247(),days).map(g=>g.content).join('\n\n────────\n\n'):'';}catch(error){text=error.message;}$('#expiryBatchPreview247').value=text;};
  wirePicker247(root,preview);
  $('#expiryBatchCopy247').onclick=async()=>{const text=$('#expiryBatchPreview247').value.trim();if(!text)return;
   try{await navigator.clipboard.writeText(text);toast('已複製批次通知');}catch{$('#expiryBatchPreview247').select();toast('已選取通知，請手動複製');}};
  saveLabel247('存入紀錄');reset();
 }
 const renderExpiryBefore247=renderExpiry242;
 renderExpiry242=function(...args){
  const result=renderExpiryBefore247.apply(this,args);
  const head=$('#templateExpiryPane .expiry-header242');
  if(head&&!head.querySelector('#expiryBatch247')){
   const button=el('button','btn','跨客戶批次通知');button.type='button';button.id='expiryBatch247';
   button.title='一次為多位客戶產生並留存到期通知';button.onclick=openExpiryBatch247;(head.firstElementChild||head).append(button);
  }
  const button=$('#expiryBatch247');if(button)button.disabled=!expiryRows247().length;
  return result;
 };

 /* 2a. 今日 system reminders: pick several and acknowledge them together. */
 function ackCandidates247(){
  const items=[];
  for(const event of calendarReminderEvents().filter(e=>e.source==='calendar')){
   const note=(state.calendarNotes||[]).find(n=>n.id===event.calendarNoteId);
   if(note)items.push({kind:'calendar',id:note.id,baseline:clone(note),group:'日曆記事提醒',title:event.client,meta:event.detail});
  }
  for(const event of caseReminderEvents219()){
   const row=(state.cases||[]).find(r=>r.id===event.caseId);
   if(row)items.push({kind:'case',id:row.id,baseline:clone(row),group:'案件提醒',title:event.client,meta:event.detail});
  }
  for(const event of contractReminderEvents220()){
   const row=contractID220(event.contractId);
   if(row)items.push({kind:'contract',id:row.id,baseline:clone(row),group:'合約到期待辦',title:event.client,meta:event.detail});
  }
  for(const event of rentChangeReminderEvents233()){
   const row=contractID220(event.contractId);
   if(row)items.push({kind:'rent',id:row.id,date:event.rentChange.date,baseline:clone(row),group:'調租提醒',title:event.client,meta:event.detail});
  }
  return items.map(item=>({...item,key:core.ackKey(item)}));
 }
 function openAckBatch247(){
  const items=ackCandidates247();if(!items.length){toast('目前沒有可確認的提醒');return;}
  const reset=guardedWorkspaceModal('批次確認提醒',`<p class="small">與逐筆「完成」「確認提醒」「完成待辦」相同：記事提醒會留下已完成紀錄，案件與合約會更新版本。範本提醒與工作待辦提醒不在此列，請個別處理。</p>
   ${picker247(items.map(item=>({id:item.key,group:item.group,title:item.title,meta:item.meta})))}`,async()=>{
   const keys=new Set(picked247()),chosen=items.filter(item=>keys.has(item.key));
   const at=nowISO(),today=localDate();
   const result=await storeTransaction247(['calendarNotes','completed','cases','clients','contracts','contractCategories'],['calendarNotes','cases','clients','contracts','contractCategories'],
    data=>core.planReminderAcks({items:chosen,data,caseEngine:caseEngine219(),contractEngine:contractEngine220,at,today,makeId:uid}));
   await loadAll();
   if($('#calendarDrawer')?.classList.contains('show'))openCalendarDrawer(state.calendarSelectedDate);
   const c=result.counts,parts=[['記事',c.calendar],['案件',c.case],['合約待辦',c.contract],['調租',c.rent]].filter(x=>x[1]).map(([label,n])=>`${label} ${n} 筆`);
   toast('已確認提醒：'+parts.join('、'));
  },'ackBatchError247');
  wirePicker247($('#modalRoot'));saveLabel247('確認所選提醒');reset();
 }
 const systemPane=$('#systemTaskPane210');
 if(systemPane&&!$('#ackBatchBar247')){
  const bar=el('div','ack-bar247');bar.id='ackBatchBar247';
  bar.innerHTML='<button type="button" class="btn" id="ackBatch247">批次確認提醒</button><span class="small muted" id="ackBatchCount247" aria-live="polite"></span>';
  systemPane.prepend(bar);$('#ackBatch247').onclick=openAckBatch247;
 }
 const todayBefore247=renderToday;
 renderToday=function(...args){
  const result=todayBefore247.apply(this,args);
  const button=$('#ackBatch247');
  if(button){let count=0;try{count=ackCandidates247().length;}catch{}button.disabled=!count;$('#ackBatchCount247').textContent=count?`可確認 ${count} 筆`:'目前沒有可確認的提醒';}
  return result;
 };

 /* 2b. Calendar: select several manual notes and delete them, one history entry per note. */
 function openNoteDelete247(){
  const month=state.calendarView==='month'?state.calendarMonth:'';
  const own=new Map((state.calendarNotes||[]).map(n=>[n.id,n]));
  const rows=calendarFilteredNotes().filter(n=>calendarSource230(n)==='note'&&own.has(n.id)&&(!month||String(n.date).startsWith(month)))
   .sort((a,b)=>String(a.date+a.time).localeCompare(String(b.date+b.time)));
  if(!rows.length){toast(month?'這個月份沒有符合篩選的手動記事':'沒有符合篩選的手動記事');return;}
  const baselines=new Map(rows.map(n=>[n.id,clone(own.get(n.id))]));
  const reset=guardedWorkspaceModal('選取刪除記事',`<p class="small">只列出${month?esc(calendarMonthTitle(month))+'、':''}符合目前篩選的手動記事。每筆刪除都會留在操作紀錄。案件、合約與工作待辦的日曆項目請到來源處理。</p>
   ${picker247(rows.map(n=>{const c=clientById(n.clientId);return {id:n.id,group:fmtDateWeekday(n.date),title:[n.time,c?.name||'一般記事'].filter(Boolean).join(' '),meta:n.content};}),{checked:false})}`,async()=>{
   const ids=picked247();if(!ids.length)throw Error('請至少勾選一筆記事');
   if(!window.confirm(`確定刪除 ${ids.length} 筆記事？刪除後會留下操作紀錄。`))throw Error('已取消，未刪除任何記事');
   const ops=core.planNoteDelete(await getAll('calendarNotes'),ids,baselines,nowISO(),uid);
   await writeBatch210(ops);
   await loadAll();renderCalendar();
   if($('#calendarDrawer').classList.contains('show'))openCalendarDrawer(state.calendarSelectedDate);
   toast(`已刪除 ${ids.length} 筆記事`);
  },'noteDeleteError247');
  wirePicker247($('#modalRoot'));saveLabel247('刪除所選記事',true);reset();
 }
 const cleanButton=$('#calMoreClean');
 if(cleanButton&&!$('#calMoreDelete247')){
  const button=el('button','btn ghost danger','選取刪除記事');button.type='button';button.id='calMoreDelete247';
  button.onclick=()=>{const menu=$('#calendarTools230');if(menu)menu.open=false;openNoteDelete247();};
  cleanButton.before(button);
 }

 /* 2c. 今日 work tasks: delete the selected 其他待辦 (the only kind with a single delete). */
 const clearButton=$('#taskBulkClear210');
 if(clearButton&&!$('#taskBulkDelete247')){
  const button=el('button','btn small danger','刪除所選其他待辦');button.type='button';button.id='taskBulkDelete247';
  button.onclick=()=>runTask210(async()=>{
   const plan=core.planTaskDelete([...taskRuntime210.selected].map(selectedTask210));
   if(!plan.ids.length)throw Error('所選項目沒有其他待辦；欠缺文件與待歸資料請到帳務處理刪除');
   if(!window.confirm(`刪除所選 ${plan.ids.length} 筆其他待辦及其預計／完成日曆項目？${plan.skipped?`\n另有 ${plan.skipped} 筆欠缺文件或待歸資料不會刪除。`:''}`))return;
   await writeBatch210(plan.ids.map(id=>({store:'workTasks',action:'delete',id})));
   await loadAll();taskRuntime210.selected.clear();renderWorkTasks210();
   toast(`已刪除 ${plan.ids.length} 筆其他待辦`);
  });
  clearButton.before(button);
 }
 const tasksBefore247=renderWorkTasks210;
 renderWorkTasks210=function(...args){
  const result=tasksBefore247.apply(this,args),button=$('#taskBulkDelete247');
  if(button){const manual=[...taskRuntime210.selected].filter(key=>{try{return JSON.parse(key)[0]==='manual';}catch{return false;}});button.hidden=!manual.length;button.textContent=`刪除所選其他待辦（${manual.length}）`;}
  return result;
 };

 /* 3. Receipt statuses: deleting one in use moves its records to a chosen status in the same save. */
 const moves247=new Map();
 function hookReceiptRemoval247(){
  const list=$('#receiptStatusSettings');if(!list||list.dataset.move247)return;
  list.dataset.move247='1';const original=list.onclick;
  list.onclick=async event=>{
   const remove=event.target.closest('[data-remove243]'),row=remove?.closest('.setting-row243'),id=row?.dataset.statusId;
   const saved=id&&state.settings.receiptStatuses.find(s=>s.id===id);
   if(!remove||settingsUI243.saving||!saved)return original?.call(list,event);
   const used=state.periodClients.filter(pc=>pc.receiptStatusId===id).length;
   const options=$$('#receiptStatusSettings .setting-row243').filter(r=>r!==row).map(r=>({id:r.dataset.statusId,name:r.querySelector('.rs-name').value.trim()||'（未命名）',
    active:r.querySelector('.rs-active').checked,complete:r.querySelector('.rs-complete').checked}));
   const fallback=core.defaultReceiptTarget(options);
   const target=await new Promise(resolve=>showModal('刪除收件狀態',`<p>${used?`目前有 <strong>${used}</strong> 筆期別紀錄使用「${esc(saved.name)}」。`:`目前沒有期別紀錄使用「${esc(saved.name)}」。`}儲存設定時，使用此狀態的紀錄會一併改為：</p>
    <label class="field" for="rsMoveTo247">改為<select class="select" id="rsMoveTo247">${options.map(o=>`<option value="${esc(o.id)}" ${o.id===fallback?.id?'selected':''}>${esc(o.name)}${o.complete?'（視為完成）':''}${o.active?'':'（停用）'}</option>`).join('')}<option value="" ${fallback?'':'selected'}>不指定（清除狀態）</option></select></label>
    <p class="small muted">每筆會留下收件狀態變更紀錄。已結束期別也會一併更新，避免留下失效的狀態。按「儲存設定」前都可重新整理取消。</p>`,
    [{text:'取消',value:false},{text:'刪除並移轉',value:true,cls:'danger'}],ok=>resolve(ok?($('#rsMoveTo247')?.value??''):null)));
   if(target===null||!row.isConnected||settingsUI243.saving)return;
   moves247.set(id,target);settingsUI243.removed.add(id);
   const next=row.nextElementSibling||row.previousElementSibling;
   row.remove();settingStatus243(list.closest('.card'));
   (next?.querySelector('input')||$('#addReceiptStatusBtn'))?.focus();
  };
 }
 const commitBefore247=commitSettings243;
 commitSettings243=function(settings,law,removed){
  if(!removed.size)return commitBefore247(settings,law,removed);
  const moves=core.receiptMoves([...removed],moves247,settings.receiptStatuses,state.settings.receiptStatuses);
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['settings','laws','periodClients'],'readwrite'),at=nowISO();
   let stale=false;
   tx.oncomplete=()=>{for(const id of removed)moves247.delete(id);resolve();};
   tx.onabort=()=>reject(stale?Error('其他分頁已變更收件狀態，請重新整理後核對'):tx.error||Error('設定未能儲存'));
   const previous=tx.objectStore('settings').get(settings.id);
   const signature=rows=>JSON.stringify((rows||[]).map(r=>[r.id,r.name,r.active!==false,!!r.complete]));
   previous.onsuccess=()=>{if(signature(previous.result?.receiptStatuses)!==signature(state.settings.receiptStatuses)){stale=true;tx.abort();}};
   tx.objectStore('settings').put(settings);tx.objectStore('laws').put(law);
   const cursorRequest=tx.objectStore('periodClients').openCursor();
   cursorRequest.onsuccess=()=>{
    const cursor=cursorRequest.result;if(!cursor)return;
    const move=moves.get(cursor.value.receiptStatusId);
    if(move)cursor.update(core.applyReceiptMove(cursor.value,move,at,uid('rsh')));
    cursor.continue();
   };
  });
 };

 /* 4. Partial export 「某功能區塊」: merge replaces whole records, so the file keeps the whole period.
       Say so, and show the chosen section in the import preview from b.meta. */
 const sectionLabels247=Object.fromEntries([...document.querySelectorAll('#partialSection option')].map(o=>[o.value,o.textContent]));
 const sectionOption=$('#partialScope option[value="section"]');
 if(sectionOption)sectionOption.textContent='某功能區塊（含整期工作紀錄）';
 const sectionField=$('#partialSectionField');
 if(sectionField&&!$('#partialSectionHint247')){
  const hint=el('p','small muted','檔案含本期全部工作紀錄（選「通知歷史」另含本期通知）。合併時若選「覆蓋」，會以檔案取代整筆工作紀錄，不只此區塊；所選區塊會記在檔案中並於匯入預覽顯示。');
  hint.id='partialSectionHint247';sectionField.append(hint);
 }

 /* 6 + 7. Import: report references to customers that are not there; check workTasks shape. */
 const knownIds247=(data,withCurrent)=>new Set([...(data?.clients||[]).map(c=>c?.id),...(withCurrent?state.clients.map(c=>c.id):[])]);
 const summaryBefore247=backupSummaryHtml;
 backupSummaryHtml=function(b){
  let html=summaryBefore247(b);
  const section=b?.meta?.section;
  if(typeof section==='string'&&section)html+=`<div class="notice" data-backup-section247>匯出時選擇的功能區塊：<strong>${esc(sectionLabels247[section]||section)}</strong>。檔案含該期全部工作紀錄，選「覆蓋」會取代整筆紀錄（不只此區塊）。</div>`;
  const text=core.danglingText(core.danglingRefs(b?.data,knownIds247(b?.data,true)));
  if(text)html+=`<div class="notice warn" data-backup-dangling247>${esc(text)}</div>`;
  return html;
 };
 const countsBefore247=window.vatRestoreCounts246;
 if(countsBefore247)window.vatRestoreCounts246=data=>{const text=core.danglingText(core.danglingRefs(data,knownIds247(data,false)));return countsBefore247(data)+(text?' '+text:'');};
 const referencesBefore247=validateBackupReferences211;
 validateBackupReferences211=function(data){
  const result=referencesBefore247(data);
  window.vatBackupDangling247=core.danglingRefs(data,knownIds247(data,false));
  return result;
 };
 const validateBefore247=validateBackup210;
 validateBackup210=function(b){const result=validateBefore247(b);core.validateWorkTasks(b?.data?.workTasks);return result;};

 /* 6. Client delete: block on 其他待辦, prune office members and notice recipients in the same transaction. */
 const extraStores247=['officeRequests','templates','notificationTypes','workTasks'];
 const writeBefore247=writeBatch210;
 writeBatch210=function(ops,options={}){
  const deletes=(ops||[]).filter(op=>op.store==='clients'&&op.action==='delete');
  if(!deletes.length||ops.some(op=>op.store==='periodClients'||op.action==='clear'))return writeBefore247(ops,options);
  return new Promise((resolve,reject)=>{
   let tx,failure,plan;
   try{tx=db.transaction([...new Set([...ops.map(op=>op.store),...recordReferenceStores220,...extraStores247])],'readwrite');}catch(error){reject(error);return;}
   const fail=error=>{failure=error;try{tx.abort();}catch{}};
   // Requests complete in order, so these reads are done when the case/contract guard (issued after them) is ready.
   // The guard runs first so its messages (案件、合約) keep priority over the 2.47 checks.
   const reads=[...extraStores247,'clients'].map(store=>tx.objectStore(store).getAll());
   guardRecordReferences220(tx,ops,()=>{
    try{
     const data=Object.fromEntries(extraStores247.map((store,i)=>[store,reads[i].result]));
     const survivors=new Set(applyRowOps218(reads.at(-1).result,ops,'clients').map(c=>c.id));
     plan=core.planClientDelete({deleted:new Set(deletes.map(op=>op.id)),survivors,...data,at:nowISO()});
     if(plan.blocked.length)throw Error(plan.blocked.join('；'));
     validateOfficeData244({officeRequests:plan.puts.filter(op=>op.store==='officeRequests').map(op=>op.value)});
     for(const op of ops){const store=tx.objectStore(op.store);if(op.action==='delete')store.delete(op.id);else store.put(op.value);}
     for(const op of plan.puts)tx.objectStore(op.store).put(op.value);
    }catch(error){fail(error);}
   },fail);
   tx.oncomplete=()=>{
    if(plan&&(plan.office||plan.recipients))setTimeout(()=>toast(`已一併從${[plan.office&&`事務所交辦 ${plan.office} 筆`,plan.recipients&&`通知指定對象 ${plan.recipients} 處`].filter(Boolean).join('、')}移除此客戶`),0);
    resolve();
   };
   tx.onabort=()=>reject(failure||tx.error||Error('客戶未刪除，變更已取消'));
  });
 };

 /* 5. 法定利率: load the chosen year, list saved years, delete an older year. */
 const law247={shown:null,edited:false,html:null};
 const lawFields247=['lawInterest','lawDays','lawPct','lawMax','lawPeriod'];
 function fillLaw247(law){
  $('#lawInterest').value=law.interest??'';$('#lawDays').value=law.lateEveryDays??3;$('#lawPct').value=law.latePct??1;
  $('#lawMax').value=law.lateMaxPct??10;$('#lawPeriod').value=law.latePeriodDays??30;
 }
 function renderLawYears247(){
  const box=$('#lawYears247');if(!box)return;
  const year=Number($('#lawYear').value),rows=core.lawYears(state.laws,year),savedYear=rows.some(r=>r.year===year);
  $('#lawYearHint247').textContent=!year?'':savedYear?`正在編輯已儲存的 ${year} 年度`:`${year} 年度尚未儲存；儲存設定後以目前欄位新增`;
  // Re-render only on change: a blur-triggered change must not replace the button being clicked.
  const html=rows.length?`<div class="law-head247"><strong>已儲存年度</strong><small class="muted">點年度載入；最新年度與編輯中的年度不能刪除。未設定的年度會沿用最新年度。</small></div>
   <ul>${rows.map(r=>`<li><button type="button" class="btn small${r.current?' active':''}" data-law-load247="${r.year}" aria-pressed="${r.current}">${r.year}</button>
    <span>利率 ${esc(r.interest??'—')}%</span>${r.deletable?`<button type="button" class="btn small danger" data-law-delete247="${esc(r.id)}" data-law-year247="${r.year}" aria-label="刪除 ${r.year} 年度">刪除</button>`:`<small class="muted">${r.latest?'最新年度':'編輯中'}</small>`}</li>`).join('')}</ul>`:'<p class="small muted">尚未儲存任何年度。</p>';
  if(law247.html!==html){box.innerHTML=html;law247.html=html;}
 }
 function mountLaw247(){
  const year=$('#lawYear');if(!year||year.dataset.law247)return;year.dataset.law247='1';
  const hint=el('p','small muted');hint.id='lawYearHint247';hint.setAttribute('role','status');year.closest('.field').append(hint);
  const box=el('div','law-years247');box.id='lawYears247';year.closest('.card-b').append(box);
  for(const id of lawFields247)$('#'+id)?.addEventListener('input',()=>{law247.edited=true;});
  year.addEventListener('change',()=>{
   const y=Number(year.value),law=state.laws.find(l=>Number(l.year)===y);
   if(law&&y!==law247.shown){
    if(law247.edited&&!window.confirm('切換年度會捨棄目前未儲存的利率欄位變更，確定切換？')){year.value=law247.shown??'';renderLawYears247();return;}
    fillLaw247(law);law247.edited=false;
   }
   law247.shown=y;renderLawYears247();
  });
  box.onclick=async event=>{
   const load=event.target.closest('[data-law-load247]');
   if(load){year.value=load.dataset.lawLoad247;year.dispatchEvent(new Event('change'));return;}
   const remove=event.target.closest('[data-law-delete247]');if(!remove)return;
   const y=Number(remove.dataset.lawYear247),latest=core.lawYears(state.laws,year.value)[0]?.year;
   if(y===Number(year.value)){toast('請先切換到其他年度再刪除');return;}
   if(!await confirm2('刪除法規年度',`刪除 ${y} 年度的法規參數？刪除後，${y} 年度的逾期試算會改用最新年度（${latest}）的參數。`,'刪除'))return;
   try{await del('laws',remove.dataset.lawDelete247);await loadAll();renderLawYears247();toast(`已刪除 ${y} 年度法規參數`);}
   catch(error){toast(error.message||'法規參數未刪除');}
  };
  law247.shown=Number(year.value);renderLawYears247();
 }
 const settingsBefore247=renderSettings;
 renderSettings=function(...args){
  const result=settingsBefore247.apply(this,args);
  if(!settingsUI243.dirty.size){law247.shown=Number($('#lawYear')?.value);law247.edited=false;}
  renderLawYears247();
  return result;
 };

 const wireBefore247=wire;
 wire=function(...args){const result=wireBefore247.apply(this,args);hookReceiptRemoval247();mountLaw247();return result;};
})();
