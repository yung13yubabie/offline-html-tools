/* VAT 2.48 inner-level batches: pure planning, no DOM, storage or clock access.
   1. 租金收付勾選（依月份）: one month across every rent contract, written with the same
      contract engine call as 儲存合約 (contracts.save + validateLinks), one record per contract.
      - 個人房東: one independent payment linked to that month, exactly as 「批量登錄已給付月份」
        (leasePlanApply242) builds it: taxActual/nhiActual null, no documents, coverageMonths [month].
      - 公司出租方／一般租約: 租金已付至 (rentPaidThrough) advanced to that month.
      - 自有據點: 實付 of that month's 租金核對 row set (only when the row is blank and not yet
        covered by a linked payment, the same rule ownedPaid245 uses to display it).
   2. 交辦步驟勾選: tick or untick one step text for several members of one office request. */
function createInnerBatch248(){
 const node=typeof module!=='undefined'&&module.exports;
 const contracts=(node?require('./contracts-core.js').createContractsEngine220:createContractsEngine220)();
 const leases=(node?require('./lease-core.js').createLeaseEngine224:createLeaseEngine224)();
 const withholding=(node?require('./lease-withholding-core.js').createLeaseWithholding238:createLeaseWithholding238)();
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const named=(label,error)=>{const out=Error((label?label+'：':'')+(error?.message||error||'資料有誤'));if(error?.field)out.field=error.field;return out;};
 const monthOK=m=>typeof m==='string'&&/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(m);
 const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
 const label=i=>String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
 const shift=(m,n)=>label(index(m)+n);
 const span=(from,to)=>index(to)-index(from)+1;
 const KINDS=['individual','paid','owned'];

 // Which tick a contract takes, or '' when it is not a rent contract.
 function kindOf(record){
  if(contracts.owned(record))return record.ownedRent244?.enabled?'owned':'';
  if(record.rental?.kind==='individual')return 'individual';
  return record.categoryId==='lease'||!!record.lease||!!record.rentPaidThrough?'paid':'';
 }
 const covers=(record,month)=>!!record.startDate&&!!record.endDate&&record.startDate.slice(0,7)<=month&&month<=record.endDate.slice(0,7);
 // Planned monthly rent from the same lease engine the review tab uses (cents, null if unset).
 function plannedRent(record,month,rates=[]){
  if(!record.lease?.steps?.length)return null;
  let periods;try{periods=leases.calculate(record,rates);}catch{return null;}
  const row=periods.flatMap(p=>p.rentRows).find(r=>r.begin.slice(0,7)===month);
  return row?row.base:null;
 }
 // Defaults for 所得人身分／健保條件: the contract's most recent payment, else the batch editor's default.
 function payee(record){
  const last=(record.leasePayments||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).at(-1);
  if(!last)return {residency:'resident',nhiRule:'standard',nhiMin:null,source:'default'};
  return {residency:last.residency,nhiRule:last.nhiRule,nhiMin:last.nhiRule==='special'?last.nhiMin:null,source:'last'};
 }
 function refsReason(record,{clients=[],categories=[]}){
  if(!clients.some(c=>c.id===record.clientId))return '客戶已移除，請先在管理合約重新選擇';
  if(![...contracts.builtins,...categories].some(t=>t.id===record.categoryId))return '類別待核對，請先在管理合約選擇';
  return '';
 }
 // Owned 實付 shown in the row: a typed amount, else linked single-month payments up to today (ownedPaid245).
 function ownedLinked(record,month,today){
  const linked=(record.leasePayments||[]).filter(p=>p.date<=today&&p.coverageMonths?.length===1&&p.coverageMonths[0]===month);
  return linked.length?linked.reduce((n,p)=>n+p.amount,0):null;
 }
 /* One contract, one month: {kind, state:'open'|'done'|'skip', reason, ...details}; null when the
    contract has nothing for this month (not a rent contract, or the term does not reach it). */
 function inspect(record,month,{rates=[],today,clients=[],categories=[]}={}){
  if(!monthOK(month))throw Error('請選擇有效月份');
  const kind=kindOf(record);
  if(!kind)return null;
  if(kind==='owned'){
   const row=record.ownedRent244.rows.find(r=>r.month===month);
   if(!row)return null;
   const base={kind,record,due:row.due};
   if(row.paid!==null)return {...base,state:'done',reason:'已填實付 '+leasesFormat(row.paid)+' 元',paid:row.paid};
   const linked=ownedLinked(record,month,today);
   if(linked!==null)return {...base,state:'done',reason:'已由連結的給付核對（'+leasesFormat(linked)+' 元）',paid:linked};
   if(row.due===null)return {...base,state:'skip',reason:'此月未填應付，請在合約內填寫'};
   const refs=refsReason(record,{clients,categories});
   if(refs)return {...base,state:'skip',reason:refs};
   return {...base,state:'open'};
  }
  if(!covers(record,month))return null;
  const base={kind,record};
  if(record.closed)return {...base,state:'skip',reason:'合約已結案'};
  const refs=refsReason(record,{clients,categories});
  if(kind==='paid'){
   const through=record.rentPaidThrough||'';
   if(through&&through>=month)return {...base,state:'done',reason:'已付至 '+through,through};
   const from=through?shift(through,1):record.startDate.slice(0,7);
   if(refs)return {...base,state:'skip',reason:refs,through};
   return {...base,state:'open',through,from,months:span(from,month)};
  }
  const rent=plannedRent(record,month,rates);
  const payments=record.leasePayments||[];
  const linked=payments.filter(p=>p.coverageMonths?.includes(month));
  if(linked.length)return {...base,state:'done',reason:'已登錄給付 '+linked.map(p=>p.date).sort().join('、'),rent};
  if((record.rentInstallments||1)>1)return {...base,state:'skip',reason:'每月分多次給付，請在合約內逐次登錄',rent};
  if(rent===null||rent===0)return {...base,state:'skip',reason:'此月沒有契約月租，請在合約內設定',rent};
  if(payments.some(p=>!p.coverageMonths?.length&&p.date.startsWith(month+'-')))return {...base,state:'skip',reason:'此月有未指定租金月份的給付，請在合約內連結，避免重複登錄',rent};
  if(refs)return {...base,state:'skip',reason:refs,rent};
  return {...base,state:'open',rent,...payee(record)};
 }
 const leasesFormat=value=>leases.format(value);
 function overview(records,month,options={}){
  const out={individual:[],paid:[],owned:[],skipped:[],done:[]};
  for(const record of records){
   const item=inspect(record,month,options);
   if(!item)continue;
   if(item.state==='open')out[item.kind].push(item);
   else (item.state==='done'?out.done:out.skipped).push(item);
  }
  return out;
 }
 function checkedRows(rows,baselines,ids){
  const byId=new Map(rows.map(r=>[r.id,r])),base=new Map((baselines||[]).map(r=>[r.id,r]));
  return [...new Set(ids)].map(id=>{
   const current=byId.get(id),baseline=base.get(id);
   if(!current)throw Error((baseline?.title||'合約')+'：合約已被刪除，請重新整理');
   try{contracts.assertBaseline(current,baseline);}catch(error){throw named(current.title,error);}
   return current;
  });
 }
 // The payment leasePlanApply242 builds for one month, with the same duplicate guards.
 function payment(current,month,item,date){
  const nhiRule=item.nhiRule||'standard';
  const entry={id:item.paymentId,date,amount:item.amount,residency:item.residency||'resident',nhiRule,...(nhiRule==='special'?{nhiMin:item.nhiMin}:{}),
   taxActual:null,nhiActual:null,note:'',coverageMonths:[month]};
  const rows=current.leasePayments||[];
  if(rows.some(old=>old.id===entry.id))throw Error('給付編號重複，請重試');
  if(rows.some(old=>old.date===entry.date&&old.amount===entry.amount))throw Error('已有相同日期金額的給付，請先核對既有紀錄');
  return withholding.normalize([...rows,entry]);
 }
 /* items: [{contractId, kind, amount (cents; individual payment / owned 實付), residency, nhiRule, nhiMin, paymentId}]
    date: shared 實際給付日 for 個人房東 rows. Every row is re-inspected on the stored contract. */
 function plan({rows,clients,categories,baselines,month,date='',items,at,rates=[],today}){
  if(!monthOK(month))throw Error('請選擇有效月份');
  if(!Array.isArray(items)||!items.length)throw Error('請至少勾選一筆');
  const byId=new Map();
  for(const item of items){
   if(!KINDS.includes(item?.kind))throw Error('未知的勾選類別');
   if(byId.has(item.contractId))throw Error('同一合約只能勾選一次');
   byId.set(item.contractId,item);
  }
  if([...byId.values()].some(i=>i.kind==='individual')&&(!date||date<withholding.minDate))throw Error('請填寫 '+withholding.minDate.slice(0,4)+' 年起的實際給付日');
  const options={rates,today,clients,categories};
  const records=checkedRows(rows,baselines,[...byId.keys()]).map(current=>{
   const item=byId.get(current.id),seen=inspect(current,month,options);
   if(!seen||seen.kind!==item.kind)throw named(current.title,'此合約的租金類別已變更，請重新開啟');
   if(seen.state!=='open')throw named(current.title,seen.reason);
   let changes;
   try{
    if(item.kind==='paid')changes={rentPaidThrough:month};
    else if(item.kind==='individual'){
     if(!Number.isSafeInteger(item.amount)||item.amount<=0)throw Error('請填寫大於 0 的給付總額');
     changes={leasePayments:payment(current,month,item,date)};
    }else{
     if(!Number.isSafeInteger(item.amount)||item.amount<0)throw Error('請填寫有效的實付金額');
     changes={ownedRent244:{...copy(current.ownedRent244),rows:current.ownedRent244.rows.map(r=>r.month===month?{...r,paid:item.amount}:r)}};
    }
    return contracts.save({draft:{...copy(current),...changes},current,baseline:current,clients,categories,at,previousContractId:current.previousContractId});
   }catch(error){throw named(current.title,error);}
  });
  const edited=new Set(records.map(r=>r.id));
  contracts.validateLinks([...rows.filter(r=>!edited.has(r.id)),...records],{changedIds:edited});
  return records;
 }

 /* Office request: tick (done=true) or untick one step text for several members, one revision.
    Members without that step are listed, never given a new one (that is 批次更新進度). */
 function officeSteps(row,clientIds,text,done=true){
  const ids=new Set(clientIds||[]),wanted=String(text||'').trim();
  if(!wanted)throw Error('請選擇要勾選的步驟');
  if(!ids.size)throw Error('請至少選擇一位客戶');
  const known=new Set((row?.members||[]).map(m=>m.clientId));
  for(const id of ids)if(!known.has(id))throw Error('交辦名單已變更，請重新開啟');
  let changed=0,already=0;const missing=[];
  const members=row.members.map(m=>{
   if(!ids.has(m.clientId))return m;
   if(!m.steps.some(s=>s.text===wanted)){missing.push(m.clientId);return m;}
   if(m.steps.every(s=>s.text!==wanted||s.done===done)){already++;return m;}
   changed++;
   return {...m,steps:m.steps.map(s=>s.text===wanted?{...s,done}:s)};
  });
  return {members,changed,already,missing};
 }
 // Distinct step texts of a request with how many members have them and how many are done.
 function officeStepTexts(row){
  const map=new Map();
  for(const m of row?.members||[])for(const s of new Map(m.steps.map(s=>[s.text,s])).values()){
   const entry=map.get(s.text)||{text:s.text,members:0,done:0};
   entry.members++;if(m.steps.filter(x=>x.text===s.text).every(x=>x.done))entry.done++;
   map.set(s.text,entry);
  }
  return [...map.values()].sort((a,b)=>b.members-a.members||a.text.localeCompare(b.text,'zh-Hant'));
 }
 // 每月第 N 日 for the plan batch editor (clamped to the month's last day).
 function dayOfMonth(month,day){
  if(!monthOK(month)||!Number.isSafeInteger(day)||day<1||day>31)return '';
  const [y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();
  return month+'-'+String(Math.min(day,last)).padStart(2,'0');
 }
 return {kindOf,inspect,overview,plan,payee,plannedRent,officeSteps,officeStepTexts,dayOfMonth,shift,span};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createInnerBatch248};
