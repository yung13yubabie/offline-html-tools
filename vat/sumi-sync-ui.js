/* VAT_SUMI_SYNC_UI246_START — 備份／匯入：從墨記匯入變更。Amounts go through the batch policy and commitBulk; never mergeBackup. */
(()=>{
 'use strict';
 const statusText={ok:'可套用',stale:'原值已變',blocked:'不可套用',same:'無需變更'},statusTone={ok:'green',stale:'yellow',blocked:'red',same:'gray'};
 const engine=()=>createVATSumiSync246({policy:window.vatBulk246.policy,casesEngine:createCasesEngine219()});
 async function snapshot(){
  const [periodClients,periods,clients,cases,calendarNotes]=await Promise.all(['periodClients','periods','clients','cases','calendarNotes'].map(name=>getAll(name)));
  return {periodClients,periods,clients,cases,calendarNotes,receiptStatuses:state.settings.receiptStatuses,billingMode:state.settings.billingCompleteMode,linkedFeeTypes:typeof V25_LINKED_FEE_TYPES!=='undefined'?V25_LINKED_FEE_TYPES:[]};
 }
 function mount(){
  if($('#sumiImportCard246'))return;const anchor=$('#partialImportFile')?.closest('.card');if(!anchor)return;
  const card=vatElement214('div','card');card.id='sumiImportCard246';card.dataset.reviewId='vat-workbench-sumiImportCard246';card.dataset.reviewName='從墨記匯入變更';
  card.innerHTML=`<div class="card-h">從墨記匯入變更</div><div class="card-b"><p class="small muted">讀取墨記「匯出變更給營業稅工作台」產生的 .sumichanges.json。先預覽每一筆變更；套用前會下載目前資料的安全備份。金額經本期工作批次規則與沖銷核對儲存，原值已變更的資料不會覆蓋。</p><div class="actions" style="justify-content:flex-start;margin-top:9px"><label class="btn" for="sumiImportFile246">選擇墨記變更檔</label><input accept=".json,application/json" hidden id="sumiImportFile246" type="file"></div><p id="sumiImportError246" class="notice warn" role="alert" hidden></p></div>`;
  anchor.after(card);
  $('#sumiImportFile246').onchange=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;const error=$('#sumiImportError246');error.hidden=true;
   try{if(file.size>5*1024*1024)throw new Error('變更檔超過 5 MB');if(!allowPeriodEntry214())return;const parsed=engine().validateFile(await file.text(),{maxBackupVersion:BACKUP_VERSION});await openPreview(parsed)}catch(e){error.textContent=e.message||'無法讀取變更檔';error.hidden=false}};
 }
 const recordLabel=(row,data)=>{if(row.store!=='periodClients')return {clients:'客戶',cases:'案件',calendarNotes:'日曆記事'}[row.store];const p=data.periods.find(x=>x.id===row.periodId);return p?periodLabel(p):'—'};
 async function openPreview(parsed){
  const data=await snapshot(),result=engine().evaluate(parsed.changes,data,{at:nowISO()}),root=$('#modalRoot'),base=parsed.meta.base;let busy=false;
  const rowsHtml=result.rows.map(row=>`<tr data-sumi-row246="${row.index}"><td><label class="bulk-choice-hit215"><input type="checkbox" class="bulk-choice215 sumi-choice246" aria-label="套用第 ${row.index+1} 筆" ${row.status==='ok'?'checked':'disabled'}></label></td><td>${esc(row.recordName||row.id)}</td><td>${esc(recordLabel(row,data))}</td><td>${esc(row.label)}</td><td>${esc(row.oldText)}</td><td>${esc(row.newText)}</td><td><span class="badge b-${statusTone[row.status]}">${statusText[row.status]}</span>${row.reason&&row.status!=='same'?`<div class="small muted">${esc(row.reason)}</div>`:''}</td></tr>`).join('');
  showModal('從墨記匯入變更',`<div id="sumiImportPreview246" data-review-id="vat-workbench-sumiImportPreview246" data-review-name="墨記變更預覽"><p class="small">來源：${esc(parsed.meta.app||'墨記')}｜建立 ${esc(fmtDateTime(parsed.meta.createdAt))}｜原備份 ${esc(base.appVersion||'—')}（備份版本 ${esc(base.backupVersion)}，匯出 ${esc(fmtDateTime(base.exportedAt||''))}）</p><p class="small" role="status">可套用 ${result.counts.ok} 筆｜原值已變 ${result.counts.stale} 筆｜不可套用 ${result.counts.blocked} 筆｜無需變更 ${result.counts.same} 筆</p><div class="bulk-work-selection215"><button type="button" id="sumiSelectAll246" class="btn small">勾選全部可套用</button><button type="button" id="sumiClear246" class="btn small">清除勾選</button><strong id="sumiCount246" role="status"></strong></div><div class="bulk-work-table215"><table><thead><tr><th>套用</th><th>客戶／資料</th><th>期別</th><th>欄位</th><th>原值</th><th>新值</th><th>狀態</th></tr></thead><tbody>${rowsHtml}</tbody></table></div><p class="bulk-work-help215">原值是匯出到墨記時的工作台資料；與目前資料不同者不套用。本期工作的變更依期別各以一次交易儲存，稅額、記帳費與其他費用會重新核對沖銷；已結束的期別請先解鎖。套用前會先下載完整安全備份。</p><p id="sumiPreviewError246" class="notice warn" role="alert" hidden></p></div>`,[{text:'取消',value:false},{text:'下載安全備份並套用',value:true,cls:'primary'}],()=>{});
  const dialog=root.querySelector('.modal');dialog.classList.add('bulk-work-modal215');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','從墨記匯入變更');
  const save=dialog.querySelector('.modal-foot button:last-child'),error=$('#sumiPreviewError246'),choices=()=>$$('.sumi-choice246'),chosen=()=>choices().filter(x=>x.checked).map(x=>Number(x.closest('tr').dataset.sumiRow246));
  const count=()=>{$('#sumiCount246').textContent=`已勾選 ${chosen().length} 筆`;save.disabled=!chosen().length};
  const close=()=>{if(busy)return;root.classList.remove('show');root.innerHTML=''};
  root.querySelector('[data-close]').onclick=close;dialog.querySelector('.modal-foot button').onclick=close;root.onclick=event=>{if(event.target===root)close()};
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close()}});
  for(const box of choices())box.onchange=count;$('#sumiSelectAll246').onclick=()=>{for(const box of choices())if(!box.disabled)box.checked=true;count()};$('#sumiClear246').onclick=()=>{for(const box of choices())box.checked=false;count()};count();
  save.onclick=async()=>{
   if(busy)return;const picked=new Set(chosen());if(!picked.size)return;busy=true;error.hidden=true;const controls=[...dialog.querySelectorAll('input,button')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);
   try{
    await downloadBackup('墨記匯入前安全備份');
    root.classList.remove('show');root.innerHTML='';busy=false;
    if(!await confirm2('請確認安全備份已保存','請確認剛下載的安全備份已保存在電腦，再套用墨記變更。','確認已保存並套用'))return;
    await apply(parsed.changes.filter(change=>picked.has(change.index)));
   }catch(e){if(root.querySelector('#sumiPreviewError246')){error.textContent=e.message||'未完成，請重試';error.hidden=false}else toast(e.message||'未完成，請重試')}
   finally{busy=false;for(const [el,disabled]of controls)if(el.isConnected)el.disabled=disabled}
  };
 }
 async function apply(changes){
  const done=new Set(),skipped=new Map(),note=(indexes,reason)=>{for(const i of indexes)if(!done.has(i))skipped.set(i,reason)};
  const sync=engine(),evalNow=async list=>{const data=await snapshot(),result=sync.evaluate(list,data,{at:nowISO()});for(const row of result.rows)if(row.status!=='ok')skipped.set(row.index,statusText[row.status]+'：'+row.reason);return {data,result}};
  // Period-client changes: one commitBulk transaction per period, re-checked against fresh data before each period.
  const pcChanges=changes.filter(c=>c.store==='periodClients'),first=await evalNow(pcChanges);
  for(const group of first.result.groups.periods){
   const list=pcChanges.filter(c=>group.rowIndexes.includes(c.index));await loadAll();const {data,result}=await evalNow(list),fresh=result.groups.periods.find(g=>g.periodId===group.periodId);if(!fresh)continue;
   const period=data.periods.find(p=>p.id===group.periodId),initialRows=clone(data.periodClients.filter(pc=>pc.periodId===group.periodId));
   try{await window.vatBulk246.commitBulk({periodId:group.periodId,steps:fresh.steps},initialRows,clone(period));for(const i of fresh.rowIndexes){done.add(i);skipped.delete(i)}}catch(e){note(fresh.rowIndexes,'未儲存：'+(e.message||'整期未完成儲存'))}
  }
  // Clients: re-read inside one transaction; skip a client whose edited fields changed since the preview.
  const clientEval=await evalNow(changes.filter(c=>c.store==='clients'));
  if(clientEval.result.groups.clients.length)await new Promise(resolve=>{const tr=db.transaction(['clients'],'readwrite'),store=tr.objectStore('clients'),at=nowISO(),pending=[];
   for(const group of clientEval.result.groups.clients){const r=store.get(group.id);r.onsuccess=()=>{const now=r.result,spec=sync.FIELDS.clients;if(!now||Object.keys(group.fields).some(f=>!sync.same(spec[f],now[f]??'',group.baseline[f]))){note(group.rowIndexes,'客戶資料已更新，未套用');return}store.put({...now,...group.fields,updatedAt:at});pending.push(group)}}
   tr.oncomplete=()=>{for(const g of pending)for(const i of g.rowIndexes){done.add(i);skipped.delete(i)}resolve()};tr.onabort=tr.onerror=()=>{for(const g of clientEval.result.groups.clients)note(g.rowIndexes,'客戶資料未完成儲存');resolve()};});
  // Cases: the case engine's own transaction (baseline check, revision, reminders).
  const caseEval=await evalNow(changes.filter(c=>c.store==='cases'));
  for(const group of caseEval.result.groups.cases){try{await commitCase219({...group.baseline,...group.fields},group.baseline);for(const i of group.rowIndexes){done.add(i);skipped.delete(i)}}catch(e){note(group.rowIndexes,'未儲存：'+(e.message||'案件未完成儲存'))}}
  // Calendar notes: same fields and history entry as the note editor.
  const calendarEval=await evalNow(changes.filter(c=>c.store==='calendarNotes'));
  for(const group of calendarEval.result.groups.calendarNotes){await new Promise(resolve=>{const tr=db.transaction(['calendarNotes','calendarHistory'],'readwrite'),store=tr.objectStore('calendarNotes'),at=nowISO();let ok=false;const r=store.get(group.id);
   r.onsuccess=()=>{const before=r.result;if(!before||JSON.stringify(before)!==JSON.stringify(group.baseline)){note(group.rowIndexes,'記事已更新，未套用');return}const next={...before,...group.fields,updatedAt:at};store.put(next);tr.objectStore('calendarHistory').put({id:uid('calh'),noteId:next.id,action:'編輯',at,before:clone(before),after:clone(next),createdAt:at,updatedAt:at});ok=true};
   tr.oncomplete=()=>{if(ok)for(const i of group.rowIndexes){done.add(i);skipped.delete(i)}resolve()};tr.onabort=tr.onerror=()=>{note(group.rowIndexes,'記事未完成儲存');resolve()};});}
  for(const c of changes)if(!done.has(c.index)&&!skipped.has(c.index))skipped.set(c.index,'未套用');
  let refreshed=true;try{await loadAll()}catch{refreshed=false}
  const list=[...skipped.entries()].sort((a,b)=>a[0]-b[0]).slice(0,200).map(([i,reason])=>{const c=changes.find(x=>x.index===i),label=sync.FIELDS[c.store][c.field].label;return `<tr><td>第 ${i+1} 筆</td><td>${esc(label)}</td><td>${esc(reason)}</td></tr>`}).join('');
  showModal('墨記變更匯入結果',`<p role="status">已套用 ${done.size} 筆；未套用 ${skipped.size} 筆。${refreshed?'':'畫面更新失敗，請重新整理後確認，勿重複匯入。'}</p>${skipped.size?`<div class="bulk-work-table215"><table><thead><tr><th>變更</th><th>欄位</th><th>原因</th></tr></thead><tbody>${list}</tbody></table></div>`:''}<p class="small muted">安全備份已於套用前下載。</p>`,[{text:'關閉',value:false}],()=>{});
  return {applied:done.size,skipped:skipped.size};
 }
 const renderBackupBefore246=renderBackup;
 renderBackup=function(){renderBackupBefore246();mount()};
})();
/* VAT_SUMI_SYNC_UI246_END */
