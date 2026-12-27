/* VAT 2.47 batch gaps and orphan references: pure planning only. No DOM, storage or clock access.
   Every planner mirrors the single-record path it batches; the UI module supplies time, ids and engines. */
function createVATBatchMisc247(){
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

 /* 1. Expiry notices across customers: the selected contracts, grouped per customer in list order. */
 function groupExpiry(rows,ids){
  const want=new Set(ids||[]),groups=new Map();
  if(!want.size)throw Error('請至少勾選一份合約');
  let found=0;
  for(const row of rows||[]){
   if(!want.has(row?.id))continue;
   if(!groups.has(row.clientId))groups.set(row.clientId,[]);
   groups.get(row.clientId).push(row);found++;
  }
  if(found!==want.size)throw Error('合約清單已變更，請重新開啟');
  return [...groups].map(([clientId,records])=>({clientId,records}));
 }

 /* 2. Reminder acknowledgements: the same writes as completeCalendarReminder, ackCaseReminder219
       and writeContract220('complete' / 'rent-confirm'), planned together for one transaction. */
 const ACK_KINDS=['calendar','case','contract','rent'];
 const ackKey=item=>item.kind+':'+item.id+(item.kind==='rent'?':'+item.date:'');
 function planReminderAcks({items,data,caseEngine,contractEngine,at,today,makeId}){
  if(!Array.isArray(items)||!items.length)throw Error('請至少勾選一筆提醒');
  const keys=new Set();
  for(const item of items){
   if(!ACK_KINDS.includes(item?.kind))throw Error('提醒類型無效');
   const key=ackKey(item);if(keys.has(key))throw Error('提醒重複，請重新開啟');keys.add(key);
  }
  const puts=[],counts={calendar:0,case:0,contract:0,rent:0},clients=data.clients||[];
  const notes=new Map((data.calendarNotes||[]).map(row=>[row.id,row]));
  for(const item of items.filter(x=>x.kind==='calendar')){
   const note=notes.get(item.id);
   if(!note)throw Error('記事已被刪除，請重新整理');
   if(!same(note,item.baseline))throw Error('記事已在其他分頁變更，請重新開啟');
   if(!note.reminderEnabled||note.reminderCompletedAt)throw Error('記事提醒已完成或已關閉，請重新開啟');
   puts.push({store:'calendarNotes',value:{...copy(note),reminderCompletedAt:at,updatedAt:at}});
   const client=clients.find(c=>c.id===note.clientId);
   puts.push({store:'completed',value:{id:makeId('done'),periodId:'',periodClientId:'',clientName:client?.name||'一般記事',periodLabel:'日曆記事',
    type:'記事提醒',priority:'今天要處理',completedAt:at,result:note.content||'完成',createdAt:at,updatedAt:at}});
   counts.calendar++;
  }
  const cases=new Map((data.cases||[]).map(row=>[row.id,row]));
  for(const item of items.filter(x=>x.kind==='case')){
   puts.push({store:'cases',value:caseEngine.acknowledge({current:cases.get(item.id)||null,baseline:item.baseline,clients,at})});
   counts.case++;
  }
  const rows=data.contracts||[],stored=new Map(rows.map(row=>[row.id,row])),renewed=contractEngine.successors(rows),working=new Map();
  for(const item of items.filter(x=>x.kind==='contract'||x.kind==='rent')){
   // A second action on the same contract continues from the first one's result, like two saves in a row.
   const previous=working.get(item.id),current=previous||stored.get(item.id)||null,baseline=previous||item.baseline;
   let result;
   if(item.kind==='contract'){
    if(current&&renewed.has(item.id))throw Error('此合約已續約，請到下一期處理待辦');
    result=contractEngine.updateTask({current,baseline,at,today,completed:true});
   }else result=contractEngine.confirmRentReminder({current,baseline,at,today,effectiveDate:item.date});
   working.set(item.id,result);counts[item.kind]++;
  }
  if(working.size){
   const edited=new Set(working.keys()),results=[...working.values()];
   for(const row of results)contractEngine.normalize(row,{clients,categories:data.contractCategories||[]});
   contractEngine.validateLinks([...rows.filter(row=>!edited.has(row.id)),...results],{changedIds:edited});
   for(const row of results)puts.push({store:'contracts',value:row});
  }
  return {puts,counts};
 }

 /* Calendar notes: one history entry per note, as the single delete writes. */
 function planNoteDelete(notes,ids,baselines,at,makeId){
  const want=[...new Set(ids||[])];
  if(!want.length)throw Error('請至少勾選一筆記事');
  const map=new Map((notes||[]).map(row=>[row.id,row])),ops=[];
  for(const id of want){
   const note=map.get(id);
   if(!note||(baselines&&!same(note,baselines.get(id))))throw Error('記事已在其他分頁變更，請重新開啟');
   ops.push({store:'calendarHistory',value:{id:makeId('calh'),noteId:note.id,action:'刪除',at,before:copy(note),after:null,createdAt:at,updatedAt:at}});
   ops.push({store:'calendarNotes',action:'delete',id:note.id});
  }
  return ops;
 }

 /* Work tasks: only 其他待辦 (the workTasks store) have a single delete; source items stay in 帳務處理. */
 function planTaskDelete(rows){
  const list=(rows||[]).filter(Boolean),ids=[...new Set(list.filter(x=>x.kind==='manual').map(x=>x.itemId))];
  return {ids,skipped:list.length-ids.length};
 }

 /* 3. Receipt statuses: records of a deleted status move to a chosen status (default 未收到-type). */
 function defaultReceiptTarget(statuses){
  const live=(statuses||[]).filter(s=>s&&s.id);
  return live.find(s=>s.name==='未收到'&&s.active!==false)||live.find(s=>s.name==='未收到')||
   live.find(s=>s.active!==false&&!s.complete)||live.find(s=>!s.complete)||live[0]||null;
 }
 function receiptMoves(removed,chosen,finalStatuses,oldStatuses){
  const kept=new Map((finalStatuses||[]).map(s=>[s.id,s])),old=new Map((oldStatuses||[]).map(s=>[s.id,s]));
  const fallback=defaultReceiptTarget(finalStatuses),out=new Map();
  for(const id of removed||[]){
   let to=chosen?.has(id)?chosen.get(id):undefined;
   // A target that was itself removed (or never chosen) falls back to the default; '' is an explicit clear.
   if(to!==''&&!kept.has(to))to=fallback?.id||'';
   out.set(id,{from:id,fromName:old.get(id)?.name||'',to,toName:to?kept.get(to).name:''});
  }
  return out;
 }
 function applyReceiptMove(pc,move,at,historyId){
  const history=Array.isArray(pc.receiptStatusHistory)?pc.receiptStatusHistory:[];
  return {...pc,receiptStatusId:move.to,receiptStatusText:'',updatedAt:at,
   receiptStatusHistory:[...history,{id:historyId,oldStatus:move.fromName||pc.receiptStatusText||'未設定',newStatus:move.toName||'未設定',changedAt:at}]};
 }

 /* 5. Statutory rates: saved years, newest first. The newest and the year being edited cannot be deleted. */
 function lawYears(laws,formYear){
  const byYear=new Map();
  for(const law of laws||[]){const year=Number(law?.year);if(Number.isInteger(year)&&!byYear.has(year))byYear.set(year,law);}
  const years=[...byYear.keys()].sort((a,b)=>b-a),latest=years[0],editing=Number(formYear);
  return years.map(year=>{const law=byYear.get(year);return {id:law.id,year,interest:law.interest,latest:year===latest,current:year===editing,deletable:year!==latest&&year!==editing}});
 }

 /* 6. Client deletion: tasks block (they hold user notes); office members and notice recipients are pruned. */
 function planClientDelete({deleted,survivors,officeRequests,templates,notificationTypes,workTasks,at}){
  const gone=id=>deleted.has(id)&&!survivors.has(id),blocked=[],puts=[];let office=0,recipients=0;
  const tasks=(workTasks||[]).filter(t=>t&&gone(t.clientId));
  if(tasks.length)blocked.push(`此客戶仍有 ${tasks.length} 筆其他待辦，請先在今日待辦改選待辦的客戶或刪除待辦`);
  for(const row of officeRequests||[]){
   const members=Array.isArray(row?.members)?row.members:[],keep=members.filter(m=>!gone(m?.clientId));
   if(keep.length===members.length)continue;
   if(!keep.length){blocked.push(`此客戶是事務所交辦「${row.title||row.id}」的唯一對象，請先刪除該交辦或加入其他客戶`);continue;}
   // Same revision rule as writeOffice244.
   puts.push({store:'officeRequests',value:{...copy(row),members:copy(keep),revision:(Number(row.revision)||0)+1,updatedAt:at}});office++;
  }
  for(const [store,list] of [['templates',templates],['notificationTypes',notificationTypes]])for(const row of list||[]){
   if(!Array.isArray(row?.recipientIds))continue;
   const ids=row.recipientIds.filter(id=>!gone(id));
   if(ids.length===row.recipientIds.length)continue;
   puts.push({store,value:{...copy(row),recipientIds:ids,updatedAt:at}});recipients++;
  }
  return {blocked,puts,office,recipients};
 }
 /* Import report: references to customers the data set (plus the current library on merge) does not hold. */
 function danglingRefs(data,known){
  const has=id=>known.has(id),out={office:[],recipients:[],workTasks:[]};
  for(const row of data?.officeRequests||[]){
   const ids=(row?.members||[]).map(m=>m?.clientId).filter(id=>id&&!has(id));
   if(ids.length)out.office.push({id:row.id,title:row.title||'',clientIds:ids});
  }
  for(const [store,list] of [['templates',data?.templates],['notificationTypes',data?.notificationTypes]])for(const row of list||[]){
   const ids=Array.isArray(row?.recipientIds)?row.recipientIds.filter(id=>id&&!has(id)):[];
   if(ids.length)out.recipients.push({store,id:row.id,name:row.name||'',clientIds:ids});
  }
  for(const row of data?.workTasks||[])if(row?.clientId&&!has(row.clientId))out.workTasks.push({id:row.id,name:row.name||'',clientId:row.clientId});
  return out;
 }
 function danglingText(report){
  const parts=[];
  if(report.office.length)parts.push(`事務所交辦 ${report.office.length} 筆的名單`);
  if(report.recipients.length)parts.push(`通知類型或模板 ${report.recipients.length} 個的指定對象`);
  if(report.workTasks.length)parts.push(`其他待辦 ${report.workTasks.length} 筆`);
  return parts.length?`提醒：${parts.join('、')}指向資料中沒有的客戶（可能是已刪除的客戶）。仍可匯入，這些項目會顯示為已移除客戶，請匯入後核對。`:'';
 }

 /* 7. workTasks backup shape. Missing fields stay allowed so older backups still import. */
 const TASK_TEXT=[['periodId','期別'],['clientId','客戶'],['name','名稱'],['note','備註'],['clientName','客戶名稱'],['clientCode','客戶代號'],['completedAt','完成時間'],['createdAt','建立時間'],['updatedAt','更新時間']];
 const PLAN_TEXT=['date','time','reminderDate','reminderTime','reminderCompletedAt'];
 function validateWorkTasks(rows){
  if(rows==null)return;
  if(!Array.isArray(rows))throw Error('備份資料集 workTasks 格式錯誤');
  for(const row of rows){
   const label='備份的其他待辦 '+String(row?.id||'').slice(0,60);
   for(const [key,name] of TASK_TEXT)if(row[key]!=null&&typeof row[key]!=='string')throw Error(`${label} 的${name}格式錯誤`);
   if(row.status!=null&&!['','pending','done'].includes(row.status))throw Error(`${label} 的狀態格式錯誤`);
   if(row.taskPlan!==undefined){
    const plan=row.taskPlan;
    if(!plan||typeof plan!=='object'||Array.isArray(plan))throw Error(`${label} 的日曆安排格式錯誤`);
    for(const key of PLAN_TEXT)if(plan[key]!=null&&typeof plan[key]!=='string')throw Error(`${label} 的日曆安排格式錯誤`);
    if(plan.reminderEnabled!=null&&typeof plan.reminderEnabled!=='boolean')throw Error(`${label} 的提醒設定格式錯誤`);
   }
  }
 }

 return {groupExpiry,ACK_KINDS,ackKey,planReminderAcks,planNoteDelete,planTaskDelete,defaultReceiptTarget,receiptMoves,applyReceiptMove,
  lawYears,planClientDelete,danglingRefs,danglingText,validateWorkTasks};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVATBatchMisc247};
