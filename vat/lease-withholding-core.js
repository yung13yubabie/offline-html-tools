/* Each record is one actual payment to one payee. Amounts use integer cents. */
function createLeaseWithholding238(){
 const dates=(typeof module!=='undefined'&&module.exports
  ?require('./cases-core.js').createCasesEngine219:createCasesEngine219)();
 const minDate='2021-01-01',standardMin=2_000_000,nhiCap=1_000_000_000,maxAmount=999_999_999_999;
 const residencies=['resident','nonresident'],nhiRules=['standard','exempt','special'];
 const money=value=>Number.isSafeInteger(value)&&value>=0&&value<=maxAmount;
 const specialMin=value=>money(value)&&value>=standardMin&&value<=nhiCap;
 const fail=message=>{throw Error(message);};
 // Documents are independently verified, never inferred from withholding amounts.
 function document(raw,error){
  if(raw===undefined||raw===null)return undefined;
  if(typeof raw!=='object'||Array.isArray(raw)||!['pending','missing','checked'].includes(raw.status)||
   !(raw.amount===null||money(raw.amount))||typeof raw.date!=='string'||(raw.date&&!dates.date(raw.date))||
   typeof raw.reference!=='string'||raw.reference.length>120)error('的繳款單據格式無效');
  if(raw.status==='checked'&&raw.amount===null)error('已核對單據須有核實金額');
  if(raw.status==='pending'&&raw.amount===null&&!raw.date&&!raw.reference.trim())return undefined;
  return {status:raw.status,amount:raw.amount,date:raw.date,reference:raw.reference.trim()};
 }
 function normalize(rows=[]){
  if(!Array.isArray(rows)||rows.length>2400)fail('租金給付紀錄格式錯誤或超過 2,400 筆');
  const ids=new Set();
  return rows.map((row,index)=>{
   const error=message=>fail('第 '+(index+1)+' 筆租金給付'+message);
   if(!row||typeof row.id!=='string'||!/^[-\w]{1,100}$/.test(row.id)||ids.has(row.id))error('編號無效或重複');
   ids.add(row.id);
   if(!dates.date(row.date)||row.date<minDate)error('日期須為 2021 年起的有效日期');
   if(!money(row.amount)||row.amount===0)error('應填寫大於 0 的給付總額');
   if(!residencies.includes(row.residency)||!nhiRules.includes(row.nhiRule))error('的扣繳身分或健保條件無效');
   if(row.nhiRule==='special'&&!specialMin(row.nhiMin))error('須填寫 20,000 元至 1,000 萬元的健保門檻');
   if(![row.taxActual,row.nhiActual].every(value=>value===null||money(value)))error('的實扣金額無效');
   if(typeof row.note!=='string'||row.note.length>240)error('的給付備註最多 240 字');
   const {id,date,amount,residency,nhiRule,taxActual,nhiActual,note}=row;
   const coverage=row.coverageMonths??[];
   if(!Array.isArray(coverage)||coverage.length>1200||coverage.some(m=>typeof m!=='string'||!/^\d{4}-\d{2}$/.test(m)||!dates.date(m+'-01'))||new Set(coverage).size!==coverage.length)error('的租金歸屬月份格式無效或重複');
   const coverageMonths=coverage.slice().sort();
   const taxDocument=document(row.taxDocument,error),nhiDocument=document(row.nhiDocument,error);
   return {id,date,amount,residency,nhiRule,...(nhiRule==='special'?{nhiMin:row.nhiMin}:{}),taxActual,nhiActual,note:note.trim(),...(taxDocument?{taxDocument}:{}),...(nhiDocument?{nhiDocument}:{}),...(coverageMonths.length?{coverageMonths}:{})};
  });
 }
 function calculate({amount,residency,nhiRule,nhiMin}){
  const taxRate=residency==='nonresident'?20n:10n;
  const base=BigInt(amount)*taxRate;
  // Test the statutory exemption on the calculated amount before dropping fractions of a dollar.
  const tax=residency==='resident'&&base<=20_000_000n?0:Number(base/10_000n)*100;
  const threshold=nhiRule==='special'?nhiMin:standardMin;
  const nhi=nhiRule==='exempt'||amount<threshold?0:
   Number((BigInt(Math.min(amount,nhiCap))*211n+500_000n)/1_000_000n)*100;
  return {tax,nhi};
 }
 // Estimate only. No dated payments or document records are created here.
 function splitEstimate(amount,count=1){
  if(!money(amount)||!Number.isSafeInteger(count)||count<1)fail('請輸入正整數給付次數');
  // Keep whole-dollar amounts in dollars. Distribute remainders without losing cents.
  const unit=amount%100===0&&amount/100>=count?100:1;
  const units=amount/unit,low=Math.floor(units/count)*unit,remainder=units%count;
  const high=low+(remainder?unit:0);
  const estimate=value=>calculate({amount:value,residency:'resident',nhiRule:'standard'});
  const a=estimate(low),b=estimate(high);
  const total=key=>a[key]*(count-remainder)+b[key]*remainder;
  return {count,low,high,remainder,tax:total('tax'),nhi:total('nhi'),
   above:low>=standardMin?count:high>=standardMin?remainder:0};
 }
 return {normalize,calculate,minDate,specialMin,splitEstimate};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createLeaseWithholding238};
