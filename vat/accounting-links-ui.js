/* VAT 2.18: shared accounting progress, explicit legacy review and read-only closed periods. */
function accountingPeriodLocked218(pc){const period=state.periods.find(p=>p.id===pc?.periodId);return !period||period.status==='已結束'&&!period.unlocked;}
function accountingCanEdit218(pc){if(accountingPeriodLocked218(pc)){toast('本期已結束，請先解鎖再修改帳務資料');return false}return true;}
function accountingLinkReviews218(){
 if(typeof createAccountingLinkEngine218!=='function')return [];
 return createAccountingLinkEngine218().plan({beforeRows:state.periodClients,proposedRows:state.periodClients,baselineRows:state.periodClients,periods:state.periods,changedIds:[],at:nowISO(),mode:'seed'}).events.review;
}
function accountingLinkKey218(pc,item,field){return JSON.stringify([pc?.clientId||'',field,item?.sourcePeriodId||pc?.periodId||'',accItemRootId(item)]);}
function accountingLinkPeers218(pc,item,field){const key=accountingLinkKey218(pc,item,field);return state.periodClients.flatMap(owner=>(owner[field]||[]).filter(other=>accountingLinkKey218(owner,other,field)===key).map(other=>({pc:owner,item:other})));}
function accountingLinkNote218(pc,item,kind){
 const field=kind==='missing'?'accountingMissingDocs':'accountingReturnItems',link=item.accountingLink218,peers=accountingLinkPeers218(pc,item,field),inherited=accItemIsInherited(item,pc);
 if(link?.version===1){const actor=state.periodClients.find(owner=>owner.id===link.changedPCId),period=actor?state.periods.find(p=>p.id===actor.periodId):null,source=period?periodLabel(period):'操作來源已刪除';return `${item.status==='done'?'聯動完成':'聯動待處理'} · ${source}`;}
 return inherited||peers.length>1?'同一事項，跨期聯動':'本期建立';
}
accountingDocRows=function(items,kind,originPcId='',pcOverride=null){
 const pc=pcOverride||state.periodClients.find(x=>x.id===state.accountingPCId)||null;if(!items.length)return '<div class="accounting-empty-note">目前沒有資料</div>';
 const locked=accountingPeriodLocked218(pc),field=kind==='missing'?'accountingMissingDocs':'accountingReturnItems';
 return `<div class="table-wrap"><table class="accounting-doc-table" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" style="width:38px"></th><th role="columnheader">${kind==='missing'?'欠缺文件':'待歸資料'}</th><th role="columnheader">備註</th><th role="columnheader" style="width:68px">狀態</th><th role="columnheader" style="width:116px">記錄時間</th><th role="columnheader" style="width:148px">來源／聯動</th><th role="columnheader" style="width:80px"></th></tr></thead><tbody role="rowgroup">${items.map(item=>`<tr role="row" data-accounting-link218="${esc(accountingLinkKey218(pc,item,field))}"><td role="cell"><input type="checkbox" class="acct-row-check" data-kind="${esc(kind)}" data-id="${esc(item.id)}" ${originPcId?`data-origin-pc="${esc(originPcId)}"`:''} ${locked?'disabled':''}></td><td role="cell" class="accounting-doc-name">${esc(item.name||'')}</td><td role="cell" class="accounting-row-note">${esc(item.note||'')}</td><td role="cell" class="accounting-row-status">${item.status==='done'?statusBadge(kind==='missing'?'已補':'已歸檔',kind==='missing'?'green':'blue'):statusBadge(kind==='missing'?'待補':'待歸',kind==='missing'?'orange':'blue')}</td><td role="cell" class="accounting-record-time">${esc(fmtDateTime(accItemRecordedAt(item)))}</td><td role="cell" class="accounting-source"><div>${esc(accItemSourceLabel(item,pc))}</div><div class="small muted accounting-link-note218">${esc(accountingLinkNote218(pc,item,kind))}</div>${item.accountingLink218?.changedAt?`<div class="small muted">${esc(fmtDateTime(item.accountingLink218.changedAt))}</div>`:''}</td><td role="cell" class="accounting-row-actions">${originPcId?'':`<button class="btn small" style="white-space:nowrap" data-acct-edit="${esc(kind)}" data-id="${esc(item.id)}" ${locked?'disabled':''}>編輯</button>${kind==='missing'&&item.status!=='done'?` <button type="button" class="btn small" data-acct-quick229="${esc(item.id)}" ${locked?'disabled':''}>標記已補</button>`:''}`}</td></tr>`).join('')}</tbody></table></div>`;
};
accountingMissingSection=function(pc){
 const docs=accDocs(pc),pending=accPendingDocs(pc).length,locked=accountingPeriodLocked218(pc);
 return `<div class="accounting-section"><div class="accounting-section-head"><div><div class="strong">欠缺文件</div><div class="tiny muted">同一延續事項共用處理狀態；每期備註與排程保留。</div></div><div class="actions"><span class="badge ${pending?'b-orange':'b-green'}">待補 ${pending}</span><button id="addAccountingMissingBtn" class="btn small primary" ${locked?'disabled':''}>新增</button></div></div><div class="accounting-section-body"><div class="accounting-batch-actions"><button class="btn small" data-acct-batch-kind="missing" data-acct-batch-action="done" ${locked?'disabled':''}>批量標記已補</button><button class="btn small" data-acct-batch-kind="missing" data-acct-batch-action="pending" ${locked?'disabled':''}>批量改回待補</button><button class="btn small danger" data-acct-batch-kind="missing" data-acct-batch-action="delete" ${locked?'disabled':''}>批量刪除</button><button class="btn small" id="goMissingNoticeBtn">開啟缺件通知模板</button></div>${accountingDocRows(docs,'missing','',pc)}</div></div>`;
};
accountingReturnSection=function(pc){
 const items=accReturns(pc),locked=accountingPeriodLocked218(pc);
 return `<div class="accounting-section"><div class="accounting-section-head"><div><div class="strong">待歸資料</div><div class="tiny muted">跨期完成或改回待處理時，同一來源會一併更新。</div></div><button id="addAccountingReturnBtn" class="btn small primary" ${locked?'disabled':''}>新增</button></div><div class="accounting-section-body"><div class="accounting-batch-actions"><button class="btn small" data-acct-batch-kind="return" data-acct-batch-action="done" ${locked?'disabled':''}>批量標記已處理</button><button class="btn small" data-acct-batch-kind="return" data-acct-batch-action="pending" ${locked?'disabled':''}>批量改回待處理</button><button class="btn small danger" data-acct-batch-kind="return" data-acct-batch-action="delete" ${locked?'disabled':''}>批量刪除</button></div>${accountingDocRows(items,'return','',pc)}</div></div>`;
};
function guardedWorkspaceModal(title,html,save,errorId='accountingItemError218'){
 showModal(title,html,[{text:'取消',value:false},{text:'儲存',value:true,cls:'primary'}],()=>{});
 const root=$('#modalRoot'),dialog=root.querySelector('.modal'),snapshot=()=>JSON.stringify([...dialog.querySelectorAll('input,textarea,select')].map(n=>n.type==='checkbox'?n.checked:n.value));let baseline=snapshot(),busy=false;
 const error=vatElement214('p','notice warn');error.id=errorId;error.hidden=true;error.setAttribute('role','alert');dialog.querySelector('.modal-body').append(error);
 dialog.pendingEdit244=()=>busy||snapshot()!==baseline;
 const close=()=>{if(busy)return;if(snapshot()!==baseline&&!window.confirm('資料尚未儲存，確定捨棄這次變更？'))return;root.classList.remove('show');root.innerHTML=''};
 root.querySelector('[data-close]').onclick=close;root.querySelector('.modal-foot button').onclick=close;root.onclick=e=>{if(e.target===root)close()};dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}});
 root.querySelector('.modal-foot button:last-child').onclick=async()=>{if(busy)return;busy=true;const controls=[...dialog.querySelectorAll('input,textarea,select,button')].map(n=>[n,n.disabled]);controls.forEach(([n])=>n.disabled=true);error.hidden=true;try{await save();baseline=snapshot();if(dialog.isConnected){root.classList.remove('show');root.innerHTML=''}}catch(e){if(error.isConnected){error.hidden=false;error.textContent=e.message||'儲存失敗，請保留目前資料重試'}else toast(e.message||'儲存失敗')}finally{busy=false;controls.forEach(([n,disabled])=>{if(n.isConnected)n.disabled=disabled})}};
 return ()=>{baseline=snapshot();};
}
openAccountingItemModal=function(pc,kind,item=null){
 if(!accountingCanEdit218(pc))return;const draft=clone(pc),missing=kind==='missing',field=missing?'accountingMissingDocs':'accountingReturnItems',original=item?(draft[field]||[]).find(x=>x.id===item.id):null,title=missing?'欠缺文件':'待歸資料';
 if(item&&!original){toast('來源資料已變更，請重新整理');return}
 guardedWorkspaceModal(`${original?'編輯':'新增'}${title}`,`<div class="field"><label for="acctItemName">${title}</label><input id="acctItemName" class="input" value="${esc(original?.name||'')}"></div><div class="field" style="margin-top:12px"><label for="acctItemNote">備註</label><textarea id="acctItemNote" class="textarea" style="min-height:80px">${esc(original?.note||'')}</textarea></div><div class="field" style="margin-top:12px"><label for="acctItemStatus">狀態</label><select id="acctItemStatus" class="select"><option value="pending" ${original?.status!=='done'?'selected':''}>${missing?'待補':'待處理'}</option><option value="done" ${original?.status==='done'?'selected':''}>${missing?'已補':'已處理'}</option></select></div>${original?`<div class="small muted" style="margin-top:12px">來源：${esc(accItemSourceLabel(original,draft))} · ${esc(accountingLinkNote218(draft,original,kind))}</div>`:''}`,async()=>{
  const name=$('#acctItemName').value.trim(),note=$('#acctItemNote').value.trim(),status=$('#acctItemStatus').value;if(!name)throw new Error(`請輸入${title}`);if(!['pending','done'].includes(status))throw new Error('請選擇有效狀態');
  const next=clone(draft),items=next[field]||=[],t=nowISO();if(original){const edited=items.find(x=>x.id===original.id);edited.name=name;edited.note=note;edited.status=status;edited.updatedAt=t;}else{const id=uid(missing?'miss':'ret');items.push({id,name,note,status,createdAt:t,updatedAt:t,recordedAt:t,sourcePeriodId:next.periodId,sourcePeriodLabel:taskPeriodLabel210(next.periodId),sourceItemId:id,lineageRootId:id,isCarried:false});}
  next[field]=items;if(missing&&status==='pending')next.accountingCompletedAt='';next.updatedAt=t;await put('periodClients',next);await loadAll();state.accountingPCId=next.id;state.accountingFocus=kind;renderAccounting();toast(`${title}已儲存`);
 });
};
const accountingBatchBefore218=accountingBatchAction;
accountingBatchAction=async function(pc,kind,action,explicitIds){if(!accountingCanEdit218(pc))return false;try{return await accountingBatchBefore218(clone(pc),kind,action,explicitIds)}catch(error){toast(error.message||'未能更新帳務資料，請重試');return false}};
openAccountingCrossClientAdd=function(kind){
 const period=currentPeriod();if(!period||period.status==='已結束'&&!period.unlocked){toast('本期已結束，請先解鎖再新增帳務資料');return}
 const pcs=clone(pcForPeriod()),missing=kind==='missing',title=missing?'欠缺文件':'待歸資料';
 const reset=guardedWorkspaceModal(`批量新增${title}`,`<div class="field"><label for="acctBatchName">${title}</label><input id="acctBatchName" class="input"></div>
 <label class="field">備註<textarea id="acctBatchNote" class="textarea" rows="2"></textarea></label>
 <section class="picker244"><div class="bar244"><strong>選擇本期客戶</strong><small id="acctCount245" role="status"></small></div>
 <input id="acctSearch245" class="input" type="search" placeholder="搜尋客戶、代號或待補文件" aria-label="搜尋批量新增客戶">
 <div class="batch-filters245"><select class="select" id="acctFilter245" aria-label="客戶狀態">
 <option value="">全部客戶</option><option value="work">本期畫面篩選結果</option><option value="missing">尚缺資料</option><option value="clear">無待補文件</option><option value="return">有待歸資料</option><option value="open">帳務未完成</option><option value="done">帳務完成</option><option value="selected">只看已選</option></select>
 <select class="select" id="acctDoc245" aria-label="依待補文件篩選"></select></div>
 <div class="bar244"><label><input type="checkbox" id="acctAll245"> 全選顯示中的客戶</label><button class="btn small" type="button" id="acctClear245">清空選取</button></div>
 <div class="choices244" id="acctChoices245">${pcs.map(pc=>`<label><input class="acct-batch-client" type="checkbox" value="${esc(pc.id)}"><span>${esc(pc.snapshot?.name||'')} <small>${esc(pc.snapshot?.code||'')}</small></span>${workMissingBadge245(pc)}</label>`).join('')}<div class="empty" id="acctEmpty245">沒有符合條件的客戶</div></div></section>`,async()=>{
  const name=$('#acctBatchName').value.trim(),note=$('#acctBatchNote').value.trim(),ids=$$('.acct-batch-client:checked').map(n=>n.value);if(!name)throw new Error(`請輸入${title}`);if(!ids.length)throw new Error('請至少選擇一位客戶');
  const field=missing?'accountingMissingDocs':'accountingReturnItems',t=nowISO(),ops=[];for(const id of ids){const pc=pcs.find(x=>x.id===id);if(!pc)throw new Error('客戶資料已變更');const next=clone(pc),itemId=uid(missing?'miss':'ret');(next[field]||=[]).push({id:itemId,name,note,status:'pending',createdAt:t,updatedAt:t,recordedAt:t,sourcePeriodId:next.periodId,sourcePeriodLabel:taskPeriodLabel210(next.periodId),sourceItemId:itemId,lineageRootId:itemId,isCarried:false});if(missing)next.accountingCompletedAt='';next.updatedAt=t;ops.push({store:'periodClients',value:preparedPC210(next,pc)});}
  await writeBatch210(ops);
  clearAccounting245();state.accountingPCId=state.selectedPCId=ids[0];state.accountingFocus=kind;
  if(missing){state.workQuick229='missing';state.accountDoc245=name;}
  await loadAll();toast(`已為 ${ids.length} 位客戶新增${title}`);
 });
 wireBatchPicker245(pcs);reset();
};
function accountingCompletionSave218(pc,action){
 const oldButton=$('#'+({done:'markAccountingCompleteBtn',time:'saveAccountingTimeBtn',pending:'cancelAccountingCompleteBtn'}[action]));if(!oldButton)return;const button=oldButton.cloneNode(true);oldButton.replaceWith(button);let busy=false;
 button.onclick=async()=>{if(busy||!accountingCanEdit218(pc))return;const next=clone(pc);if(action==='done'&&accPendingDocs(next).length){toast('仍有欠缺文件待補，不能完成');return}if(action==='time'){const value=$('#accountingCompletedAtInput')?.value,date=value?new Date(value):null;if(!date||isNaN(date.getTime())){toast('請輸入有效完成時間');return}next.accountingCompletedAt=date.toISOString()}else next.accountingCompletedAt=action==='done'?nowISO():'';next.updatedAt=nowISO();busy=true;button.disabled=true;try{await put('periodClients',next);await loadAll();state.accountingPCId=next.id;state.accountingFocus='complete';renderAccounting();toast(action==='pending'?'本期帳務已改回未完成':'本期帳務完成資料已儲存')}catch(error){toast(error.message||'未能儲存帳務完成資料')}finally{busy=false;if(button.isConnected)button.disabled=accountingPeriodLocked218(pc)}};
}
const accountingBindBefore218=bindAccountingDetail;
bindAccountingDetail=function(pc){
 // Original listeners edit their captured object. Give them a draft, never the shared state row.
 accountingBindBefore218(clone(pc));for(const action of ['done','time','pending'])accountingCompletionSave218(pc,action);
 if(accountingPeriodLocked218(pc))$('#accountingDetail')?.querySelectorAll('[data-acct-edit],[data-acct-batch-kind],.acct-row-check,#addAccountingMissingBtn,#addAccountingReturnBtn,#markAccountingCompleteBtn,#saveAccountingTimeBtn,#cancelAccountingCompleteBtn,#markPriorReturnDoneBtn,#accountingCompletedAtInput').forEach(n=>n.disabled=true);
};
function accountingReviewLabel218(review){const owner=state.periodClients.find(pc=>pc.id===review.items?.[0]?.pcId),item=owner?.[review.field]?.find(x=>x.id===review.items?.[0]?.itemId),period=state.periods.find(p=>p.id===review.sourcePeriodId);return `${owner?.snapshot?.name||'客戶'} · ${review.field==='accountingMissingDocs'?'欠缺':'待歸'} · ${item?.name||'未命名事項'} · ${period?periodLabel(period):review.sourcePeriodId||'來源期別'}`;}
function openAccountingLinkReview218(scope={periodId:state.periodId}){
 let baselineRows=clone(state.periodClients),selected='',busy=false;
 const filtered=()=>accountingLinkReviews218().filter(review=>(!scope.clientId||review.clientId===scope.clientId)&&(!scope.periodId||review.items.some(item=>item.periodId===scope.periodId)));
 showModal('核對跨期狀態','<div id="accountingReviewBody218"></div>',[{text:'關閉',value:false}],()=>{});
 const render=()=>{const body=$('#accountingReviewBody218');if(!body)return;const reviews=filtered();if(!reviews.length){body.innerHTML='<p role="status">跨期狀態已核對。</p>';return}const review=reviews.find(r=>r.key===selected)||reviews[0];selected=review.key;const structural=String(review.reason||'').includes('重複'),missing=review.field==='accountingMissingDocs',eligible=review.items.filter(item=>review.eligiblePCIds.includes(item.pcId)&&!accountingPeriodLocked218(state.periodClients.find(pc=>pc.id===item.pcId))).sort((a,b)=>periodCompare(b.periodId,a.periodId));
  body.innerHTML=`<div class="field"><label for="accountingReviewRoot218">待核對事項（${reviews.length}）</label><select id="accountingReviewRoot218" class="select">${reviews.map(r=>`<option value="${esc(r.key)}" ${r.key===selected?'selected':''}>${esc(accountingReviewLabel218(r))}</option>`).join('')}</select></div><p class="small">${esc(review.reason||'舊紀錄的狀態不一致')}。${structural?'請先回該期明細核對並移除重複項目。':'請選擇同一事項目前的處理狀態。'}</p><div class="table-wrap"><table><thead><tr><th>期別</th><th>狀態</th><th>完成時間</th></tr></thead><tbody>${review.items.map(item=>`<tr><td>${esc(taskPeriodLabel210(item.periodId))}${accountingPeriodLocked218(state.periodClients.find(pc=>pc.id===item.pcId))?' · 已結束':''}</td><td>${item.status==='done'?missing?'已補':'已處理':missing?'待補':'待處理'}</td><td>${esc(item.completedAt?fmtDateTime(item.completedAt):'—')}</td></tr>`).join('')}</tbody></table></div><div class="field" style="margin-top:16px"><label for="accountingReviewOwner218">操作期別</label><select id="accountingReviewOwner218" class="select" ${eligible.length?'':'disabled'}>${eligible.map(item=>`<option value="${esc(item.pcId)}">${esc(taskPeriodLabel210(item.periodId))}</option>`).join('')||'<option>需先解鎖相關期別</option>'}</select></div><div class="actions" style="margin-top:16px;justify-content:flex-start"><button class="btn primary" id="accountingReviewDone218" ${eligible.length&&!structural?'':'disabled'}>統一設為${missing?'已補':'已處理'}</button><button class="btn" id="accountingReviewPending218" ${eligible.length&&!structural?'':'disabled'}>統一設為${missing?'待補':'待處理'}</button></div><p id="accountingReviewError218" role="alert" hidden></p><details class="vat-help217"><summary>核對規則</summary><p>只更新同一來源的處理狀態。各期文字、排程及整期帳務完成紀錄保留；已結束的來源期只接收聯動進度。</p></details>`;
  $('#accountingReviewRoot218').onchange=e=>{selected=e.target.value;render()};
  const save=async status=>{if(busy)return;const ownerId=$('#accountingReviewOwner218')?.value,item=eligible.find(x=>x.pcId===ownerId);if(!item)return;busy=true;const modal=body.closest('.modal'),buttons=[...modal.querySelectorAll('button,input,select')],enabled=new Map(buttons.map(n=>[n,!n.disabled]));buttons.forEach(n=>n.disabled=true);body.setAttribute('aria-busy','true');try{await resolveAccountingLink218({pcId:item.pcId,field:review.field,itemId:item.itemId,status,baselineRows});await loadAll();baselineRows=clone(state.periodClients);if(body.isConnected){render();toast('同一事項的跨期狀態已更新')}}catch(error){if(body.isConnected){const message=$('#accountingReviewError218');message.hidden=false;message.textContent=error.message||'未能儲存，請保留畫面重試';}else toast(error.message||'未能儲存跨期狀態')}finally{busy=false;if(body.isConnected){body.removeAttribute('aria-busy');for(const[n,wasEnabled]of enabled)if(n.isConnected)n.disabled=!wasEnabled;}}};
  $('#accountingReviewDone218').onclick=()=>save('done');$('#accountingReviewPending218').onclick=()=>save('pending');
 };
 render();
}
const accountingDetailBefore218=renderAccountingDetail;
renderAccountingDetail=function(){const result=accountingDetailBefore218(),root=$('#accountingDetail'),pc=state.periodClients.find(x=>x.id===state.accountingPCId&&x.periodId===state.periodId);if(!root||!pc)return result;root.querySelector('#accountingLocked218')?.remove();if(accountingPeriodLocked218(pc)){const banner=vatElement214('div','notice','本期已結束：明細唯讀，後期處理仍會聯動顯示。');banner.id='accountingLocked218';const button=vatElement214('button','btn small','解鎖本期修改');button.type='button';button.style.marginLeft='10px';button.onclick=()=>{
 openUnlock(currentPeriod());
};banner.append(button);root.prepend(banner);}return result;};
for(const name of ['accountingMissingPage','accountingReturnPage']){
 const previous=name==='accountingMissingPage'?accountingMissingPage:accountingReturnPage;
 const render=function(...args){return previous(...args).replaceAll('目前只輸出待補明細。跨期延續項目已成為本期獨立紀錄。','目前只輸出待補明細。同一來源跨期聯動。').replaceAll('延續後已獨立','同一事項跨期聯動');};
 if(name==='accountingMissingPage')accountingMissingPage=render;else accountingReturnPage=render;
}
// All-period overview shows one source task; period-specific lists keep their own editing keys.
function accountingTaskRef218(row){
 if(!row||!['missing','return'].includes(row.kind))return null;const pc=state.periodClients.find(x=>x.id===row.pcId),field=row.kind==='missing'?'accountingMissingDocs':'accountingReturnItems',item=pc?.[field]?.find(x=>x.id===row.itemId);return item?{pc,item,key:accountingLinkKey218(pc,item,field)}:null;
}
function accountingTaskPreferred218(candidate,current,actorId=''){
 if(actorId&&(candidate.pcId===actorId)!==(current.pcId===actorId))return candidate.pcId===actorId;
 const preferred=row=>row.periodId===state.periodId&&!row.locked?2:!row.locked?1:0,a=preferred(candidate),b=preferred(current);if(a!==b)return a>b;const order=periodCompare(candidate.periodId,current.periodId);return order!==0?order>0:String(candidate.key).localeCompare(String(current.key))<0;
}
const accountingTaskListBefore218=taskList210;
taskList210=function(){const rows=accountingTaskListBefore218();if(taskRuntime210.scope!=='all')return rows;const selected=new Map(),keys=new Map();for(const row of rows){const ref=accountingTaskRef218(row);if(!ref)continue;keys.set(row.key,ref.key);const previous=selected.get(ref.key);if(!previous||accountingTaskPreferred218(row,previous))selected.set(ref.key,row);}return rows.filter(row=>!keys.has(row.key)||selected.get(keys.get(row.key))===row);};
const accountingTaskCalendarBefore218=taskCalendarItems210;
taskCalendarItems210=function(){const events=accountingTaskCalendarBefore218(),rows=new Map(workTasks210().map(row=>[row.key,row])),selected=new Map(),keys=new Map();for(const event of events){if(event.eventKind!=='completed')continue;const row=rows.get(event.taskKey),ref=accountingTaskRef218(row);if(!ref)continue;const at=new Date(row.completedAt).toISOString(),key=JSON.stringify([ref.key,at]),previous=selected.get(key);keys.set(event.id,key);if(!previous||accountingTaskPreferred218(row,rows.get(previous.taskKey),ref.item.accountingLink218?.changedPCId||''))selected.set(key,event);}return events.filter(event=>!keys.has(event.id)||selected.get(keys.get(event.id))===event);};
const accountingGoTaskCalendarBefore218=goTaskCalendar210;
goTaskCalendar210=function(key,eventKind='planned'){
 if(eventKind==='completed'){const row=selectedTask210(key),ref=accountingTaskRef218(row);if(ref&&row.completedAt){const rows=new Map(workTasks210().map(x=>[x.key,x])),at=new Date(row.completedAt).toISOString(),event=taskCalendarItems210().find(e=>{if(e.eventKind!=='completed')return false;const other=rows.get(e.taskKey),otherRef=accountingTaskRef218(other);return otherRef?.key===ref.key&&other.completedAt&&new Date(other.completedAt).toISOString()===at;});if(event)return accountingGoTaskCalendarBefore218(event.taskKey,eventKind);}}
 return accountingGoTaskCalendarBefore218(key,eventKind);
};
