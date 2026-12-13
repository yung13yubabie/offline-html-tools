const leaseWithholding238=createLeaseWithholding238();
const leaseLessorOptions238=(kind='company')=>[['company','公司'],['individual','個人房東']]
 .map(([value,label])=>leaseOption224(value,label,kind)).join('');
const leaseResidencies238=[['resident','境內居住者 · 10%'],['nonresident','非居住者 · 20%']];
const leaseNhiRules238=[['standard','一般門檻'],['exempt','符合免扣取規定'],['special','適用其他法定門檻']];

function leaseReviewPanel240(part,title,help,listId,selectId,batchId){
 return `<section class="lease-review-panel240" data-review-part240="${part}" aria-labelledby="lease-review-${part}240">
  <div class="lease-review-head240"><div><h4 id="lease-review-${part}240">${title}</h4><p>${help}</p></div><div data-review-total240="${part}" class="lease-review-total240"></div></div>
  <div class="lease-review-tools240"><label><input id="${selectId}" type="checkbox"> 全選</label><span data-review-selected240="${part}" aria-live="polite"></span><div class="lease-review-buttons240">
  <button class="btn small" type="button" id="${batchId}" data-review-action240="actual" disabled>核對實扣</button>
  <button class="btn small primary" type="button" data-review-action240="check" disabled>核對單據</button>
  <button class="btn small" type="button" data-review-action240="missing" disabled>標記缺單</button>
  <button class="btn small ghost" type="button" data-review-action240="clear" disabled>清除單據</button></div></div>
  <div id="${listId}" class="lease-review-list240"></div></section>`;
}

function individualLeaseReview238(){
 const field=leaseField228;
 return `<section id="leaseIndividualReview238" class="lease-section224 lease-individual240" hidden aria-labelledby="leasePayTitle238">
  <div class="lease-individual-heading240"><h3 id="leasePayTitle238">個人房東｜逐期核對</h3><div><details class="lease-pay-rules238"><summary>核對規則</summary>
   <p>按實際給付日期計算；一次給付多月或同一出租方多據點，應以該次總額核對。契約月租不代表付款，單據核對也不等於申報或繳納完成。</p>
   <p>境內居住者所得稅 10%，應扣不超過 2,000 元免扣；非居住者 20%。補充保費一般門檻達 20,000 元、2.11%、上限 1,000 萬元；另有法定免扣及特殊門檻。</p>
   <p>若一張繳款書涵蓋多筆給付，請核實各筆歸屬金額，不可每筆重複登記整張單據。</p>
   <a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=G0340028" target="_blank" rel="noopener">扣繳率標準</a> <a href="https://www.nhi.gov.tw/ch/cp-3283-34642-2589-1.html" target="_blank" rel="noopener">健保署公式</a></details>
   <button class="btn primary" type="button" id="leasePayNew238">＋ 新增給付</button></div></div>
  <div class="lease-individual-layout240">
   <aside class="lease-individual-period240" aria-label="核對期間">
    <label class="field">年度<select class="select" id="leasePayYear238"></select></label>
    <div id="leasePayPeriods240" role="group" aria-label="雙月期別"></div>
    <label class="field">範圍<select class="select" id="leasePayPeriod239"><option value="">全年</option>${Array.from({length:6},(_,i)=>`<option value="p${i+1}">${i*2+1}–${i*2+2}月</option>`).join('')}${Array.from({length:12},(_,i)=>`<option value="m${i+1}">${i+1}月</option>`).join('')}</select></label>
    <p class="lease-period-help240">給付依實際付款日歸期；預計租金依契約月份。</p>
   </aside>
   <div class="lease-individual-main240">
    <div id="leasePaySummary238" class="lease-pay-summary238" aria-live="polite"></div>
    <details class="lease-plan240"><summary>契約月租明細（預計，非付款）</summary><div id="leasePayPlan239"></div></details>
    <form id="leasePayEditor238" class="lease-pay-editor238" hidden novalidate>
     <div class="lease-pay-editor-head238"><h4 id="leasePayEditorTitle238"></h4><label class="field" id="leasePayImportField238">帶入契約月租<select class="select" id="leasePayImport238"></select></label></div>
     <div class="lease-pay-fields238">
      ${field('leasePayDate238','實際給付日','date','min="'+leaseWithholding238.minDate+'" required')}
      ${field('leasePayAmount238','單次給付總額（元）','text','inputmode="decimal" required')}
      <label class="field">所得人身分<select class="select" id="leasePayResidence238">${leaseResidencies238.map(([value,label])=>leaseOption224(value,label,'resident')).join('')}</select></label>
      <label class="field">健保適用條件<select class="select" id="leasePayNhiRule238">${leaseNhiRules238.map(([value,label])=>leaseOption224(value,label,'standard')).join('')}</select></label>
      ${field('leasePayNhiMin238','適用門檻（元）','text','inputmode="decimal"')}
      ${field('leasePayNote238','給付備註','text','maxlength="240" placeholder="例如 1–3 月租金"')}
     </div>
     <div class="lease-pay-metrics238">
      <section class="lease-metric224"><header><h4>租賃所得扣繳</h4><output id="leasePayTaxDue238" role="status">—</output></header>${field('leasePayTaxActual238','實扣所得稅（元）','text','inputmode="decimal" placeholder="待核對"')}</section>
      <section class="lease-metric224"><header><h4>二代健保補充保費</h4><output id="leasePayNhiDue238" role="status">—</output></header>${field('leasePayNhiActual238','實扣補充保費（元）','text','inputmode="decimal" placeholder="待核對"')}</section>
     </div>
     <p class="notice warn" id="leasePayError238" role="alert" tabindex="-1" hidden></p>
     <footer><button class="btn ghost" type="button" id="leasePayCancel238">取消編輯</button><button class="btn primary" type="submit" id="leasePayApply238">套用給付</button></footer>
    </form>
    <div id="leaseDocumentEditor240" class="lease-document-editor240" hidden>
     <h4 id="leaseDocumentTitle240"></h4><p id="leaseDocumentExpected240"></p>
     <div class="lease-document-fields240"><label class="field">單據歸屬金額（元）<input id="leaseDocumentAmount240" class="input" inputmode="decimal"></label><label class="field">單據日期（選填）<input id="leaseDocumentDate240" class="input" type="date"></label><label class="field">單據編號／備註（選填）<input id="leaseDocumentRef240" class="input" maxlength="120"></label></div>
     <p class="notice warn" id="leaseDocumentError240" role="alert" hidden></p>
     <div class="lease-document-actions240"><button class="btn ghost" id="leaseDocumentCancel240" type="button">取消</button><button class="btn" id="leaseDocumentApply240" type="button">套用待核對</button><button class="btn primary" id="leaseDocumentCheck240" type="button">確認單據</button></div>
    </div>
    ${leaseReviewPanel240('tax','租賃所得｜扣繳繳款書','所得稅與繳款書獨立核對','leasePayList238','leasePaySelect239','leasePayBatch239')}
    ${leaseReviewPanel240('nhi','二代健保｜補充保費繳款單','健保扣取及補充保費單據獨立核對','leaseNhiList240','leaseNhiSelect240','leaseNhiBatch240')}
   </div>
  </div>
 </section>`;
}

function mountIndividualLease238(baseline){
 let rows=clone(baseline.leasePayments||[]),editingId='',editorInitial='',references=[],initialRange=true,docPart='',docId='',docInitial='';
 const root=$('#leaseIndividualReview238'),editor=$('#leasePayEditor238'),year=$('#leasePayYear238'),period=$('#leasePayPeriod239'),docEditor=$('#leaseDocumentEditor240');
 const get=key=>$('#leasePay'+key+'238'),doc=key=>$('#leaseDocument'+key+'240');
 const fields={date:get('Date'),amount:get('Amount'),residency:get('Residence'),nhiRule:get('NhiRule'),nhiMin:get('NhiMin'),taxActual:get('TaxActual'),nhiActual:get('NhiActual'),note:get('Note')};
 const lists={tax:get('List'),nhi:$('#leaseNhiList240')},all={tax:$('#leasePaySelect239'),nhi:$('#leaseNhiSelect240')},selected={tax:new Set(),nhi:new Set()};
 const format=leaseEngine224.format, money=value=>value==null?'—':leaseMoney224(value);
 const snapshot=()=>JSON.stringify(Object.values(fields).map(input=>input.value)),docSnapshot=()=>JSON.stringify([doc('Amount').value,doc('Date').value,doc('Ref').value]);
 const dirtyEditor=()=>!editor.hidden&&snapshot()!==editorInitial,dirtyDoc=()=>!docEditor.hidden&&docSnapshot()!==docInitial;
 const amount=key=>leaseEngine224.amount(fields[key].value);
 const inRange=(date,y=year.value,v=period.value)=>{if(y&&!date.startsWith(y+'-'))return false;const m=Number(date.slice(5,7));return !v||(v[0]==='m'?m===Number(v.slice(1)):Math.ceil(m/2)===Number(v.slice(1)));};
 const partName=part=>part==='tax'?'租賃所得扣繳':'二代健保補充保費';
 const docKey=part=>part==='tax'?'taxDocument':'nhiDocument';
 const actualKey=part=>part==='tax'?'taxActual':'nhiActual';
 const panel=part=>root.querySelector('[data-review-part240="'+part+'"]');
 function updateBatch(){
  for(const part of ['tax','nhi']){
   const boxes=[...lists[part].querySelectorAll('[data-pay-select240]')],count=boxes.filter(b=>b.checked).length;
   all[part].checked=boxes.length>0&&count===boxes.length;all[part].indeterminate=count>0&&count<boxes.length;all[part].disabled=!boxes.length;
   panel(part).querySelector('[data-review-selected240]').textContent=count?'已選 '+count+' 筆':'';
   for(const button of panel(part).querySelectorAll('[data-review-action240]'))button.disabled=count===0||!editor.hidden||!docEditor.hidden;
  }
 }
 function clearSelections(){selected.tax.clear();selected.nhi.clear();}
 function amounts(){return {amount:amount('amount'),residency:fields.residency.value,nhiRule:fields.nhiRule.value,nhiMin:fields.nhiRule.value==='special'?amount('nhiMin'):null};}
 function updatePreview(){
  fields.nhiMin.closest('label').hidden=fields.nhiRule.value!=='special';let expected;
  try{const draft=amounts();if(draft.amount>0&&(draft.nhiRule!=='special'||leaseWithholding238.specialMin(draft.nhiMin)))expected=leaseWithholding238.calculate(draft);}catch{}
  get('TaxDue').textContent=expected?'應扣 '+money(expected.tax):'—';get('NhiDue').textContent=expected?'應扣 '+money(expected.nhi):'—';
 }
 function closeEditor(){editingId='';editor.hidden=true;updateBatch();}
 function closeDoc(){docId='';docPart='';docEditor.hidden=true;updateBatch();}
 function edit(row){
  if((dirtyEditor()||dirtyDoc())&&!window.confirm('有尚未套用的資料，確定捨棄編輯？'))return;
  closeDoc();editingId=row?.id||uid('leasepay');get('EditorTitle').textContent=row?'編輯給付':'新增給付';
  for(const key of ['amount','nhiMin','taxActual','nhiActual'])fields[key].value=format(row?.[key]);
  fields.date.value=row?.date||'';fields.residency.value=row?.residency||'resident';fields.nhiRule.value=row?.nhiRule||'standard';fields.note.value=row?.note||'';
  get('Import').value='';get('Error').hidden=true;editor.hidden=false;editorInitial=snapshot();updatePreview();editor.scrollIntoView({block:'nearest'});fields.date.focus();updateBatch();
 }
 function collect(submit=false){
  if(!docEditor.hidden){if(dirtyDoc())throw Error('單據尚未套用，請先套用或取消單據編輯');closeDoc();}
  if(editor.hidden)return rows;
  if(!dirtyEditor()&&!submit){closeEditor();return rows;}
  const previous=rows.find(item=>item.id===editingId),row={...previous,id:editingId,date:fields.date.value,...amounts(),taxActual:amount('taxActual'),nhiActual:amount('nhiActual'),note:fields.note.value};
  if(previous&&['date','amount','residency','nhiRule','nhiMin'].some(key=>(previous[key]??null)!==(row[key]??null))){
   for(const part of ['tax','nhi'])if(row[docKey(part)]?.status==='checked')row[docKey(part)]={...row[docKey(part)],status:'pending'};
  }
  rows=leaseWithholding238.normalize([...rows.filter(item=>item.id!==editingId),row]);
  if(!inRange(row.date)){year.value='';period.value='';clearSelections();}
  closeEditor();render();return rows;
 }
 function openDoc(row,part){
  if((dirtyDoc()||dirtyEditor())&&!window.confirm('有尚未套用的資料，確定捨棄編輯？'))return;
  closeEditor();docId=row.id;docPart=part;const proof=row[docKey(part)];
  doc('Title').textContent=partName(part)+'｜單據核對';
  doc('Expected').textContent=fmtDate(row.date)+' · 給付 '+money(row.amount)+' · 應扣 '+money(leaseWithholding238.calculate(row)[part]);
  doc('Amount').value=format(proof?.amount);doc('Date').value=proof?.date||'';doc('Ref').value=proof?.reference||'';doc('Error').hidden=true;docEditor.hidden=false;docInitial=docSnapshot();docEditor.scrollIntoView({block:'nearest'});doc('Amount').focus();updateBatch();
 }
 function applyDoc(status){
  try{const proof={status,amount:leaseEngine224.amount(doc('Amount').value),date:doc('Date').value,reference:doc('Ref').value};
   rows=leaseWithholding238.normalize(rows.map(row=>row.id===docId?{...row,[docKey(docPart)]:proof}:row));
   closeDoc();render();get('New').focus();
  }catch(error){doc('Error').hidden=false;doc('Error').textContent=error.message;}
 }
 function rowStatus(row,part,due){
  const proof=row[docKey(part)],actual=row[actualKey(part)];
  if(proof?.status==='missing')return statusBadge('缺單','orange');
  if(proof?.status==='checked')return statusBadge(proof.amount===due?'單據相符':'單據差 '+money(proof.amount-due),proof.amount===due?'green':'orange');
  if(due===0&&(!proof||proof.amount===null)&&(actual===null||actual===0))return statusBadge('免扣','gray');
  return statusBadge('待核對','gray');
 }
 function partTable(calculations,part){
  const aKey=actualKey(part),dKey=docKey(part);
  if(!calculations.length)return '<div class="lease-review-empty240">本範圍沒有實際給付；請先新增給付再核對，不會由契約月租自動建立。</div>';
  return `<div class="lease-review-table240" role="table" aria-label="${partName(part)}核對">
   <div class="lease-review-row240 lease-review-column240" role="row"><span role="columnheader"></span><span role="columnheader">給付日／總額</span><span role="columnheader">應扣</span><span role="columnheader">實扣</span><span role="columnheader">單據金額／狀態</span><span role="columnheader">操作</span></div>
   ${calculations.map(({row,tax,nhi})=>{
    const due=part==='tax'?tax:nhi,actual=row[aKey],proof=row[dKey];
    return `<div class="lease-review-row240" role="row" ${part==='tax'?`data-lease-pay-row238="${esc(row.id)}"`:`data-lease-nhi-row240="${esc(row.id)}"`} data-review-row240="${esc(row.id)}">
     <label class="lease-review-select240" role="cell"><input type="checkbox" data-pay-select240="${esc(row.id)}" aria-label="選取${partName(part)} ${esc(fmtDate(row.date))}" ${selected[part].has(row.id)?'checked':''}></label>
     <div role="cell" class="lease-review-date240"><time datetime="${esc(row.date)}">${esc(fmtDate(row.date))}</time><strong>${esc(money(row.amount))}</strong>${row.note?`<small title="${esc(row.note)}">${esc(row.note)}</small>`:''}</div>
     <div role="cell" class="lease-review-number240" data-label240="應扣">${esc(money(due))}</div>
     <div role="cell" class="lease-review-number240" data-label240="實扣">${actual===null?'<small>待核對</small>':`<strong>實扣 ${esc(money(actual))}</strong>${actual!==due?`<small class="text-red">差 ${esc(money(actual-due))}</small>`:''}`}</div>
     <div role="cell" class="lease-review-proof240" data-label240="單據">${proof?.amount!=null?`<strong>${esc(money(proof.amount))}</strong>`:''}${rowStatus(row,part,due)}${proof?.date||proof?.reference?`<small title="${esc([proof.date?fmtDate(proof.date):'',proof.reference].filter(Boolean).join(' · '))}">${esc([proof.date?fmtDate(proof.date):'',proof.reference].filter(Boolean).join(' · '))}</small>`:''}</div>
     <div role="cell" class="lease-review-actions240"><button type="button" class="btn small" data-pay-doc240>單據</button>${part==='tax'?'<button type="button" class="btn small ghost" data-pay-edit238>給付</button><button type="button" class="btn small ghost danger" data-pay-delete238>刪除</button>':''}</div></div>`;
   }).join('')}</div>`;
 }
 function render(){
  const selection=year.value,years=[...new Set([...rows.map(row=>row.date.slice(0,4)),...references.map(row=>row.begin.slice(0,4))])].sort().reverse();
  year.innerHTML='<option value="">全部年度</option>'+years.map(key=>leaseOption224(key,leaseYear224(key),selection)).join('');
  if(initialRange&&years.length){initialRange=false;const current=currentPeriod(),currentYear=String(current?.year||localDate().slice(0,4));year.value=years.includes(currentYear)?currentYear:years[0];if(year.value===currentYear){const p='p'+Number(current?.slot||Math.ceil(Number(localDate().slice(5,7))/2));if(references.some(r=>inRange(r.begin,year.value,p))||rows.some(r=>inRange(r.date,year.value,p)))period.value=p;}}
  const planned=references.filter(row=>inRange(row.begin)),visible=rows.filter(row=>inRange(row.date)).sort((a,b)=>b.date.localeCompare(a.date));
  const calculations=visible.map(row=>({row,...leaseWithholding238.calculate(row)}));
  const rangeLabel=period.selectedOptions[0]?.textContent||'全年';
  get('Summary').innerHTML=`<div class="lease-range-title240"><strong>${esc(year.value?leaseYear224(year.value):'全部年度')} · ${esc(rangeLabel)}</strong><small>依實際給付日期核對</small></div><div class="lease-summary-metrics240"><div><small>契約預計租金</small><strong>${esc(money(planned.reduce((n,r)=>n+r.base,0)))}</strong></div><div><small>實際給付總額</small><strong>${esc(money(visible.reduce((n,r)=>n+r.amount,0)))}</strong></div><div><small>給付筆數</small><strong>${visible.length} 筆</strong></div></div>`;
  $('#leasePayPlan239').innerHTML=planned.length?planned.map(row=>`<div class="lease-plan-row239"><span>${esc(rentMonthLabel234(row))}</span><strong>${esc(money(row.base))}</strong></div>`).join(''):'<div class="empty">此範圍沒有契約月租</div>';
  $('#leasePayPeriods240').innerHTML=['',...Array.from({length:6},(_,i)=>'p'+(i+1))].map(v=>{
   const subset=rows.filter(r=>inRange(r.date,year.value,v)),pending=subset.filter(row=>['tax','nhi'].some(part=>leaseWithholding238.calculate(row)[part]>0&&row[docKey(part)]?.status!=='checked')).length;
   const label=v?((Number(v[1])*2-1)+'–'+Number(v[1])*2+'月'):'全年';
   return `<button class="lease-period-choice240" type="button" data-period240="${v}" aria-pressed="${v===period.value}"><span>${label}</span><small>${subset.length?pending?'待核 '+pending:'已檢視 '+subset.length:'—'}</small></button>`;
  }).join('');
  for(const part of ['tax','nhi']){
   const due=calculations.reduce((n,x)=>n+x[part],0),actual=calculations.reduce((n,x)=>n+(x.row[actualKey(part)]??0),0),pendingActual=visible.filter(r=>r[actualKey(part)]==null&&leaseWithholding238.calculate(r)[part]>0).length;
   const proof=visible.reduce((n,r)=>n+(r[docKey(part)]?.status==='checked'?(r[docKey(part)].amount??0):0),0);
   panel(part).querySelector('[data-review-total240]').innerHTML=`<span>應扣 <b>${esc(money(due))}</b></span><span>實扣已登記 <b>${esc(money(actual))}</b>${pendingActual?`<small>待填 ${pendingActual} 筆</small>`:''}</span><span>已核單據 <b>${esc(money(proof))}</b></span>`;
   lists[part].innerHTML=partTable(calculations,part);
  }
  updateBatch();
 }
 function batch(part,action){
  if(!editor.hidden||!docEditor.hidden)return;
  const ids=new Set([...lists[part].querySelectorAll('[data-pay-select240]:checked')].map(b=>b.dataset.paySelect240));if(!ids.size)return;
  const key=docKey(part),actual=actualKey(part);
  const eligible=rows.filter(r=>ids.has(r.id)&& (action!=='check'||r[key]?.amount!=null));
  if(action==='check'&&!eligible.length){toast('請先逐筆輸入已核實的單據歸屬金額');return;}
  const message={actual:'僅補入'+partName(part)+'的空白實扣金額，須已核實；不更動另一項、不標記已繳納。',check:'確認所選 '+eligible.length+' 筆已填單據金額的紀錄？未填者略過；不代表申報繳納完成。',missing:'將所選標記為缺單，保留曾輸入的金額。',clear:'清除此項所選單據資料？保留實際給付及實扣，另一項不變。'}[action];
  if(!window.confirm(message))return;
  const idSet=new Set(eligible.map(r=>r.id));
  rows=leaseWithholding238.normalize(rows.map(row=>{
   if(!idSet.has(row.id))return row;
   if(action==='actual')return {...row,[actual]:row[actual]??leaseWithholding238.calculate(row)[part]};
   if(action==='clear'){const next={...row};delete next[key];return next;}
   return {...row,[key]:{...(row[key]||{amount:null,date:'',reference:''}),status:action==='check'?'checked':'missing'}};
  }));selected[part].clear();render();
 }
 function changeRange(){clearSelections();render();}
 get('New').onclick=()=>edit();get('Cancel').onclick=()=>{if(dirtyEditor()&&!window.confirm('此筆給付尚未套用，捨棄編輯？'))return;closeEditor();get('New').focus();};
 doc('Cancel').onclick=()=>{if(dirtyDoc()&&!window.confirm('單據尚未套用，捨棄編輯？'))return;closeDoc();get('New').focus();};
 doc('Apply').onclick=()=>applyDoc('pending');doc('Check').onclick=()=>applyDoc('checked');
 editor.oninput=updatePreview;editor.onsubmit=event=>{event.preventDefault();try{collect(true);get('New').focus();}catch(error){get('Error').textContent=error.message;get('Error').hidden=false;get('Error').focus();}};
 get('Import').onchange=event=>{const row=references.find(item=>item.key===event.target.value);if(row){fields.amount.value=format(row.base);updatePreview();}};
 year.onchange=changeRange;period.onchange=changeRange;
 $('#leasePayPeriods240').onclick=event=>{const button=event.target.closest('[data-period240]');if(button){period.value=button.dataset.period240;changeRange();$('#leasePayPeriods240').querySelector('[aria-pressed=true]')?.focus();}};
 for(const part of ['tax','nhi']){
  lists[part].onchange=e=>{const box=e.target.closest('[data-pay-select240]');if(!box)return;if(box.checked)selected[part].add(box.dataset.paySelect240);else selected[part].delete(box.dataset.paySelect240);updateBatch();};
  all[part].onchange=e=>{for(const box of lists[part].querySelectorAll('[data-pay-select240]')){box.checked=e.target.checked;if(box.checked)selected[part].add(box.dataset.paySelect240);else selected[part].delete(box.dataset.paySelect240);}updateBatch();};
  panel(part).addEventListener('click',e=>{const action=e.target.closest('[data-review-action240]');if(action)batch(part,action.dataset.reviewAction240);});
  lists[part].onclick=e=>{const id=e.target.closest('[data-review-row240]')?.dataset.reviewRow240,row=rows.find(r=>r.id===id);if(!row)return;
   if(e.target.closest('[data-pay-doc240]'))openDoc(row,part);
   if(e.target.closest('[data-pay-edit238]'))edit(row);
   if(e.target.closest('[data-pay-delete238]')&&window.confirm('移除此筆給付及兩項核對紀錄？儲存合約後生效。')){rows=rows.filter(r=>r.id!==id);if(editingId===id)closeEditor();if(docId===id)closeDoc();selected.tax.delete(id);selected.nhi.delete(id);render();get('New').focus();}
  };
 }
 return {show(periods){references=periods.flatMap(p=>p.rentRows).filter(r=>r.base!==null&&r.base>0);const value=get('Import').value;get('ImportField').hidden=!references.length;get('Import').innerHTML='<option value="">選擇租金月份</option>'+references.map(r=>leaseOption224(r.key,rentMonthLabel234(r)+' · '+money(r.base),value)).join('');render();},
  snapshot:()=>JSON.stringify([rows,dirtyEditor()?snapshot():'',dirtyDoc()?docSnapshot():'']),collect};
}
