/* VAT 2.46 batch operations: pure planning only. No DOM, storage or clock access. */
function createVATBatchOps246(){
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const size=x=>Array.isArray(x)?x.length:0;
 // Stores that older full backups may not carry; overwrite clears them before writing.
 const RESTORE_STORES=[['workTasks','自訂待辦'],['cases','案件'],['contracts','合約'],['officeRequests','事務所交辦'],['leaseRates','年度利率']];
 function restoreCounts(current,backup){
  return RESTORE_STORES.map(([store,label])=>({store,label,current:size(current?.[store]),backup:size(backup?.[store])}));
 }
 function restoreCountsText(current,backup){
  return '目前 → 備份：'+restoreCounts(current,backup).map(r=>`${r.label} ${r.current} → ${r.backup} 筆`).join('、')+'。';
 }
 function restoreClearWarning(current,backup){
  const emptied=restoreCounts(current,backup).filter(r=>r.current>0&&r.backup===0);
  return `舊版完整備份若沒有${RESTORE_STORES.map(r=>r[1]).join('、')}，還原後該區會清空。`+
   (emptied.length?`本次將清空：${emptied.map(r=>`${r.label} ${r.current} 筆`).join('、')}。`:'');
 }

 /* Partial export: an office request carries only the members of the exported clients.
    The marker tells the merge path to update those members and keep everyone else. */
 const OFFICE_PARTIAL='partial';
 function partialOffice(requests,clientIds){
  const ids=new Set(clientIds);
  return (requests||[]).flatMap(r=>{
   const members=(r.members||[]).filter(m=>ids.has(m.clientId));
   return members.length?[{...copy(r),members:copy(members),memberScope246:OFFICE_PARTIAL}]:[];
  });
 }
 function partialExtras(scope,data,source){
  if(scope!=='clients'&&scope!=='client')return data;
  const ids=(data.clients||[]).map(c=>c.id),set=new Set(ids);
  data.officeRequests=partialOffice(source.officeRequests,ids);
  // 'client' already exports that customer's tasks for the chosen period; 'clients' had none.
  if(scope==='clients')data.workTasks=copy((source.workTasks||[]).filter(t=>t&&t.clientId&&set.has(t.clientId)));
  return data;
 }
 function hasPartialOffice(data){return Array.isArray(data?.officeRequests)&&data.officeRequests.some(r=>r?.memberScope246===OFFICE_PARTIAL)}
 function mergeOfficePartial(incoming,existing,at){
  const map=new Map((existing||[]).map(r=>[r.id,r]));
  return (incoming||[]).map(r=>{
   if(r?.memberScope246!==OFFICE_PARTIAL)return r;
   const {memberScope246,...rest}=copy(r),old=map.get(rest.id);
   if(!old)return rest;
   const byClient=new Map(rest.members.map(m=>[m.clientId,m])),seen=new Set();
   const members=(old.members||[]).map(m=>{seen.add(m.clientId);return byClient.has(m.clientId)?byClient.get(m.clientId):copy(m)});
   for(const m of rest.members)if(!seen.has(m.clientId))members.push(m);
   if(JSON.stringify(members)===JSON.stringify(old.members||[]))return copy(old);
   return {...copy(old),members,revision:(Number(old.revision)||0)+1,updatedAt:at};
  });
 }

 /* Batch TXT export: same targets as the exporter, same record shape as copyNotice. */
 function exportTargets(templates,pcs,allowed){
  return (templates||[]).flatMap(t=>t?pcs.filter(pc=>allowed(t,pc)).map(pc=>({template:t,pc})):[]);
 }
 function exportFileCount(templates,pcs,allowed){
  return (templates||[]).filter(t=>t&&pcs.some(pc=>allowed(t,pc))).length;
 }
 function noticeRecords(items,at,makeId){
  return items.map(({pc,template,content})=>({id:makeId(),periodId:pc.periodId,periodClientId:pc.contactOnly244?'':pc.id,clientId:pc.clientId,type:template.typeId,typeId:template.typeId,templateId:template.id,content,sentAt:at,merged:false,createdAt:at,updatedAt:at}));
 }

 /* Pre-shipping: identical checks to markPreShipped, applied in order with a running balance. */
 function planPreShip(rows,stickers,useFor){
  const balance=new Map(stickers),ok=[],skipped=[];
  for(const r of rows){
   if(r.sent)continue;
   const base={pcId:r.pcId,clientId:r.clientId,name:r.name||''};
   if(!r.type){skipped.push({...base,reason:'請先選擇寄送種類'});continue}
   if(!balance.has(r.clientId)){skipped.push({...base,reason:'找不到這位客戶的貼紙資料'});continue}
   const need=Number(useFor(r.type)||0),available=balance.get(r.clientId);
   if(available<need){skipped.push({...base,reason:`貼紙不足，需要 ${need} 張，目前 ${available} 張`});continue}
   balance.set(r.clientId,available-need);
   ok.push({...base,type:r.type,need,available,after:available-need});
  }
  return {ok,skipped};
 }

 /* Office request: one status and/or one new step for several members, one revision. */
 function batchOfficeMembers(row,clientIds,{status='',stepText=''}={},statuses={}){
  const ids=new Set(clientIds||[]),text=String(stepText||'').trim();
  if(!ids.size)throw Error('請至少選擇一位客戶');
  if(!status&&!text)throw Error('請選擇要套用的狀態或輸入要新增的步驟');
  if(status&&!Object.hasOwn(statuses,status))throw Error('請選擇有效狀態');
  if(text.length>500)throw Error('步驟內容最多 500 字');
  const known=new Set((row?.members||[]).map(m=>m.clientId));
  for(const id of ids)if(!known.has(id))throw Error('交辦名單已變更，請重新開啟');
  let changed=0,duplicates=0;
  const members=row.members.map(m=>{
   if(!ids.has(m.clientId))return m;
   let next=m;
   if(status&&m.status!==status)next={...next,status};
   if(text){if(m.steps.some(s=>s.text===text))duplicates++;else next={...next,steps:[...m.steps,{done:false,text}]};}
   if(next!==m)changed++;
   return next;
  });
  return {members,changed,duplicates};
 }

 /* Accounting step 5: only customers the single button would accept. */
 function accountingEligible(pc,pendingCount,locked){
  if(locked(pc))return '本期已結束';
  if(pendingCount(pc)>0)return '仍有欠缺文件待補';
  if(pc.accountingCompletedAt)return '已完成';
  return '';
 }
 function planAccountingComplete(pcs,ids,pendingCount,locked){
  const by=new Map(pcs.map(pc=>[pc.id,pc])),ok=[],rejected=[];
  for(const id of new Set(ids)){
   const pc=by.get(id);
   if(!pc){rejected.push({id,reason:'客戶資料已變更'});continue}
   const reason=accountingEligible(pc,pendingCount,locked);
   if(reason)rejected.push({id,name:pc.snapshot?.name||'',reason});else ok.push(pc);
  }
  return {ok,rejected};
 }

 /* Print: keep the period's customer order and carry selections across periods by customer. */
 function multiClientOrder(pcs,ids){const set=new Set(ids);return pcs.filter(pc=>set.has(pc.id))}
 function carrySelection(clientIds,pcs){const set=new Set(clientIds);return pcs.filter(pc=>set.has(pc.clientId)).map(pc=>pc.id)}

 return {RESTORE_STORES,restoreCounts,restoreCountsText,restoreClearWarning,partialOffice,partialExtras,hasPartialOffice,mergeOfficePartial,exportTargets,exportFileCount,noticeRecords,planPreShip,batchOfficeMembers,accountingEligible,planAccountingComplete,multiClientOrder,carrySelection};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVATBatchOps246};
