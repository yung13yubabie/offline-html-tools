const recordPrints232={
 cases:{
  title:'案件進度清單',
  headings:['代號','客戶','案件名稱','狀態','開始日期','截止日期','目前進度','進度日期'],
  rows:()=>{
   const engine=caseEngine219();
   return (state.cases||[]).map(record=>{
    const progress=engine.progressInOrder(record).at(-1);
    return {record,date:record.dueDate||record.startDate,values:[
     record.title,CASE_STATUS219[record.status],fmtDate(record.startDate),
     record.dueDate?[fmtDate(record.dueDate),record.dueTime].filter(Boolean).join(' '):'—',
     progress?.stage||'—',progress?fmtDate(progress.date):'—'
    ]};
   });
  }
 },
 contracts:{
  title:'租約與合約清單',
  headings:['代號','客戶','合約名稱','類別','狀態','開始日期','到期日期','月租金額','押金金額','租賃地址','出租對象','出租方名稱'],
  rows:()=>{
   const records=contracts220(),successors=contractEngine220.successors(records),today=localDate();
   return records.map(record=>({record,date:record.endDate,values:[
    record.title,contractTypeName220(record.categoryId),
    contractStatus220[contractEngine220.status(record,today,successors.has(record.id))][0],
    record.startDate?fmtDate(record.startDate):'—',fmtDate(record.endDate),
    !contractEngine220.owned(record)&&record.lease?.steps.length?leaseRentDisplay225(record,today).value:'—',
    !contractEngine220.owned(record)&&record.lease?.deposit!=null?leaseMoney224(record.lease.deposit):'—',record.rental?.address||'—',isRent240(record)?lessorLabel240(record):'—',contractEngine220.owned(record)?'—':record.rental?.name||'—'
   ]}));
  }
 }
};
/* Separate long-form scopes; group choices affect only report output. */
const recordDetailGroups239=[['identity','客戶聯絡及地址、出租方聯絡'],['basic','基本資料與提醒'],['progress','案件進度'],['rental','出租方與租賃地址'],['ownedCheck','自有租金核對'],['money','租金、調租與押金'],['review','實際給付與核對'],['note','備註及更新']];
const recordDetailChoices239={casesDetail:new Set(['basic','progress','note']),contractsDetail:new Set(['basic','rental','money','review','note'])};
const recordDetailScopeGroups239=scope=>scope==='casesDetail'?['identity','basic','progress','note']:['identity','basic','rental','ownedCheck','money','review','note'];
function onlyOwned243(clientId){
 const records=contracts220().filter(row=>!clientId||row.clientId===clientId);
 return records.length>0&&records.every(contractEngine220.owned);
}
function vatRecordPrintMount239(){
 const root=document.createElement('fieldset');root.id='pdfDetailFields239';root.hidden=true;$('#pdfRecordClientField232').after(root);
 function sync(){const scope=$('#pdfScope').value,selected=recordDetailChoices239[scope];root.hidden=!selected;if(!selected)return;
  const client=$('#pdfRecordClient232').value,self=scope==='contractsDetail'&&onlyOwned243(client);
  const canCheck=contracts220().some(r=>(!client||r.clientId===client)&&contractEngine220.owned(r)&&r.ownedRent244?.enabled&&r.ownedRent244.rows.length);
  root.innerHTML='<legend>完整明細項目（可選）</legend>'+recordDetailGroups239.filter(([key])=>recordDetailScopeGroups239(scope).includes(key)&&(key!=='ownedCheck'||canCheck)&&!(self&&['money','review'].includes(key))).map(([key,label])=>'<label><input type="checkbox" data-detail-group239="'+key+'" value="'+(selected.has(key)?'1':'0')+'" '+(selected.has(key)?'checked':'')+'>'+esc(label)+'</label>').join('');
 }
 root.addEventListener('change',event=>{const box=event.target.closest('[data-detail-group239]'),scope=$('#pdfScope').value,chosen=recordDetailChoices239[scope];if(!box||!chosen)return;if(box.checked)chosen.add(box.dataset.detailGroup239);else chosen.delete(box.dataset.detailGroup239);box.value=box.checked?'1':'0';pdfLayoutRender212();});
 $('#pdfRecordClient232').addEventListener('change',sync);
 const before=togglePdfFields;togglePdfFields=function(){before();sync();};sync();
}

function recordDetailRows239(scope){
 const records=scope==='casesDetail'?(state.cases||[]):contracts220(),result=[];
 for(const record of records){
  const add=(field,value,group='basic')=>{if(!recordDetailChoices239[scope].has(group))return;const chars=Array.from(String(value??'—'));for(let i=0;i<Math.max(chars.length,1);i+=120)result.push({record,date:record.dueDate||record.endDate||record.startDate||'',values:[record.title,field+(i?'（續）':''),chars.slice(i,i+120).join('')||'—']});};
  const client=clientById(record.clientId);
  add('客戶聯絡',client?contactSummary(client):'—','identity');add('客戶地址',client?.address||'—','identity');
  add('開始日期',fmtDate(record.startDate));
  if(scope==='casesDetail'){
   add('案件狀態',CASE_STATUS219[record.status]);add('截止日期',[record.dueDate?fmtDate(record.dueDate):'',record.dueTime].filter(Boolean).join(' '));
   add('提醒',record.reminderEnabled?[fmtDate(record.reminderDate),record.reminderTime,record.reminderCompletedAt?'已確認':'待確認'].join(' '):'未設定');
   for(const entry of caseEngine219().progressInOrder(record)){add('進度 '+fmtDate(entry.date),entry.stage+(entry.note?'\n'+entry.note:''),'progress');}
  }else{
   add('類別',contractTypeName220(record.categoryId));add('到期日',fmtDate(record.endDate));add('到期提醒',contractEngine220.owned(record)?'自有免提醒':record.reminderEnabled?'提前 '+record.leadMonths+' 個月；'+(record.task||''):'未設定');
   if(contractEngine220.owned(record)){
    add('據點地址',record.rental.address||'—','rental');
    add('出租對象','自有','rental');
    if(record.ownedRent244?.enabled)for(const r of record.ownedRent244.rows)add(r.month+' 租金','應付 '+leaseMoney224(r.due)+'，實付 '+leaseMoney224(r.paid)+'，'+rentDifference244(r),'ownedCheck');
   }else{
    add('租賃地址',record.rental?.address||'—','rental');add('出租對象',isRent240(record)?lessorLabel240(record):'—','rental');add('出租方名稱',record.rental?.name||'—','rental');add('出租方聯絡',record.rental?.contact||'—','identity');
    for(const step of record.lease?.steps||[])add('月租／調租 '+fmtDate(step.from),leaseMoney224(step.cents),'money');
    add('押金本金',record.lease?.deposit==null?'—':leaseMoney224(record.lease.deposit),'money');
    if(record.rental?.kind==='individual'){
     add('預計給付','每月 '+(record.rentInstallments||1)+' 次','review');
     for(const row of record.leasePayments||[]){const x=leaseWithholding238.calculate(row);add('實際給付 '+fmtDate(row.date),['給付 '+leaseMoney224(row.amount),'所得稅應扣 '+leaseMoney224(x.tax)+'／實扣 '+(row.taxActual==null?'待核對':leaseMoney224(row.taxActual)),'補充保費應扣 '+leaseMoney224(x.nhi)+'／實扣 '+(row.nhiActual==null?'待核對':leaseMoney224(row.nhiActual)),row.coverageMonths?.length?'租金歸屬 '+row.coverageMonths.join('、'):'租金歸屬未指定',row.note].filter(Boolean).join('；'),'review');
      for(const [label,proof] of [['所得扣繳繳款書',row.taxDocument],['健保補充保費繳款單',row.nhiDocument]])if(proof)add(label+' '+fmtDate(row.date),[{'pending':'待核對','missing':'缺單','checked':'已核對'}[proof.status],proof.amount==null?'未填金額':leaseMoney224(proof.amount),proof.date?fmtDate(proof.date):'',proof.reference].filter(Boolean).join('；'),'review');}
    }else{
     for(const row of record.lease?.rentInvoices||[])add('多月發票 '+row.from+' ～ '+row.to,
      [row.number,rentBasisLabel234(row.basis),row.actual==null?'待填實開總額':leaseMoney224(row.actual)].filter(Boolean).join('／'),'review');
     for(const check of record.lease?.checks||[])add('整期核對 '+check.key,'租金 '+check.rentStatus+'／'+(check.rentActual==null?'—':leaseMoney224(check.rentActual))+'；押息 '+check.interestStatus+'／'+(check.interestActual==null?'—':leaseMoney224(check.interestActual)),'review');
     for(const row of record.lease?.rentMonths||[])add('月租核對 '+row.key,(row.status==='issued'?'已開':'未開')+'／'+(row.actual==null?'—':leaseMoney224(row.actual))+'／'+rentBasisLabel234(row.basis),'review');
     for(const row of record.lease?.interestChecks||[])add('押息核對 '+row.key,(row.charged?'計息':'不計息')+'／'+row.status+'／'+(row.actual==null?'—':leaseMoney224(row.actual)),'review');
    }
   }
  }
  add('備註',record.note||'—','note');add('最後更新',record.updatedAt?fmtDateTime(record.updatedAt):'—','note');
 }
 return result;
}
recordPrints232.casesDetail={title:'案件完整明細',headings:['代號','客戶','案件名稱','資料項目','明細內容'],rows:()=>recordDetailRows239('casesDetail')};
recordPrints232.contractsDetail={title:'租約與合約完整明細',headings:['代號','客戶','合約名稱','資料項目','明細內容'],rows:()=>recordDetailRows239('contractsDetail')};

const isRecordPrint232=scope=>Object.hasOwn(recordPrints232,scope);
for(const {headings} of Object.values(recordPrints232))for(const label of headings)PDF_LAYOUT_KNOWN_KEYS212.add('c:'+label);

function recordPrintPages232(scope,clientId,orientation){
 const {title,headings,rows}=recordPrints232[scope];
 const records=rows().filter(({record})=>!clientId||record.clientId===clientId)
  .sort((a,b)=>a.date.localeCompare(b.date)||a.record.title.localeCompare(b.record.title,'zh-Hant')||a.record.id.localeCompare(b.record.id));
 const pageSize=scope.endsWith('Detail')?(orientation==='landscape'?5:8):(orientation==='landscape'?12:16),total=Math.max(1,Math.ceil(records.length/pageSize));
 const self=scope==='contracts'&&onlyOwned243(clientId);
 const columns=headings.map((label,i)=>[label,i]).filter(([label])=>!self||!['月租金額','押金金額','出租方名稱'].includes(label));
 const heading=columns.map(([label])=>`<th>${esc(label)}</th>`).join('');
 return Array.from({length:total},(_,index)=>{
  const page=index+1;
  const body=records.slice(index*pageSize,page*pageSize).map(({record,values})=>{
   const client=clientById(record.clientId);
   const cells=[client?.code||'—',client?.name||'—',...values];
   return `<tr class="pdf-row">${columns.map(([,i])=>`<td>${esc(cells[i])}</td>`).join('')}</tr>`;
  }).join('')||`<tr><td colspan="${columns.length}">沒有符合條件的資料</td></tr>`;
  return `<div class="pdf-page">
   <div class="pdf-head pdf-head-balanced"><div class="pdf-title">${esc(title)}</div>
   <div class="pdf-head-meta"><div class="pdf-meta-item"><span class="pdf-meta-label">匯出日期</span><span class="pdf-meta-value">${esc(fmtDate(localDate()))}</span></div>
   <div class="pdf-meta-item"><span class="pdf-meta-label">筆數</span><span class="pdf-meta-value">${records.length}</span></div></div></div>
   <table class="pdf-table compact"><thead><tr>${heading}</tr></thead><tbody>${body}</tbody></table>
   <div class="pdf-foot"><span>${esc(title)}</span><span>${page} / ${total}</span></div></div>`;
 }).join('');
}
