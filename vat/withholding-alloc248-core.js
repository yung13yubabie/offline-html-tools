/* VAT 2.48: one withholding slip (扣繳繳款書) or one 二代健保 slip allocated to several payments of ONE contract.
   Pure logic. Amounts are integer cents. Each payment gets the same document fields the single
   "單據" editor (applyDoc in lease-withholding-ui.js) writes: {status,amount,date,reference}. */
function createWithholdingAlloc248(){
 const withholding=(typeof module!=='undefined'&&module.exports
  ?require('./lease-withholding-core.js').createLeaseWithholding238:createLeaseWithholding238)();
 const parts={tax:{key:'taxDocument',label:'租賃所得扣繳'},nhi:{key:'nhiDocument',label:'二代健保補充保費'}};
 const maxAmount=999_999_999_999;
 const money=value=>Number.isSafeInteger(value)&&value>=0&&value<=maxAmount;
 const fail=message=>{throw Error(message);};
 const part=name=>parts[name]||fail('請選擇單據種類');
 // Expected amount for this document type, exactly as the review table shows it (calculate()[part]).
 const expected=(row,name)=>{part(name);return withholding.calculate(row)[name];};
 const hasDocument=(row,name)=>!!row[part(name).key];
 // Default allocation: each payment's expected amount for this document type.
 function defaults(rows,ids,name){
  const byId=new Map(rows.map(row=>[row.id,row]));
  return ids.map(id=>{const row=byId.get(id)||fail('給付已不存在，請重新選擇');return {id,amount:expected(row,name)};});
 }
 const sum=list=>list.reduce((n,item)=>n+item.amount,0);
 // Difference shown under the table: slip total minus allocated sum (0 = ready to save).
 function difference(total,allocations){
  if(!money(total))return null;
  if(allocations.some(item=>!money(item.amount)))return null;
  return total-sum(allocations);
 }
 // Put the whole difference on one row (the last by default), refusing to go below zero.
 function settleDifference(total,allocations,index=allocations.length-1){
  const diff=difference(total,allocations);
  if(diff===null)fail('請先核對單據總額與各筆分配金額');
  if(!allocations[index])fail('沒有可調整的分配列');
  const next=allocations.map(item=>({...item}));
  const amount=next[index].amount+diff;
  if(amount<0)fail('差額大於該筆分配金額，請逐筆調整');
  next[index].amount=amount;
  return next;
 }
 // Validate everything and return the next payment rows (normalized), or throw with a readable reason.
 function plan({rows,part:name,total,date='',reference='',allocations,replace=false,status='checked'}){
  const {key,label}=part(name);
  if(!['pending','checked'].includes(status))fail('單據狀態無效');
  if(!money(total)||total===0)fail('請輸入大於 0 的單據總額');
  if(typeof date!=='string'||typeof reference!=='string')fail('單據日期或編號格式錯誤');
  if(!Array.isArray(allocations)||allocations.length<1)fail('請至少選擇一筆給付');
  if(allocations.length<2)fail('一張單據分配至少需要兩筆給付；單筆請使用該列的「單據」');
  const byId=new Map(rows.map(row=>[row.id,row])),seen=new Set();
  allocations.forEach((item,index)=>{
   const row=byId.get(item?.id);
   if(!row)fail('第 '+(index+1)+' 筆給付已不存在，請重新選擇');
   if(seen.has(item.id))fail('同一筆給付不可重複分配');
   seen.add(item.id);
   if(!money(item.amount))fail(row.date+' 的分配金額無效');
   if(item.amount===0)fail(row.date+' 的分配金額為 0，請取消勾選該筆');
   if(hasDocument(row,name)&&!replace)fail(row.date+' 已有'+label+'單據紀錄；如要以這張單據取代，請勾選「取代既有單據」');
  });
  const allocated=sum(allocations);
  if(allocated!==total)fail('分配合計與單據總額不符，差 '+((total-allocated)/100).toLocaleString('zh-TW',{minimumFractionDigits:0,maximumFractionDigits:2})+' 元');
  const amounts=new Map(allocations.map(item=>[item.id,item.amount]));
  // Same object shape as applyDoc: {status,amount,date,reference}; normalize() validates date and reference length.
  const next=withholding.normalize(rows.map(row=>amounts.has(row.id)?{...row,[key]:{status,amount:amounts.get(row.id),date,reference}}:row));
  return {rows:next,count:allocations.length,replaced:allocations.filter(item=>hasDocument(byId.get(item.id),name)).length};
 }
 return {parts,expected,hasDocument,defaults,difference,settleDifference,plan};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createWithholdingAlloc248};
