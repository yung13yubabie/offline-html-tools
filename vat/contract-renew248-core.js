/* VAT 2.48: renew several contracts at once. Pure planning that mirrors the single 續約 path:
   openContract220(null,source) builds the draft, commit('save') builds the opening lease, and
   writeContract220({renewalFrom}) checks the baseline and saves with previousContractId = source.id.
   Reminders, to-dos and calendar items are derived from the saved contracts (contractReminderEvents220,
   contractCalendarItems220), so linking the new term is the only side effect to reproduce. */
function createContractRenew248(){
 const node=typeof module!=='undefined'&&module.exports;
 const contracts=(node?require('./contracts-core.js').createContractsEngine220:createContractsEngine220)();
 const leases=(node?require('./lease-core.js').createLeaseEngine224:createLeaseEngine224)();
 const fail=message=>{throw Error(message);};
 const named=(title,error)=>Object.assign(Error((title||'合約')+'：'+(error?.message||error)),{field:error?.field});
 // Same checks as the 續約 button (contractsRow) and openContract220's renewal guards, read from given rows.
 function refsReady(row,{rows,clients,categories}){
  if(!clients.some(c=>c.id===row.clientId)||![...contracts.builtins,...categories].some(t=>t.id===row.categoryId))return false;
  if(!row.previousContractId)return true;
  const previous=rows.find(r=>r.id===row.previousContractId);
  return previous?.clientId===row.clientId&&row.startDate>previous.endDate;
 }
 function skipReason(row,data){
  if(contracts.owned(row))return '自有據點不需續約';
  if(!contracts.shiftDay(row.endDate,1))return '到期日無效，請在管理合約核對';
  if(contracts.successors(data.rows).has(row.id))return '已續約，請到下一期處理';
  if(!data.clients.some(c=>c.id===row.clientId))return '客戶已移除，請先在管理合約重新選擇';
  if(![...contracts.builtins,...data.categories].some(t=>t.id===row.categoryId))return '類別待核對，請先在管理合約選擇';
  if(!refsReady(row,data))return '上期連結待核對，請先在管理合約處理';
  // Inputs the single dialog would ask for but a shared default cannot infer.
  if((row.lease?.steps?.length||0)>1)return '上期有調租，續約月租請逐筆確認';
  if(row.lease?.rentInvoices?.length)return '上期為多月一次開立發票，請逐筆設定發票區間';
  if((row.rentInstallments||1)>1)return '每月分多次給付，請逐筆確認給付次數';
  return '';
 }
 const dayIndex=date=>Date.parse(date+'T00:00:00.000Z')/864e5;
 function monthsEnd(start,count){
  const [y,m,d]=start.split('-').map(Number),index=(y*12+m-1)+count,year=Math.floor(index/12),month=index%12+1;
  if(year>9999)return '';
  const last=new Date(Date.UTC(year,month,0)).getUTCDate();
  const target=String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(Math.min(d,last)).padStart(2,'0');
  return contracts.shiftDay(target,-1);
 }
 // Length of the previous term: whole years (same rule as the dialog's 1/2/3 年), whole months, else days.
 function termLength(row){
  if(!row.startDate||!row.endDate||row.startDate>row.endDate)return null;
  for(const years of [1,2,3])if(contracts.termEnd(row.startDate,years)===row.endDate)return {years};
  for(let months=1;months<=120;months++)if(monthsEnd(row.startDate,months)===row.endDate)return {months};
  return {days:dayIndex(row.endDate)-dayIndex(row.startDate)};
 }
 const lengthLabel=length=>!length?'上期未填開始日':length.years?length.years+' 年':length.months?length.months+' 個月':(length.days+1)+' 天';
 // mode: 'same' (previous length; 1 年 when unknown, as the dialog defaults) or '1' | '2' | '3' years.
 function defaultEnd(row,mode='same'){
  const start=contracts.shiftDay(row.endDate,1);
  if(!start)return '';
  if(mode!=='same')return contracts.termEnd(start,Number(mode));
  const length=termLength(row);
  if(length?.years)return contracts.termEnd(start,length.years);
  if(length?.months)return monthsEnd(start,length.months);
  if(length?.days!==undefined)return contracts.shiftDay(start,length.days);
  return contracts.termEnd(start,1);
 }
 // Monthly rent prefilled by the dialog: the last rent step carried by renewalLease (cents or null).
 function defaultRent(row){
  const start=contracts.shiftDay(row.endDate,1);
  return start?contracts.renewalLease(row,start)?.steps[0]?.cents??null:null;
 }
 /* The new-term draft exactly as openContract220 + commit('save') produce it for a renewal
    when the user only changes the end date and the monthly rent text. */
 function buildDraft(source,{id,endDate,rentText}){
  const startDate=contracts.shiftDay(source.endDate,1);
  if(!startDate)fail('上期到期日無效');
  const renewalCosts=contracts.renewalLease(source,startDate);
  const rental=source.rental||{};
  const kind=rental.kind||'company';
  const fields={id,title:source.title,clientId:source.clientId,categoryId:source.categoryId,startDate,endDate,
   leadMonths:source.leadMonths,reminderEnabled:kind!=='owned'&&source.reminderEnabled,task:source.task,closed:false,note:'',
   rentInstallments:1,rentPaidThrough:'',
   rental:{kind,name:rental.name||'',address:rental.address||'',contact:rental.contact||''}};
  const rent=typeof rentText==='string'?rentText:leases.format(renewalCosts?.steps[0]?.cents);
  const costs=leases.updateDeposit(
   leases.updateOpeningRent(renewalCosts?{...renewalCosts,steps:[]}:undefined,startDate,rent,renewalCosts?.rentBasis||'net'),
   startDate,leases.format(renewalCosts?.deposit));
  if(costs)fields.lease=costs;
  return fields;
 }
 /* One transaction's worth of renewals. items: [{sourceId,id,endDate,rentText}]; baselines: the rows the
    user saw. Returns the new records; throws (naming the contract) on the first refusal, so nothing is written. */
 function plan({rows,clients,categories,baselines,items,at}){
  if(!Array.isArray(items)||!items.length)fail('請至少勾選一筆合約');
  const data={rows,clients,categories},base=new Map((baselines||[]).map(r=>[r.id,r]));
  const ids=new Set(rows.map(r=>r.id)),sources=new Set();
  const records=items.map(item=>{
   const baseline=base.get(item.sourceId),source=rows.find(r=>r.id===item.sourceId);
   const title=source?.title||baseline?.title;
   try{
    if(sources.has(item.sourceId))fail('同一合約不可重複續約');
    sources.add(item.sourceId);
    contracts.assertBaseline(source,baseline);
    if(contracts.successors(rows).has(source.id))fail('此合約已續約，請開啟下一期合約');
    const reason=skipReason(source,data);
    if(reason)fail(reason);
    if(!item.endDate)fail('請填寫新約到期日');
    if(ids.has(item.id))fail('合約編號已存在，請重試');
    ids.add(item.id);
    const draft=buildDraft(source,item);
    return contracts.save({draft,current:null,baseline:null,clients,categories,at,previousContractId:source.id});
   }catch(error){throw named(title,error);}
  });
  const edited=new Set(records.map(r=>r.id));
  contracts.validateLinks([...rows,...records],{changedIds:edited});
  return records;
 }
 return {skipReason,termLength,lengthLabel,defaultEnd,defaultRent,buildDraft,plan};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createContractRenew248};
