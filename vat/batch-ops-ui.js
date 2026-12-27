/* VAT 2.46 batch operations UI. Every batch mirrors its single-record path and writes in one transaction. */
(function(){
 const ops=createVATBatchOps246();

 /* 1. Full overwrite: show what each optional store holds now and in the backup. */
 const renderBackupBefore246=renderBackup;
 renderBackup=function(){
  renderBackupBefore246();
  const row=$('#backupSummary .kpi-row');if(!row)return;
  for(const [label,count] of [['事務所交辦',(state.officeRequests||[]).length],['年度利率',(state.leaseRates||[]).length]]){
   const node=vatElement214('span','kpi',`${label} ${count}`);node.dataset.backupKpi246=label;row.append(node);
  }
 };
 window.vatRestoreCounts246=backup=>ops.restoreCountsText(state,backup);
 window.vatRestoreWarning246=backup=>ops.restoreClearWarning(state,backup);

 /* 2. Partial export of customers: their office-request members and (客戶庫) their own tasks. */
 const partialBefore246=addContractPartial220;
 addContractPartial220=function(data,scope){
  partialBefore246(data,scope);
  ops.partialExtras(scope,data,{officeRequests:state.officeRequests||[],workTasks:state.workTasks||[]});
 };
 const partialOriginals246=new WeakMap();
 const mergeBefore246=mergeBackup;
 mergeBackup=async function(b){
  if(!ops.hasPartialOffice(b?.data))return mergeBefore246(b);
  try{validateBackup210(b)}catch(e){toast(e.message);return}
  const raw=clone(b.data.officeRequests),resolved={...b,data:{...b.data,officeRequests:ops.mergeOfficePartial(raw,await getAll('officeRequests'),nowISO())}};
  partialOriginals246.set(resolved,raw);
  return mergeBefore246(resolved);
 };
 // Resolve again at commit time so another tab's member changes are not overwritten.
 const commitBefore246=commitBackupMerge211;
 commitBackupMerge211=async function(b,choice){
  const raw=partialOriginals246.get(b);
  if(!raw)return commitBefore246(b,choice);
  return commitBefore246({...b,data:{...b.data,officeRequests:ops.mergeOfficePartial(raw,await getAll('officeRequests'),nowISO())}},choice);
 };
 const partialHost=$('#partialScope')?.closest('.card-b');
 if(partialHost&&!$('#partialOfficeHint246')){
  const hint=vatElement214('p','small muted','客戶庫與目前選定客戶：會一併匯出這些客戶的事務所交辦進度（只含這些客戶）；客戶庫另含這些客戶的自訂待辦。合併時只更新檔案內客戶的交辦進度，其他客戶保留。');
  hint.id='partialOfficeHint246';partialHost.append(hint);
 }

 /* 3. Batch TXT export can record the same notification history as copying one notice. */
 const exportCard=$('#exportTxtBtn')?.closest('.card-b');
 if(exportCard&&!$('#txtRecordNotice246')){
  const label=vatElement214('label','small');label.style.display='flex';label.style.gap='6px';label.style.alignItems='center';
  label.innerHTML='<input type="checkbox" id="txtRecordNotice246"> 同時記錄為已發送通知';
  label.title='每位輸出客戶、每個模板記錄一筆通知（與複製通知相同）';
  $('#exportTxtBtn').before(label);
 }
 const exportBefore246=exportTemplateTxt;
 exportTemplateTxt=function(){
  if(!$('#txtRecordNotice246')?.checked)return exportBefore246();
  const period=currentPeriod(),templates=$$('.txt-template-choice:checked').map(x=>templateById(x.value)).filter(Boolean);
  const ids=[...($('#txtClients')?.selectedOptions||[])].map(o=>o.value),pcs=period?resolveNotice244(ids,exportRows244()):[];
  const items=ops.exportTargets(templates,pcs,exportAllowed244).map(x=>({...x,content:applyTemplate(x.template.typeId,x.template.text||'',x.pc,period)}));
  const expected=ops.exportFileCount(templates,pcs,exportAllowed244),download=downloadBlob;let files=0,result;
  downloadBlob=function(...args){files++;return download.apply(this,args)};
  try{result=exportBefore246()}finally{downloadBlob=download}
  if(!files)return result;
  if(files!==expected||!items.length){toast('TXT 已輸出，但名單與記錄範圍不一致，未記錄通知；請重新確認名單');return result}
  const at=nowISO(),rows=ops.noticeRecords(items,at,()=>uid('notice'));
  writeBatch210(rows.map(value=>({store:'notifications',value}))).then(()=>loadAll())
   .then(()=>toast(`已輸出 ${files} 份 TXT，並記錄 ${rows.length} 筆已發送通知`))
   .catch(()=>toast('TXT 已輸出，但通知紀錄未儲存，請重新整理確認後再記錄'));
  return result;
 };

 /* 4. Pre-shipping: mark the current results as sent; insufficient stickers are listed and skipped. */
 const preTools=$('#preShipPrintResults291')?.parentElement;
 if(preTools&&!$('#preShipBatchSend246')){
  const button=vatElement214('button','btn small','目前結果標記已寄送');button.type='button';button.id='preShipBatchSend246';
  button.title='逐戶檢查貼紙；不足或未選寄送種類者會列出並略過';button.onclick=()=>openPreShipBatch246();
  preTools.prepend(button);
 }
 const preRow=r=>({pcId:r.id,clientId:r.clientId,name:(r.code?r.code+' ':'')+r.name,type:r.type,sent:r.sent});
 const stickerMap=()=>new Map(state.clients.map(c=>[c.id,clientStickerCount(c)]));
 function openPreShipBatch246(){
  const p=currentPeriod();if(!p){toast('請先選擇期別');return}
  const rows=preShipResult291().filter(r=>!r.sent);
  if(!rows.length){toast('目前結果沒有未寄送的客戶');return}
  const plan=ops.planPreShip(rows.map(preRow),stickerMap(),stickerUseFor);
  const ok=plan.ok.map(x=>`<label><input type="checkbox" class="preship-batch246" value="${esc(x.pcId)}" checked><span>${esc(x.name)}</span><small>${esc(x.type)}｜扣 ${money(x.need)} 張，剩 ${money(x.after)} 張</small></label>`).join('');
  const skipped=plan.skipped.length?`<div class="notice warn" style="margin-top:9px"><div class="strong">將略過 ${plan.skipped.length} 位（不會記錄寄送）</div><ul class="preship-skip246">${plan.skipped.map(x=>`<li>${esc(x.name)}：${esc(x.reason)}</li>`).join('')}</ul></div>`:'';
  guardedWorkspaceModal('目前結果標記已寄送',`<p class="small">與單筆「已寄送」相同：寄送日期記為今天，扣除貼紙並寫入寄送紀錄。已寄送的客戶不列入。</p>${plan.ok.length?`<section class="picker244"><div class="bar244"><strong>可標記 ${plan.ok.length} 位</strong></div><div class="choices244">${ok}</div></section>`:'<div class="empty">沒有可標記的客戶</div>'}${skipped}`,async()=>{
   const ids=$$('.preship-batch246:checked').map(n=>n.value);if(!ids.length)throw Error('請至少勾選一位客戶');
   const fresh=preShipModels291(p.id).filter(r=>ids.includes(r.id));
   if(fresh.length!==ids.length||fresh.some(r=>r.sent))throw Error('客戶資料已變更，請重新開啟');
   const again=ops.planPreShip(fresh.map(preRow),stickerMap(),stickerUseFor);
   if(again.skipped.length)throw Error('貼紙或寄送設定已變更，未儲存：'+again.skipped.map(x=>x.name+' '+x.reason).join('；'));
   const date=localDate(),clients=new Map(),writes=[];
   for(const item of again.ok){
    const old=await getOne('periodClients',item.pcId),pc=clone(state.periodClients.find(x=>x.id===item.pcId)),client=clients.get(item.clientId)||clone(clientById(item.clientId));
    if(!pc||!client)throw Error('客戶資料已變更，請重新開啟');
    const sh=normalizeShip(pc.preShipping||{});if(sh.sent)throw Error((item.name||'客戶')+' 已由其他視窗記錄寄送，請重新開啟');
    sh.sent=true;sh.sentDate=date;applyClientStickerCount(client,item.after,`${sh.type}寄送`,p.id);client.updatedAt=nowISO();clients.set(client.id,client);
    pc.preShipping=sh;pc.shippingHistory=(pc.shippingHistory||[]).concat({id:uid('ship'),date:sh.sentDate,address:sh.addressText||'',type:sh.type||'',note:sh.note||'',stickerUsed:item.need,stickerBalanceAfter:item.after,createdAt:nowISO(),updatedAt:nowISO()});pc.updatedAt=nowISO();
    writes.push({store:'periodClients',value:preparedPC210(pc,old||null)});
   }
   await writeBatch210([...[...clients.values()].map(value=>({store:'clients',value})),...writes]);
   await loadAll();state.workTab='preShip';renderWork();
   toast(`已記錄 ${writes.length} 位客戶寄送${plan.skipped.length?`；略過 ${plan.skipped.length} 位`:''}`);
  },'preShipBatchError246');
  const save=$('#modalRoot .modal-foot button:last-child');if(save){save.textContent='標記已寄送';save.disabled=!plan.ok.length;}
 }

 /* 5. Office request: one status and/or one step for several members, one revision. */
 const renderOfficeBefore246=renderOffice244;
 renderOffice244=function(){
  renderOfficeBefore246();
  const edit=$('#editOffice244'),row=(state.officeRequests||[]).find(r=>r.id===officeView244.id);
  if(!edit||!row||$('#batchOffice246'))return;
  const button=vatElement214('button','btn','批次更新進度');button.type='button';button.id='batchOffice246';button.onclick=()=>openOfficeBatch246(row);edit.after(button);
 };
 function openOfficeBatch246(row){
  const clients=new Map(state.clients.map(c=>[c.id,c]));
  const people=row.members.map(m=>{const c=clients.get(m.clientId);return {id:m.clientId,name:`${c?.name||'已移除客戶'}（${officeStatus244[m.status]||m.status}）`,code:c?.code||''}});
  const reset=guardedWorkspaceModal('批次更新交辦進度',`<strong>${esc(row.title)}</strong>
  <div class="form-grid two"><label class="field">套用狀態<select id="officeBatchStatus246" class="select"><option value="">不變更狀態</option>${statusOptions244('')}</select></label>
  <label class="field">同時新增步驟（選填，不列入通知）<input id="officeBatchStep246" class="input" maxlength="500" placeholder="例如：已電話提醒"></label></div>
  <p class="small muted">已有相同步驟的客戶不重複新增。</p>${clientPicker244(people,[])}`,async()=>{
   const result=ops.batchOfficeMembers(row,pickedIds244(),{status:$('#officeBatchStatus246').value,stepText:$('#officeBatchStep246').value},officeStatus244);
   if(!result.changed)throw Error('所選客戶的狀態與步驟都已相同，沒有需要更新的內容');
   await writeOffice244(row,{...row,members:result.members});
   toast(`已更新 ${result.changed} 位客戶的交辦進度${result.duplicates?`；${result.duplicates} 位已有相同步驟未重複新增`:''}`);
  },'officeError244');
  wirePicker244();reset();
 }

 /* 6. Accounting step 5: batch completion only for customers with no pending documents. */
 const accountingHost=$('#accountingBatchReturnBtn');
 if(accountingHost&&!$('#accountingBatchCompleteBtn246')){
  const button=vatElement214('button','btn','批次標記帳務完成');button.id='accountingBatchCompleteBtn246';button.type='button';button.onclick=()=>openAccountingBatch246();accountingHost.after(button);
 }
 const pendingCount=pc=>accPendingDocs(pc).length;
 const toolsBefore246=renderAccountingTools245;
 renderAccountingTools245=function(){
  toolsBefore246();
  const p=currentPeriod(),button=$('#accountingBatchCompleteBtn246');
  if(button)button.disabled=!p||p.status==='已結束'&&!p.unlocked||!pcForPeriod().some(pc=>!ops.accountingEligible(pc,pendingCount,accountingPeriodLocked218));
 };
 function openAccountingBatch246(){
  const p=currentPeriod();if(!p||p.status==='已結束'&&!p.unlocked){toast('本期已結束，請先解鎖再修改帳務資料');return}
  const pcs=clone(pcForPeriod()),reasons=pcs.map(pc=>ops.accountingEligible(pc,pendingCount,accountingPeriodLocked218));
  const eligible=pcs.filter((pc,i)=>!reasons[i]),done=reasons.filter(r=>r==='已完成').length,pending=reasons.filter(r=>r==='仍有欠缺文件待補').length;
  if(!eligible.length){toast('本期沒有可標記完成的客戶（需無待補文件且尚未完成）');return}
  const reset=guardedWorkspaceModal('批次標記帳務完成',`<p class="small">與單筆「標記帳務完成」相同：完成時間記為現在。只列出無待補文件、尚未完成的客戶${pending||done?`（未列入：尚有待補 ${pending} 位、已完成 ${done} 位）`:''}。</p>${clientPicker244(eligible.map(pc=>({id:pc.id,name:pc.snapshot?.name||'',code:pc.snapshot?.code||''})),[])}`,async()=>{
   const plan=ops.planAccountingComplete(clone(pcForPeriod()),pickedIds244(),pendingCount,accountingPeriodLocked218);
   if(!plan.ok.length&&!plan.rejected.length)throw Error('請至少選擇一位客戶');
   if(plan.rejected.length)throw Error('以下客戶目前不能標記完成，未儲存：'+plan.rejected.map(r=>`${r.name||r.id}（${r.reason}）`).join('、'));
   const at=nowISO(),writes=plan.ok.map(pc=>{const next=clone(pc);next.accountingCompletedAt=at;next.updatedAt=at;return {store:'periodClients',value:preparedPC210(next,pc)}});
   await writeBatch210(writes);await loadAll();renderAccounting();
   toast(`已將 ${writes.length} 位客戶標記帳務完成`);
  },'accountingBatchError246');
  wirePicker244();reset();
 }

 /* 7. Print: the same single-customer page for several customers, one customer per page. */
 const multi246={clients:new Set()};
 const clientField=$('#pdfClient')?.closest('.field');
 if(clientField&&!$('#pdfClientMulti246')){
  const toggle=vatElement214('label','check-row');toggle.style.marginTop='7px';
  toggle.innerHTML='<input type="checkbox" id="pdfClientMulti246"> <span>一次列印多位客戶（每位客戶一頁）</span>';
  // Not picker244/choices244: other modules select the first of those classes in the document.
  const box=vatElement214('section','');box.id='pdfClientsBox246';box.hidden=true;box.setAttribute('aria-label','選擇列印客戶');
  box.innerHTML='<select id="pdfClients246" multiple hidden aria-hidden="true" tabindex="-1"></select><div class="pdf-clients246-bar"><label><input type="checkbox" id="pdfClientsAll246"> 全選本期客戶</label><small id="pdfClientsCount246" role="status"></small></div><div class="pdf-clients246" id="pdfClientsList246" role="group" aria-label="列印客戶"></div>';
  clientField.after(toggle,box);
  $('#pdfClientMulti246').onchange=()=>drawPdfClients246();
  $('#pdfClientsAll246').onchange=e=>{for(const el of $$('.pdf-client246'))el.checked=e.target.checked;syncPdfClients246();};
  $('#pdfClientsList246').onchange=()=>syncPdfClients246();
 }
 const multiActive246=()=>$('#pdfScope')?.value==='client'&&!!$('#pdfClientMulti246')?.checked;
 function syncPdfClients246(){
  const boxes=$$('.pdf-client246');multi246.clients=new Set(boxes.filter(el=>el.checked).map(el=>el.dataset.client));
  const select=$('#pdfClients246');for(const option of select?.options||[])option.selected=multi246.clients.has(option.dataset.client);
  const count=boxes.filter(el=>el.checked).length,all=$('#pdfClientsAll246');
  if(all){all.checked=!!boxes.length&&count===boxes.length;all.indeterminate=count>0&&count<boxes.length;all.disabled=!boxes.length;}
  if($('#pdfClientsCount246'))$('#pdfClientsCount246').textContent=`已選 ${count} / ${boxes.length} 位`;
 }
 function drawPdfClients246(){
  const box=$('#pdfClientsBox246');if(!box)return;const on=!!$('#pdfClientMulti246')?.checked;
  box.hidden=!on;clientField?.classList.toggle('hidden',on);
  if(!on)return;
  const pcs=pcForPeriod($('#pdfPeriod')?.value||state.periodId),selected=new Set(ops.carrySelection(multi246.clients,pcs));
  $('#pdfClients246').innerHTML=pcs.map(pc=>`<option value="${esc(pc.id)}" data-client="${esc(pc.clientId)}">${esc(pc.snapshot?.code||'')}</option>`).join('');
  $('#pdfClientsList246').innerHTML=pcs.map(pc=>`<label><input type="checkbox" class="pdf-client246" value="${esc(pc.id)}" data-client="${esc(pc.clientId)}" ${selected.has(pc.id)?'checked':''}><span>${esc(pc.snapshot?.name||'')}</span><small>${esc(pc.snapshot?.code||'')}</small></label>`).join('')||'<p class="empty">本期尚無客戶</p>';
  syncPdfClients246();
 }
 const renderPdfBefore246=renderPdf;
 renderPdf=function(){renderPdfBefore246();drawPdfClients246();};
 function multiClientPages246(){
  const pid=$('#pdfPeriod').value,p=state.periods.find(x=>x.id===pid);if(!p)return null;
  const ids=$$('.pdf-client246:checked').map(el=>el.value),pcs=ops.multiClientOrder(pcForPeriod(pid),ids);if(!pcs.length)return null;
  const mode=$('#pdfClientMode').value,total=pcs.length;
  const html=pcs.map((pc,i)=>{
   if(mode==='basic')return clientBasicPage(p,pc,i+1,total);
   if(mode==='period')return clientPage(p,pc,i+1,total);
   const yearPcs=state.periodClients.filter(x=>x.clientId===pc.clientId&&Number(state.periods.find(z=>z.id===x.periodId)?.year)===Number(p.year)).sort((a,b)=>a.periodId.localeCompare(b.periodId));
   return mode==='yearTable'?clientYearTablePage(p,pc,yearPcs,i+1,total):clientYearBlocksPage(p,pc,yearPcs,i+1,total);
  }).join('');
  return {html,orientation:$('#pdfOrientation').value==='landscape'?'landscape':'portrait'};
 }
 const wireBefore246=wire;
 wire=function(){
  wireBefore246();
  const builder=pdfLayoutBuilder212;
  pdfLayoutBuilder212=function(prepareOnly=false){if(!prepareOnly||!multiActive246())return builder(prepareOnly);$('#feePrintStyle211')?.remove();return multiClientPages246();};
  const output=buildPdf;
  buildPdf=function(...args){if(multiActive246()&&!$$('.pdf-client246:checked').length){toast('請至少勾選一位客戶');return}return output(...args)};
  $('#exportPdfBtn').onclick=buildPdf;
 };
})();
