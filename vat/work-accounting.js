/* Work step 5 has one period, one customer selection and one set of filters. */
function workMissingBadge245(pc){
 const count=accPendingDocs(pc).length;
 return count?`<span class="badge b-orange missing245">待補 ${count} 件</span>`:'';
}
function clearAccounting245(){
 state.workFilters=[];state.workQuick229='';state.accountDoc245='';$('#workSearch').value='';
}
function openAccounting245(id,panel){
 const pc=pcForPeriod().find(p=>p.id===id);
 if(!pc){toast('找不到該期客戶');return;}
 clearAccounting245();
 state.selectedPCId=pc.id;state.workTab='main';state.workFocusSection='accounting';
 state.accountingPCId=id;state.accountingFocus=panel;renderPeriods();switchView('work');
}
function accountDocOptions245(pcs,selected=''){
 const counts=new Map();
 for(const pc of pcs){
  for(const name of new Set(accPendingDocs(pc).map(row=>row.name).filter(Boolean)))counts.set(name,(counts.get(name)||0)+1);
 }
 if(selected&&!counts.has(selected))counts.set(selected,0);
 return '<option value="">全部待補文件</option>'+[...counts].sort(([a],[b])=>a.localeCompare(b,'zh-Hant')).map(([name,count])=>
  `<option value="${esc(name)}" ${name===selected?'selected':''}>${esc(name)}（${count} 家）</option>`).join('');
}
function renderAccountingTools245(){
 const tools=$('#accountTools245'),pcs=pcForPeriod(),p=currentPeriod(),doc=$('#accountDoc245');
 const locked=!p||p.status==='已結束'&&!p.unlocked;
 const filter={status:state.workQuick229};
 renderRecordStatusFilters227($('#accountingStats'),[
  ['done','帳務完成','green'],['open','帳務未完成','gray'],['missing','待補文件','orange'],['return','待歸資料','blue']
 ].map(([id,label,tone])=>[id,label,pcs.filter(pc=>workQuickMatch229(pc,id)).length+' 家',tone]),filter,'',()=>{
  state.workQuick229=filter.status;state.accountDoc245='';
  state.accountingFocus=({done:'complete',open:'complete',missing:'missing',return:'return'})[filter.status]||null;
  renderWork();
 });
 doc.innerHTML=accountDocOptions245(pcs,state.accountDoc245);
 doc.onchange=()=>{
  state.accountDoc245=doc.value;state.workQuick229=doc.value?'missing':'';
  state.accountingFocus='missing';renderWork();
 };
 $('#accountClear245').onclick=()=>{clearAccounting245();renderWork();};
 for(const [selector,kind] of [['#accountingBatchMissingBtn','missing'],['#accountingBatchReturnBtn','return']]){
  const btn=$(selector);btn.disabled=locked||!pcs.length;
  btn.onclick=()=>openAccountingCrossClientAdd(kind);
 }
 $('#accountingReviewBanner218')?.remove();
 const reviews=accountingLinkReviews218().filter(r=>r.items.some(item=>item.periodId===state.periodId));
 if(reviews.length){
  const banner=vatElement214('div','notice warn',reviews.length+' 項跨期狀態需要核對 ');
  banner.id='accountingReviewBanner218';
  const button=vatElement214('button','btn small','核對跨期狀態');
  button.onclick=()=>openAccountingLinkReview218({periodId:state.periodId});banner.append(button);tools.append(banner);
 }
}
function alignAccounting244(){
 const active=state.workTab==='main'&&state.workFocusSection==='accounting'&&!!currentPeriod();
 $('#accountTools245').hidden=!active;
 $('#workFooter217')?.classList.toggle('hidden',active);
 if(!active||state.view!=='work')return;
 const host=$('#accountHost244');
 if(!host||!host.dataset.mounted245){
  renderAccountingTools245();
  if(!host)return;
  host.dataset.mounted245='1';
  if(state.accountingPCId!==state.selectedPCId){
   const filtered={done:'complete',open:'complete',return:'return',missing:'missing'};
   state.accountingFocus=filtered[state.workQuick229]||(accPendingDocs(currentPC()).length?'missing':null);
  }
  state.accountingPCId=state.selectedPCId;
  renderAccountingDetail();
 }
}
function renderAccounting(){
 if(state.view!=='work'||state.workTab!=='main'||state.workFocusSection!=='accounting')return;
 state.accountingPCId=state.selectedPCId;
 if($('#accountHost244'))renderAccountingDetail();
}
function wireBatchPicker245(pcs){
 const search=$('#acctSearch245'),doc=$('#acctDoc245'),mode=$('#acctFilter245'),all=$('#acctAll245');
 const choices=$$('.acct-batch-client'),work=new Set(filteredWorkPCs().map(row=>row.id));
 const rows=choices.map((el,i)=>{
  const pc=pcs[i],names=new Set(accPendingDocs(pc).map(row=>row.name));
  if(names.size)el.nextElementSibling.append(vatElement214('small','batch-docs245',[...names].join('、')));
  return {el,pc,names,tokens:[pc.snapshot?.code,pc.snapshot?.name,...names].join(' ').toLowerCase()};
 });
 doc.innerHTML=accountDocOptions245(pcs);
 const draw=()=>{
  const q=search.value.trim().toLowerCase();
  let total=0,shown=0,selected=0;
  for(const {el,pc,names,tokens} of rows){
   const visible=tokens.includes(q)&&(!doc.value||names.has(doc.value))&&
    (!mode.value|| (mode.value==='selected'?el.checked:mode.value==='work'?work.has(pc.id):mode.value==='clear'?!names.size:workQuickMatch229(pc,mode.value)));
   el.parentElement.hidden=!visible;
   if(el.checked)total++;
   if(visible){shown++;if(el.checked)selected++;}
  }
  $('#acctCount245').textContent=`顯示 ${shown} 家 · 共選 ${total} 家${total>selected?'（含篩選外 '+(total-selected)+' 家）':''}`;
  all.checked=shown>0&&selected===shown;all.disabled=!shown;all.indeterminate=selected>0&&selected<shown;
  $('#acctEmpty245').hidden=shown>0;
 };
 all.onchange=()=>{for(const el of choices)if(!el.parentElement.hidden)el.checked=all.checked;draw();};
 search.oninput=mode.onchange=doc.onchange=$('#acctChoices245').onchange=draw;
 $('#acctClear245').onclick=()=>{for(const el of choices)el.checked=false;draw();};
 draw();
}
