/* Contract-level inputs are separate from actual payment records. */
function leaseTerms241(draft,field,input){
 const grouped=draft.lease?.rentInvoices?.length;
 return `<div class="lease-terms241">
  <div class="lease-choice241" id="leaseCompanyTerms241">
   ${field('invoiceMode','公司給付方式／租金發票',`<select id="contract-invoiceMode220" class="select">
    <option value="monthly">逐月開立</option><option value="grouped" ${grouped?'selected':''}>多月一次開立</option>
   </select>`)}
   <span>每張發票只登記一次。開立發票不會更新租金已付月份。</span>
   <div id="leaseInvoices241" hidden>
    <div id="leaseInvoiceRows241"></div>
    <button class="btn small" id="leaseInvoiceAdd241" type="button">＋ 新增發票區間</button>
   </div>
  </div>
  <div class="lease-choice241" id="leaseIndividualTerms241" hidden>
   ${field('rentInstallments','每月給付次數',input('rentInstallments','number',draft.rentInstallments||1,'min="1" step="1" inputmode="numeric"'))}
   <span>依每月租金平均分次試算。實際扣費以核實的單次給付為準。</span>
   <div class="lease-estimate241" id="leaseSplitPreview241" role="status"></div>
  </div>
 </div>`;
}
function installmentAmounts241(estimate){
 const {count,low,high,remainder}=estimate;
 return remainder?leaseMoney224(low)+' × '+(count-remainder)+'、'+leaseMoney224(high)+' × '+remainder:leaseMoney224(low)+' × '+count;
}
function mountLeaseTerms241(draft,get){
 const mode=get('invoiceMode'),count=get('rentInstallments'),list=$('#leaseInvoiceRows241');
 list.addEventListener('input',()=>{
  const hint=document.querySelector('[data-contract-field-error220="invoiceMode"]');
  if(hint)hint.hidden=true;
  mode.removeAttribute('aria-invalid');
  mode.removeAttribute('aria-errormessage');
 });
 const nodes=()=>[...list.querySelectorAll('.lease-invoice241')];
 const value=(node,key)=>node.querySelector('[data-invoice-'+key+']');
 const term=()=>[get('startDate').value.slice(0,7),get('endDate').value.slice(0,7)];
 const basis=()=>get('rentBasis')?.value||$('#leaseRentBasis224')?.value||'net';
 function append(invoice={}){
  const [from,to]=term();
  const last=nodes().at(-1);
  list.insertAdjacentHTML('beforeend',`<div class="lease-invoice241">
   <div class="lease-interval241">
    <label class="field">起月<input class="input" type="month" data-invoice-from value="${esc(invoice.from||(last?'':from))}"></label>
    <label class="field">迄月<input class="input" type="month" data-invoice-to value="${esc(invoice.to||(last?'':to))}"></label>
    <button class="btn small" type="button" data-invoice-all>整段租期</button>
    <button class="btn small ghost danger" type="button" data-invoice-remove>移除</button>
   </div>
   <div class="lease-amounts241">
    <label class="field">發票號碼（選填）<input class="input" data-invoice-number maxlength="60" value="${esc(invoice.number||'')}"></label>
    <label class="field">金額基準<select class="select" data-invoice-basis>${['net','gross'].map(key=>leaseOption224(key,rentBasisLabel234(key),invoice.basis||basis())).join('')}</select></label>
    <label class="field">實開總額（元）<input class="input" inputmode="decimal" placeholder="未開立可留空" data-invoice-actual value="${esc(leaseEngine224.format(invoice.actual))}"></label>
   </div>
   <output aria-live="polite"></output>
  </div>`);
 }
 for(const invoice of draft.lease?.rentInvoices||[])append(invoice);
 const snapshot=()=>[mode.value,count.value,...nodes().map(node=>[...node.querySelectorAll('input,select')].map(el=>el.value))];
 function invoices(){
  if(mode.value!=='grouped')return [];
  return nodes().map(node=>{
   let actual;
   try{actual=leaseEngine224.amount(value(node,'actual').value);}
   catch{throw Object.assign(Error('請核對發票實開總額'),{field:'invoiceMode'});}
   return {from:value(node,'from').value,to:value(node,'to').value,basis:value(node,'basis').value,actual,number:value(node,'number').value};
  });
 }
 function previewSteps(){
  if(ownedChecking245())return $$('.rent-row244').map(node=>({from:node.querySelector('[type=month]').value+'-01',cents:leaseEngine224.amount(node.querySelector('.due244').value)})).filter(r=>r.cents!==null);
  const first=get('startDate').value;
  if(get('monthlyRent'))return [{from:first,cents:leaseEngine224.amount(get('monthlyRent').value)}];
  return [...$('#leaseSteps224').children].map((row,i)=>({
   from:i?row.querySelector('.lease-step-date').value:first,cents:leaseEngine224.amount(row.querySelector('.lease-step-rent').value)
  }));
 }
 function previewSplit(){
  const output=$('#leaseSplitPreview241');
  try{
   const steps=previewSteps(),today=localDate();
   const step=steps.filter(s=>s.from&&s.from<=today).sort((a,b)=>b.from.localeCompare(a.from))[0]||steps[0];
   if(step?.cents==null){output.textContent='填入月租後顯示每次給付與健保試算。';return;}
   const est=leaseWithholding238.splitEstimate(step.cents,Number(count.value));
   const detail=est.above?est.above+' 次達門檻':'各次均未達一般門檻';
   output.innerHTML=`<div><small>月租試算</small><strong>${esc(leaseMoney224(step.cents))}</strong></div>
    <div><small>平均給付</small><strong>${esc(installmentAmounts241(est))}</strong></div>
    <div><small>每月補充保費預估</small><strong>${esc(leaseMoney224(est.nhi))}</strong></div>
    <span>${detail} · 一般門檻每次 20,000 元，費率 2.11%。實際金額或適用條件不同時，請逐筆核對。</span>`;
  }catch(error){output.textContent=error.message;}
 }
 function previewInvoices(){
  const [min,max]=term();
  const all=nodes();
  for(const node of all)for(const key of ['from','to']){
   const el=value(node,key);el.min=min;el.max=max;
  }
  try{
   const start=get('startDate').value,end=get('endDate').value;
   const steps=previewSteps();
   const vat=$('#leaseRentVatRate234');
   const lease=leaseEngine224.normalize({...leaseEngine224.defaultLease(),rentBasis:basis(),
    rentVatRate:vat?leaseEngine224.rate(vat.value):draft.lease?.rentVatRate,
    steps:steps[0]?.cents==null?[]:steps,rentInvoices:invoices()},start,end);
   leaseEngine224.invoiceTotals(lease,start,end).forEach((invoice,i)=>{
    const {expected,actual,months}=invoice;
    const result=expected==null?'請填寫月租':actual==null?'待填實開金額':expected===actual?'金額相符':'差額 '+leaseMoney224(actual-expected);
    all[i].querySelector('output').textContent=months.length+' 個月　應開合計（'+rentBasisLabel234(invoice.basis)+'）'+leaseMoney224(expected)+'　'+result;
   });
  }catch(error){for(const node of all)node.querySelector('output').textContent=error.message;}
 }
 function refresh(){
  if(get('lessorKind').value==='owned'){
   $('#leaseCompanyTerms241').hidden=true;
   $('#leaseIndividualTerms241').hidden=!ownedChecking245();
   if(ownedChecking245())previewSplit();
   return;
  }
  const individual=get('lessorKind').value==='individual';
  const grouped=mode.value==='grouped';
  mode.closest('.field').querySelector('label').textContent=individual?'既有公司發票':'公司給付方式／租金發票';
  $('#leaseCompanyTerms241').hidden=individual?!grouped:!(get('categoryId').value==='lease'||draft.lease||get('monthlyRent')?.value||grouped);
  $('#leaseIndividualTerms241').hidden=!individual;
  $('#leaseInvoices241').hidden=!grouped;
  if(individual)previewSplit();
  if(grouped&&nodes().length)previewInvoices();
 }
 function discard(node){
  return !(value(node,'number').value||value(node,'actual').value)||window.confirm('要移除這張發票的號碼與實開金額嗎？儲存合約後生效。');
 }
 mode.onchange=()=>{
  if(mode.value==='grouped'&&!nodes().length)append();
  if(mode.value==='monthly'&&nodes().length){
   if(nodes().every(discard))list.replaceChildren();else mode.value='grouped';
  }
  refresh();
 };
 $('#leaseInvoiceAdd241').onclick=()=>{append();refresh();value(nodes().at(-1),'from').focus();};
 list.onclick=e=>{
  const node=e.target.closest('.lease-invoice241');if(!node)return;
  if(e.target.closest('[data-invoice-all]')){
   const [from,to]=term();
   value(node,'from').value=from;value(node,'to').value=to;
  }else if(e.target.closest('[data-invoice-remove]')&&discard(node)){
   node.remove();if(!nodes().length)mode.value='monthly';
  }else return;
  refresh();
  mode.dispatchEvent(new Event('input',{bubbles:true}));
 };
 return {refresh,snapshot,invoices};
}
