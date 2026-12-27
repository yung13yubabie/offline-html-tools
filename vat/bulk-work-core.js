/* Batch edits use the existing per-period customer fields; blank is distinct from zero. */
function createVATBulkPolicy215(){
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x)),dateFields=['appointmentDate','plannedTaxPayDate'];
 function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return false;const d=new Date(value+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value;}
 function amount(raw,label='稅額'){
  const text=String(raw??'').normalize('NFKC').trim();
  if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text))throw new Error(label+'請填有效數字，最多兩位小數');
  const negative=text.startsWith('-'),[whole,fraction='']=text.replace(/^-/,'').replace(/,/g,'').split('.'),cents=BigInt(whole)*100n+BigInt((fraction+'00').slice(0,2));
  if(cents>99999999999999n)throw new Error(label+'超出範圍');return (negative?-1:1)*Number(cents)/100;
 }
 function hasTax(pc){if(pc.taxAmount==null||String(pc.taxAmount).trim()==='')return false;try{amount(pc.taxAmount);return true}catch{return false}}
 function matches(pc,filters={}){
  const date=validDate(pc[filters.dateField||'appointmentDate']),tax=hasTax(pc);
  const due=tax&&amount(pc.taxAmount)>0;
  const payment=filters.payment==='unpaid'?due&&!pc.taxPaid:filters.payment==='paid'?due&&!!pc.taxPaid:filters.payment==='none'?tax&&!due:true;
  return payment&&(filters.date==='set'?date:filters.date==='missing'?!date:true)&&(filters.tax==='set'?tax:filters.tax==='missing'?!tax:true);
 }
 function eligible(pc,action){if(action==='na')return true;return !pc.notApplicable&&(action!=='paid'||hasTax(pc)&&amount(pc.taxAmount)>0&&!pc.taxPaid)}
 function priorCarry(pc,data){const ordered=data.periods.slice().sort((a,b)=>Number(a.year)-Number(b.year)||Number(a.slot)-Number(b.slot)),index=ordered.findIndex(p=>p.id===pc.periodId);if(pc.priorCarrySourcePCId218){const source=data.periodClients.find(x=>x.id===pc.priorCarrySourcePCId218),sourceIndex=ordered.findIndex(p=>p.id===source?.periodId);return !!source&&source.clientId===pc.clientId&&sourceIndex>=0&&sourceIndex<index&&!!source.carryInvoiceForward}const previous=ordered[index-1],candidates=previous?data.periodClients.filter(x=>x.periodId===previous.id&&x.clientId===pc.clientId):[];return candidates.length===1&&!!candidates[0].carryInvoiceForward}
 function boolean(value){if(value===true||value==='true')return true;if(value===false||value==='false')return false;throw new Error('請明確選擇是或否')}
 function text(value,max=12000){if(typeof value!=='string'||value.length>max)throw new Error('文字格式錯誤或超過 '+max+' 字');return value;}
 function noteValue(old,value,mode){if(mode==='clear')return '';const next=text(value);if(!next.trim())throw new Error('請輸入內容；需要清空時請選清空原文');if(mode==='append')return text(String(old||'')+(old?'\n':'')+next);if(mode==='replace')return next;throw new Error('請選擇追加、取代或清空');}
 const actions=['date','tax','paid','receipt','carry','payment','notes','revenue','bookkeeping','feeAdd','feeEdit','confirm','due','na','law','taxpay'],moneyActions=['tax','payment','bookkeeping','feeAdd','feeEdit'];
 const blank=value=>value==null||String(value).trim()==='';
 function nonNegative(raw,label){const value=amount(raw,label);if(value<0)throw new Error(label+'不可為負數');return value}
 function feeId(value){if(typeof value!=='string'||!value||value.length>300||/[<>"'\x00-\x1f]/.test(value))throw new Error('費用識別碼無效');return value}
 function sameAmount(a,b){if(blank(a)||blank(b))return blank(a)&&blank(b);try{return amount(a)===amount(b)}catch{return false}}
 function lawValue(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('法規參數格式錯誤');const out={};
  for(const key of ['lateEveryDays','latePct','lateMaxPct','latePeriodDays']){const n=Number(raw[key]);if(typeof raw[key]!=='number'||!Number.isFinite(n)||n<0)throw new Error('法規參數格式錯誤');out[key]=n}
  const rates=raw.interestRates;if(!rates||typeof rates!=='object'||Array.isArray(rates))throw new Error('法規利率格式錯誤');out.interestRates={};
  for(const [year,rate] of Object.entries(rates)){if(!/^\d{4}$/.test(year)||typeof rate!=='number'||!Number.isFinite(rate)||rate<0)throw new Error('法規利率格式錯誤');out.interestRates[year]=rate}
  if(raw.capturedAt!==undefined){if(typeof raw.capturedAt!=='string'||raw.capturedAt.length>40)throw new Error('法規參數格式錯誤');out.capturedAt=raw.capturedAt}
  return out;
 }
 function lawKey(law){if(!law||typeof law!=='object')return '';const {capturedAt,...rest}=law;return JSON.stringify(rest,Object.keys(rest).sort())+JSON.stringify(rest.interestRates||{})}
 function plan(input,data,at){
  const period=data.periods.find(p=>p.id===input.periodId);if(!period)throw new Error('期別已不存在');if(period.status==='已結束'&&!period.unlocked)throw new Error('此期已結束，請先解鎖');
  if(!actions.includes(input.action))throw new Error('未知批次操作');
  const fields={receipt:['receiptStatusId','appointmentDate','dispatchLeadDaysOverride','receiptNote'],carry:['carryInvoiceForward','priorCarryInvoiceHandled'],notes:['notes','caseClosed']};
  if(fields[input.action]&&!fields[input.action].includes(input.field))throw new Error('不支援的批次欄位');
  if(input.action==='date'&&!dateFields.includes(input.dateField))throw new Error('不支援的日期欄位');
  if(input.action==='paid'&&!validDate(input.date))throw new Error('請填寫有效的實際繳納日期');
  if(input.action==='confirm'&&data.billingMode!=='manual')throw new Error('目前設定為依應付金額自動判斷，無需手動確認款項');
  let feeName='',feeNote='';if(input.action==='feeAdd'){feeName=text(String(input.feeName??''),200).trim();feeNote=text(String(input.feeNote??''),4000).trim();if(!feeName)throw new Error('請填寫費用項目名稱');if(feeName==='記帳費')throw new Error('記帳費請改用「記帳費」批次欄位');}
  if(!Array.isArray(input.entries)||!input.entries.length)throw new Error('請至少勾選一位客戶');
  const rows=copy(data.periodClients),seen=new Set(),changes=[],warnings=[];
  for(const entry of input.entries){
   if(seen.has(entry.pcId))throw new Error('每位客戶只能勾選一次');seen.add(entry.pcId);
   const next=rows.find(pc=>pc.id===entry.pcId),old=data.periodClients.find(pc=>pc.id===entry.pcId);
   if(!next||next.periodId!==period.id)throw new Error('請只選擇目前期別客戶');if(!eligible(next,input.action))throw new Error((next.snapshot?.name||'此客戶')+' 本期不適用、已繳納或沒有正數應繳稅額');
   try{if(input.action==='date'){
    const clear=input.allowBlank===true&&entry.value==='';if(!clear&&!validDate(entry.value))throw new Error((next.snapshot?.name||'此客戶')+' 請填寫有效日期');
    if((next[input.dateField]||'')===entry.value)continue;
    if(input.dateField==='appointmentDate'&&next.appointmentDate&&entry.value)next.scheduleHistory=(next.scheduleHistory||[]).concat({oldDate:next.appointmentDate,newDate:entry.value,changedAt:at,reason:typeof input.historyReason==='string'&&input.historyReason.length<=40?input.historyReason:'批次登記'});
    next[input.dateField]=entry.value;
   }else if(input.action==='tax'){
    const value=input.allowBlank===true&&blank(entry.value)?'':amount(entry.value);if(value===''?!hasTax(next):hasTax(next)&&amount(next.taxAmount)===value)continue;
    if(next.taxPaid)throw new Error((next.snapshot?.name||'此客戶')+' 已繳稅，請在個別明細核對繳納紀錄後調整稅額');
    next.taxAmount=value;
   }else if(input.action==='paid'){
    const paidAmount=blank(entry.amount)?amount(next.taxAmount):amount(entry.amount,'繳稅金額');if(paidAmount<=0)throw new Error((next.snapshot?.name||'此客戶')+' 繳稅金額必須大於零');
    if(validDate(entry.dueDate)&&input.date>entry.dueDate)warnings.push({pcId:entry.pcId,type:'paidAfterDue',dueDate:entry.dueDate});
    next.taxPaid=true;next.taxPaidDate=input.date;next.taxPaidAmount=paidAmount;
   }else if(input.action==='revenue'){
    const value=blank(entry.value)?'':nonNegative(entry.value,'銷售額');if(sameAmount(next.salesRevenue214,value))continue;next.salesRevenue214=value;
   }else if(input.action==='bookkeeping'){
    const value=blank(entry.value)?'':nonNegative(entry.value,'記帳費'),fees=next.fees||[],books=fees.filter(f=>f.name==='記帳費'),others=fees.filter(f=>f.name!=='記帳費');
    if(value===''?!books.length:books.length===1&&Number(books[0].amount||0)===value)continue;
    const oldBook=books[0],book=value===''?null:{...(oldBook||{}),id:oldBook?.id||feeId(entry.feeId),name:'記帳費',amount:value,note:oldBook?.note||'',createdAt:oldBook?.createdAt||at,updatedAt:at};
    next.fees=[...(book?[book]:[]),...others];
   }else if(input.action==='feeAdd'){
    const value=nonNegative(entry.value,'費用金額'),id=feeId(entry.feeId);if(rows.some(pc=>(pc.fees||[]).some(f=>f.id===id)))throw new Error('費用識別碼重複或無效');
    const linked=(data.linkedFeeTypes||[]).includes(feeName);next.fees=(next.fees||[]).concat({id,name:feeName,amount:value,note:feeNote,payableLinkType:linked?feeName:'',createdAt:at,updatedAt:at});
   }else if(input.action==='feeEdit'){
    const fee=(next.fees||[]).find(f=>f.id===entry.feeId);if(!fee)throw new Error((next.snapshot?.name||'此客戶')+' 找不到這筆其他費用');if(fee.name==='記帳費')throw new Error('記帳費請改用「記帳費」欄位');
    const hasAmount=Object.prototype.hasOwnProperty.call(entry,'amount'),hasNote=Object.prototype.hasOwnProperty.call(entry,'note');if(!hasAmount&&!hasNote)throw new Error('請指定要修改的費用金額或備註');
    const value=hasAmount?(blank(entry.amount)?0:nonNegative(entry.amount,'費用金額')):fee.amount,note=hasNote?text(String(entry.note??''),4000).trim():fee.note;
    if(Number(fee.amount||0)===Number(value)&&(fee.note||'')===(note||''))continue;fee.amount=value;fee.note=note||'';fee.updatedAt=at;
   }else if(input.action==='confirm'){
    const value=boolean(entry.value);if(!!next.billingConfirmed===value)continue;next.billingConfirmed=value;
   }else if(input.action==='due'){
    const value=String(entry.value??'');if(value!==''&&!validDate(value))throw new Error((next.snapshot?.name||'此客戶')+' 法定繳款日格式錯誤');if((next.dueDateOverride||'')===value)continue;next.dueDateOverride=value;
   }else if(input.action==='na'){
    const value=boolean(entry.value),reason=value?text(String(entry.reason??''),4000).trim():'';if(!value&&!blank(entry.reason))throw new Error((next.snapshot?.name||'此客戶')+' 本期適用時不能填寫不適用原因');
    if(!!next.notApplicable===value&&(next.notApplicableReason||'')===reason)continue;next.notApplicable=value;next.notApplicableReason=reason;
   }else if(input.action==='law'){
    const value=lawValue(entry.value);if(lawKey(next.lawSnapshot)===lawKey(value))continue;next.lawSnapshot=value;
   }else if(input.action==='taxpay'){
    const keys=['taxPaid','taxPaidDate','taxPaidAmount'].filter(key=>Object.prototype.hasOwnProperty.call(entry,key));if(!keys.length)throw new Error('請指定繳納欄位');
    const paid=keys.includes('taxPaid')?boolean(entry.taxPaid):!!next.taxPaid,name=next.snapshot?.name||'此客戶';
    let date=keys.includes('taxPaidDate')?String(entry.taxPaidDate??''):next.taxPaidDate||'',paidAmount=keys.includes('taxPaidAmount')?entry.taxPaidAmount:next.taxPaidAmount;
    if(!paid){if(keys.includes('taxPaidDate')&&date!==''||keys.includes('taxPaidAmount')&&!blank(paidAmount))throw new Error(name+' 未繳納時不能填寫繳稅日或繳稅金額');date='';paidAmount='';}
    else{
     if(!(hasTax(next)&&amount(next.taxAmount)>0))throw new Error(name+' 沒有正數應繳稅額，不能登記繳納');if(!validDate(date))throw new Error(name+' 請填寫有效繳稅日');
     paidAmount=blank(paidAmount)?(keys.includes('taxPaidAmount')||next.taxPaid?'':amount(next.taxAmount)):nonNegative(paidAmount,'繳稅金額');
    }
    if(!!next.taxPaid===paid&&(next.taxPaidDate||'')===date&&sameAmount(next.taxPaidAmount,paidAmount))continue;next.taxPaid=paid;next.taxPaidDate=date;next.taxPaidAmount=paidAmount;
   }
   else if(input.action==='receipt'){
    const field=input.field;let value;
    if(field==='receiptStatusId'){
     value=entry.value;if(value===next.receiptStatusId)continue;
     const status=(data.receiptStatuses||[]).find(s=>s.id===value&&s.active!==false);if(!status)throw new Error('請選擇有效的收件狀態');
     const before=(data.receiptStatuses||[]).find(s=>s.id===next.receiptStatusId);next.receiptStatusHistory=(next.receiptStatusHistory||[]).concat({id:entry.historyId||'bulk-receipt-'+entry.pcId+'-'+at,oldStatus:before?.name||next.receiptStatusText||'未設定',newStatus:status.name,changedAt:at});
    }else if(field==='appointmentDate'){
     value=entry.value;if(!validDate(value))throw new Error('請填寫有效預約日期');if(next[field]===value)continue;
     if(next[field])next.scheduleHistory=(next.scheduleHistory||[]).concat({oldDate:next[field],newDate:value,changedAt:at,reason:'批次收發票'});
    }else if(field==='dispatchLeadDaysOverride'){
     const raw=String(entry.value??'').trim();if(raw!==''&&(!/^\d+$/.test(raw)||Number(raw)>3650))throw new Error('提前天數請填 0～3650 整數，空白沿用設定');value=raw===''?null:Number(raw);
    }else value=noteValue(next.receiptNote,entry.value,input.mode||'append');
    if(next[field]===value)continue;next[field]=value;
   }else if(input.action==='carry'){
    const value=boolean(entry.value);if(input.field==='priorCarryInvoiceHandled'&&value&&!priorCarry(next,data))throw new Error((next.snapshot?.name||'客戶')+' 上期沒有跨期發票，無法標記已處理');
    if(!!next[input.field]===value)continue;next[input.field]=value;
   }else if(input.action==='notes'){
    const value=input.field==='caseClosed'?boolean(entry.value):noteValue(next.notes,entry.value,input.mode||'append');if((input.field==='caseClosed'?!!next.caseClosed:next.notes||'')===value)continue;next[input.field]=value;
   }else if(input.action==='payment'){
    const value=amount(entry.value,'收款金額');if(value<=0)throw new Error('收款金額必須大於零');const date=entry.date||input.date;if(!validDate(date))throw new Error('請填寫有效收款日期');
    const id=entry.paymentId;if(typeof id!=='string'||!id||(rows.some(pc=>(pc.payments||[]).some(pay=>pay.id===id))))throw new Error('付款識別碼重複或無效');
    next.payments=(next.payments||[]).concat({id,date,amount:value,target:'auto',account:text(entry.account||'',200),note:text(entry.note||'',4000),createdAt:at,updatedAt:at});
   }
   next.updatedAt=at;changes.push({old:copy(old),next});
   }catch(error){error.pcId=entry.pcId;throw error;}
  }
  return {periodClients:rows,changes,warnings};
 }
 // Several actions for one period, applied in order to the same working copy; one atomic commit stores the result.
 function planChain(input,data,at){
  if(!input||!Array.isArray(input.steps)||!input.steps.length||input.steps.length>200)throw new Error('請至少指定一項變更');
  let rows=data.periodClients;const touched=new Map(),warnings=[];
  input.steps.forEach((step,index)=>{if(!step||typeof step!=='object'||step.steps)throw new Error('變更步驟格式錯誤');let result;try{result=plan({...step,periodId:input.periodId},{...data,periodClients:rows},at)}catch(error){error.step=index;throw error}rows=result.periodClients;warnings.push(...result.warnings);for(const change of result.changes)touched.set(change.next.id,true);});
  const changes=[];for(const id of touched.keys()){const old=data.periodClients.find(pc=>pc.id===id),next=rows.find(pc=>pc.id===id);if(JSON.stringify({...old,updatedAt:null})!==JSON.stringify({...next,updatedAt:null}))changes.push({old:copy(old),next});}
  return {periodClients:rows,changes,warnings};
 }
 return {validDate,amount,hasTax,matches,eligible,plan,planChain,dateFields,priorCarry,boolean,noteValue,actions:actions.slice(),moneyActions:moneyActions.slice(),lawValue,sameAmount};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVATBulkPolicy215};
