/* VAT 2.48 inner-level batches (inner-batch248-core.js plans the writes):
   1. 租金收付勾選（依月份）: tick one month across all rent contracts in one IndexedDB transaction.
   2. Inside a contract: 每月第 N 日 fills the plan batch editor's dates; 自有租金核對 rows get
      選取 + 「空白實付帶入應付」.
   3. 事務所交辦: 全部勾選／取消 inside one member's steps; 批次勾選步驟 across members.
   4. 帳務欠缺文件／待歸資料 tables: a select-all box for the existing batch buttons. */
(function(){
 const inner=createInnerBatch248();
 const money=value=>value==null?'—':leaseMoney224(value);
 const clientName=id=>{const c=clientById(id);return c?[c.code,c.name].filter(Boolean).join(' · '):'客戶已移除';};
 const monthText=m=>m.slice(0,4)+'/'+m.slice(5,7);
 const residencyText={resident:'境內居住者',nonresident:'非居住者'},nhiText={standard:'一般門檻',exempt:'免扣取',special:'其他門檻'};

 /* ---------- 1. 租金收付勾選（依月份） ---------- */
 function contractsTx(planner){return new Promise((resolve,reject)=>{
  const stores=['contracts','clients','contractCategories'];
  let tr;try{tr=db.transaction(stores,'readwrite');}catch(error){reject(error);return;}
  const reads=stores.map(name=>tr.objectStore(name).getAll());let failure,result,done=false;
  const run=()=>{
   if(done||reads.some(r=>r.readyState!=='done'))return;done=true;
   try{result=planner({rows:reads[0].result,clients:reads[1].result,categories:reads[2].result},nowISO());for(const row of result)tr.objectStore('contracts').put(row);}
   catch(error){failure=error;try{tr.abort();}catch{}}
  };
  for(const r of reads)r.onsuccess=run;
  tr.oncomplete=()=>resolve(result);tr.onabort=()=>reject(failure||tr.error||Error('租金勾選未完成儲存，請重試'));tr.onerror=()=>{};
 });}
 const sections=[
  ['individual','個人房東｜登錄實際給付','每筆為一次已核實的付款，連結到此月租金；與合約內「批量登錄已給付月份」相同。實扣與單據仍待核對。'],
  ['paid','公司出租方／一般租約｜租金已付至','把「租金已付至」改為此月。尚未標記的前幾個月會一併視為已付，請確認。不會新增給付或變更發票。'],
  ['owned','自有據點｜實付＝應付','在此月的租金核對列填入實付金額（預設為應付）。只列實付空白且未由給付核對的月份。']];
 function rowHtml(item,month){
  const r=item.record,id=esc(r.id),title=`<div class="ticks248-name"><strong>${esc(r.title)}</strong><small>${esc(clientName(r.clientId))}${r.rental?.name?' · '+esc(r.rental.name):''}</small></div>`;
  const pick=`<label class="ticks248-pick"><input type="checkbox" class="ticks248-choice" value="${id}" data-kind248="${item.kind}" aria-label="勾選 ${esc(r.title)}"></label>`;
  if(item.kind==='individual'){
   const due=leaseWithholding238.calculate({amount:item.rent,residency:item.residency,nhiRule:item.nhiRule,nhiMin:item.nhiMin});
   return `<div class="ticks248-row" role="row" data-ticks-row248="${id}" data-residency248="${esc(item.residency)}" data-nhi248="${esc(item.nhiRule)}" data-nhimin248="${item.nhiMin??''}">${pick}${title}
    <div data-label248="契約月租">${esc(money(item.rent))}</div>
    <label class="field" data-label248="給付總額（元）"><input class="input" inputmode="decimal" data-ticks-amount248 value="${esc(leaseEngine224.format(item.rent))}" aria-label="${esc(r.title)} 給付總額"></label>
    <div data-label248="身分／健保" data-ticks-payee248><small>${esc(residencyText[item.residency]||item.residency)} · ${esc(nhiText[item.nhiRule]||item.nhiRule)}${item.source==='last'?'（沿用最近一筆）':''}</small><small data-ticks-due248>應扣 ${esc(money(due.tax))}／${esc(money(due.nhi))}</small></div></div>`;
  }
  if(item.kind==='paid')return `<div class="ticks248-row" role="row" data-ticks-row248="${id}">${pick}${title}
    <div data-label248="目前已付至">${item.through?esc(monthText(item.through)):'未填'}</div>
    <div data-label248="勾選後">已付至 ${esc(monthText(month))}<small>${item.months>1?'含 '+esc(monthText(item.from))+' 起 '+item.months+' 個月':'僅此月'}</small></div></div>`;
  return `<div class="ticks248-row" role="row" data-ticks-row248="${id}">${pick}${title}
    <div data-label248="應付">${esc(money(item.due))}</div>
    <label class="field" data-label248="實付（元）"><input class="input" inputmode="decimal" data-ticks-amount248 value="${esc(leaseEngine224.format(item.due))}" aria-label="${esc(r.title)} 實付"></label></div>`;
 }
 function openRentTicks248(month=localDate().slice(0,7)){
  const baselines=clone(contracts220());
  if(!baselines.some(r=>inner.kindOf(r))){toast('尚無租約或自有租金核對');return;}
  const options=()=>({rates:leaseRates224(),today:localDate(),clients:state.clients,categories:customContractTypes220()});
  let view;
  const reset=guardedWorkspaceModal('租金收付勾選（依月份）',`<p class="small muted">選一個月份，勾選已收付的租約後一次儲存；每筆與在合約內操作後按「儲存合約」相同。任何一筆被拒絕時整批不儲存。</p>
   <div class="ticks248-tools"><label class="field">月份<input type="month" class="input" id="ticks248Month" value="${esc(month)}"></label>
    <input id="ticks248Search" class="input" type="search" placeholder="搜尋合約、客戶或出租方" aria-label="搜尋合約、客戶或出租方"><output id="ticks248Count" role="status"></output></div>
   <div id="ticks248Body"></div>`,async()=>{
   const m=$('#ticks248Month').value,picked=$$('.ticks248-choice:checked');
   if(!picked.length)throw Error('請至少勾選一筆');
   const date=$('#ticks248Date')?.value||'',res=$('#ticks248Res')?.value||'last',nhi=$('#ticks248Nhi')?.value||'last';
   const items=picked.map(box=>{
    const row=box.closest('[data-ticks-row248]'),kind=box.dataset.kind248,input=row.querySelector('[data-ticks-amount248]'),title=row.querySelector('strong').textContent;
    let amount;
    if(input){try{amount=leaseEngine224.amount(input.value);}catch(error){input.setAttribute('aria-invalid','true');input.focus();throw Error(title+'：'+error.message);}
     if(amount===null){input.setAttribute('aria-invalid','true');input.focus();throw Error(title+'：請填寫金額');}}
    const item={contractId:box.value,kind,amount};
    if(kind==='individual'){
     const nhiRule=nhi==='last'?row.dataset.nhi248:nhi;
     Object.assign(item,{paymentId:uid('leasepay'),residency:res==='last'?row.dataset.residency248:res,nhiRule,nhiMin:nhiRule==='special'&&nhi==='last'?Number(row.dataset.nhimin248):null});
    }
    return item;
   });
   const people=items.filter(i=>i.kind==='individual').length;
   if(people&&(!date||date<leaseWithholding238.minDate)){$('#ticks248Date').focus();throw Error('請填寫 '+leaseWithholding238.minDate.slice(0,4)+' 年起的實際給付日');}
   const wide=items.filter(i=>i.kind==='paid'&&Number(view.paid.find(x=>x.record.id===i.contractId)?.months)>1).length;
   const lines=[people&&`已核實這 ${people} 筆為各自獨立的實際給付？僅登錄給付，尚未核對所得稅或健保單據。`,wide&&`${wide} 筆租約的「租金已付至」會一併涵蓋之前未標記的月份。`].filter(Boolean);
   if(lines.length&&!window.confirm(lines.join('\n')))throw Error('已取消，尚未儲存');
   const saved=await contractsTx(({rows,clients,categories},at)=>inner.plan({rows,clients,categories,baselines,month:m,date,items,at,rates:leaseRates224(),today:localDate()}));
   await loadAll();
   if($('#calendarDrawer')?.classList.contains('show'))openCalendarDrawer(state.calendarSelectedDate);
   toast(`已儲存 ${monthText(m)} 租金勾選 ${saved.length} 筆合約`);
  },'ticks248Error');
  function draw(){
   const m=$('#ticks248Month').value;
   if(!/^\d{4}-\d{2}$/.test(m)){$('#ticks248Body').innerHTML='<p class="empty">請選擇月份</p>';update();return;}
   view=inner.overview(baselines.slice().sort((a,b)=>compareClient243(clientById(a.clientId)?.code||'',clientById(b.clientId)?.code||'')||a.title.localeCompare(b.title,'zh-Hant')),m,options());
   const body=sections.map(([kind,title,help])=>{
    const list=view[kind];if(!list.length)return '';
    const extra=kind==='individual'?`<div class="ticks248-shared"><label class="field">實際給付日（套用至勾選列）<input type="date" class="input" id="ticks248Date" min="${leaseWithholding238.minDate}"></label>
     <label class="field">所得人身分<select class="select" id="ticks248Res"><option value="last">沿用各租約最近一筆</option><option value="resident">境內居住者 · 10%</option><option value="nonresident">非居住者 · 20%</option></select></label>
     <label class="field">健保條件<select class="select" id="ticks248Nhi"><option value="last">沿用各租約最近一筆</option><option value="standard">一般門檻</option><option value="exempt">符合免扣取規定</option></select></label></div>`:'';
    return `<section class="ticks248-section" data-ticks248="${kind}" aria-labelledby="ticks248-${kind}"><header><h4 id="ticks248-${kind}">${esc(title)} <small>${list.length} 筆</small></h4><p class="small muted">${esc(help)}</p></header>${extra}
     <label class="ticks248-all"><input type="checkbox" data-ticks-all248="${kind}"> 全選顯示中的${kind==='owned'?'據點':'租約'}</label>
     <div class="ticks248-table" role="table" aria-label="${esc(title)}">${list.map(item=>rowHtml(item,m)).join('')}</div></section>`;
   }).join('');
   const note=(rows,titleText)=>rows.length?`<details class="ticks248-more"><summary>${titleText} ${rows.length} 筆</summary><ul>${rows.map(x=>`<li data-ticks-skip248="${esc(x.record.id)}"><strong>${esc(x.record.title)}</strong> · ${esc(clientName(x.record.clientId))}：${esc(x.reason)}</li>`).join('')}</ul></details>`:'';
   $('#ticks248Body').innerHTML=(body||`<p class="empty">${esc(monthText(m))} 沒有待勾選的租金</p>`)+note(view.skipped,'需在合約內逐筆處理')+note(view.done,'此月已完成');
   update();
  }
  function update(){
   const q=$('#ticks248Search').value.trim().toLowerCase();let picked=0,total=0;
   for(const row of $$('[data-ticks-row248]')){row.hidden=!!q&&!row.textContent.toLowerCase().includes(q);total++;if(row.querySelector('.ticks248-choice').checked)picked++;}
   for(const all of $$('[data-ticks-all248]')){
    const boxes=$$(`.ticks248-choice[data-kind248="${all.dataset.ticksAll248}"]`).filter(b=>!b.closest('[data-ticks-row248]').hidden),n=boxes.filter(b=>b.checked).length;
    all.disabled=!boxes.length;all.checked=!!boxes.length&&n===boxes.length;all.indeterminate=n>0&&n<boxes.length;
   }
   $('#ticks248Count').textContent=`已勾選 ${picked} / ${total} 筆`;
  }
  function refreshDue(row){
   const out=row.querySelector('[data-ticks-due248]');if(!out)return;
   const res=$('#ticks248Res').value,nhi=$('#ticks248Nhi').value,nhiRule=nhi==='last'?row.dataset.nhi248:nhi;
   try{const amount=leaseEngine224.amount(row.querySelector('[data-ticks-amount248]').value);
    if(!(amount>0))throw 0;
    const due=leaseWithholding238.calculate({amount,residency:res==='last'?row.dataset.residency248:res,nhiRule,nhiMin:nhiRule==='special'?Number(row.dataset.nhimin248):null});
    out.textContent='應扣 '+money(due.tax)+'／'+money(due.nhi);}catch{out.textContent='應扣 —';}
  }
  const body=$('#ticks248Body');
  $('#ticks248Month').onchange=()=>draw();
  $('#ticks248Search').oninput=update;
  body.addEventListener('change',event=>{
   const all=event.target.closest('[data-ticks-all248]');
   if(all){for(const b of $$(`.ticks248-choice[data-kind248="${all.dataset.ticksAll248}"]`))if(!b.closest('[data-ticks-row248]').hidden)b.checked=all.checked;}
   if(event.target.matches('#ticks248Res,#ticks248Nhi'))for(const row of $$('[data-ticks248="individual"] [data-ticks-row248]'))refreshDue(row);
   update();
  });
  body.addEventListener('input',event=>{
   const input=event.target.closest('[data-ticks-amount248]');if(!input)return;
   input.removeAttribute('aria-invalid');const row=input.closest('[data-ticks-row248]');row.querySelector('.ticks248-choice').checked=true;refreshDue(row);update();
  });
  draw();reset();
  $('#modalRoot .modal').classList.add('ticks248-modal');
  const save=$('#modalRoot .modal-foot button:last-child');save.textContent='儲存勾選';
 }
 window.openRentTicks248=openRentTicks248;
 const mountBefore=mountContracts220;
 mountContracts220=function(){
  const result=mountBefore.apply(this,arguments);
  const list=$('#contractBatchMenu247 .batch247-menu-list');
  if(list&&!$('#contractRentTicks248')){
   list.insertAdjacentHTML('afterbegin','<button type="button" class="btn ghost" role="menuitem" id="contractRentTicks248" title="選一個月份，一次勾選多筆租約的租金收付">租金收付勾選（依月份）</button>');
   $('#contractRentTicks248').onclick=()=>{const menu=$('#contractBatchMenu247');if(menu)menu.open=false;openRentTicks248();};
  }
  return result;
 };

 /* ---------- 2a. Plan batch editor: 每月第 N 日 ---------- */
 const planBefore=individualLeaseReview238;
 individualLeaseReview238=function(){
  return planBefore.apply(this,arguments).replace('<div id="leasePlanEditorRows242"></div>',`<div class="plan-fill248"><label class="field">每月第<input type="number" class="input" id="leasePlanDay248" min="1" max="31" step="1" inputmode="numeric" aria-label="每月第幾日"> 日</label><button type="button" class="btn small" id="leasePlanFill248">填入各月給付日</button><small>只代填日期，請依實際付款日修正；月底不足時取該月最後一日。</small></div><div id="leasePlanEditorRows242"></div>`);
 };
 document.addEventListener('click',event=>{
  if(!event.target.closest('#leasePlanFill248'))return;
  const day=Number($('#leasePlanDay248').value);
  if(!Number.isInteger(day)||day<1||day>31){toast('請輸入 1 至 31 日');$('#leasePlanDay248').focus();return;}
  let n=0;
  for(const entry of $$('#leasePlanEditorRows242 [data-plan-entry242]')){
   const input=entry.querySelector('[data-plan-date242]'),value=inner.dayOfMonth(entry.dataset.planEntry242,day);
   if(value&&input){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));n++;}
  }
  toast(n?`已填入 ${n} 個月份的給付日，請確認後套用`:'沒有可填入的月份');
 });

 /* ---------- 2b. 自有租金核對: 選取 + 空白實付帶入應付 ---------- */
 const ownedBefore=mountOwnedRent244;
 mountOwnedRent244=function(draft){
  const api=ownedBefore.apply(this,arguments);
  let payments=draft?.leasePayments||[];
  const reconcile=api.reconcile;
  api.reconcile=function(rows){payments=rows||[];return reconcile.apply(this,arguments);};
  const list=$('#rentRows244');if(!list||$('#ownedBatch248'))return api;
  const bar=vatElement214('div','owned-batch248');bar.id='ownedBatch248';
  bar.innerHTML=`<label><input type="checkbox" id="ownedAll248"> 全選月份</label><button type="button" class="btn small" id="ownedFill248" disabled>空白實付帶入應付</button><small id="ownedCount248" role="status"></small>`;
  list.before(bar);
  const rows=()=>[...list.querySelectorAll('.rent-row244')];
  const decorate=()=>{for(const row of rows())if(!row.querySelector('.owned-pick248')){const label=vatElement214('label','owned-pick248');label.innerHTML='<input type="checkbox" aria-label="選取此月"> 選取';row.append(label);}sync();};
  function sync(){
   const boxes=rows().map(r=>r.querySelector('.owned-pick248 input')).filter(Boolean),n=boxes.filter(b=>b.checked).length,all=$('#ownedAll248');
   all.disabled=!boxes.length;all.checked=!!boxes.length&&n===boxes.length;all.indeterminate=n>0&&n<boxes.length;
   $('#ownedFill248').disabled=!n;$('#ownedCount248').textContent=n?'已選 '+n+' 月':'';
  }
  new MutationObserver(decorate).observe(list,{childList:true});
  list.addEventListener('change',event=>{if(event.target.closest('.owned-pick248'))sync();});
  $('#ownedAll248').onchange=event=>{for(const row of rows())row.querySelector('.owned-pick248 input').checked=event.target.checked;sync();};
  $('#ownedFill248').onclick=()=>{
   let filled=0,skipped=0;
   for(const row of rows()){
    if(!row.querySelector('.owned-pick248 input')?.checked)continue;
    const month=row.querySelector('[type=month]').value,due=row.querySelector('.due244').value.trim(),paid=row.querySelector('.paid244');
    let linked=null;
    try{linked=ownedPaid245({month,due:null,paid:null},payments);}catch{}
    if(paid.value.trim()||!due||linked!==null){skipped++;continue;}
    paid.value=due;row.dispatchEvent(new Event('input',{bubbles:true}));filled++;
   }
   toast(`已帶入 ${filled} 月實付${skipped?`；${skipped} 月已有實付、已由給付核對或未填應付，未變更`:''}。儲存合約後生效`);
  };
  decorate();
  return api;
 };

 /* ---------- 3. 事務所交辦 ---------- */
 const stepsBefore=editSteps244;
 editSteps244=function(row,m,name){
  const result=stepsBefore.apply(this,arguments);
  const steps=$('#steps244');
  if(steps&&!$('#stepsBar248')){
   const bar=vatElement214('div','bar244 steps-bar248');bar.id='stepsBar248';
   bar.innerHTML='<button type="button" class="btn small" id="stepsAll248">全部勾選完成</button><button type="button" class="btn small ghost" id="stepsNone248">全部取消勾選</button>';
   steps.before(bar);
   const set=done=>{for(const box of $$('#steps244 .step244 > input[type=checkbox]'))box.checked=done;};
   $('#stepsAll248').onclick=()=>set(true);$('#stepsNone248').onclick=()=>set(false);
  }
  return result;
 };
 function openOfficeTicks248(row){
  const texts=inner.officeStepTexts(row);
  if(!texts.length){toast('此交辦尚無步驟，請先用「批次更新進度」新增步驟');return;}
  const clients=new Map(state.clients.map(c=>[c.id,c]));
  const reset=guardedWorkspaceModal('批次勾選交辦步驟',`<strong>${esc(row.title)}</strong>
   <div class="form-grid two"><label class="field">步驟<select id="officeTickText248" class="select">${texts.map(t=>`<option value="${esc(t.text)}">${esc(t.text)}（已完成 ${t.done} / ${t.members} 家）</option>`).join('')}</select></label>
   <label class="field">勾選為<select id="officeTickDone248" class="select"><option value="1">已完成</option><option value="0">未完成</option></select></label></div>
   <p class="small muted">只列出有此步驟的客戶，預設勾選狀態不同者；不變更交辦狀態，也不新增步驟。</p><div id="officeTickPicker248"></div>`,async()=>{
   const result=inner.officeSteps(row,pickedIds244(),$('#officeTickText248').value,$('#officeTickDone248').value==='1');
   if(!result.changed)throw Error('所選客戶的此步驟都已是此狀態，沒有需要更新的內容');
   await writeOffice244(row,{...row,members:result.members});
   toast(`已更新 ${result.changed} 位客戶的步驟${result.already?`；${result.already} 位原本已是此狀態`:''}`);
  },'officeError244');
  function drawPicker(){
   const text=$('#officeTickText248').value,done=$('#officeTickDone248').value==='1';
   const people=row.members.filter(m=>m.steps.some(s=>s.text===text)).map(m=>{
    const c=clients.get(m.clientId),isDone=m.steps.filter(s=>s.text===text).every(s=>s.done);
    return {id:m.clientId,name:`${c?.name||'已移除客戶'}（${isDone?'已完成':'未完成'}）`,code:c?.code||'',pick:isDone!==done};
   });
   $('#officeTickPicker248').innerHTML=clientPicker244(people,people.filter(p=>p.pick).map(p=>p.id));
   wirePicker244();
  }
  $('#officeTickText248').onchange=drawPicker;$('#officeTickDone248').onchange=drawPicker;
  drawPicker();reset();
 }
 window.openOfficeTicks248=openOfficeTicks248;
 const officeBefore=renderOffice244;
 renderOffice244=function(){
  officeBefore.apply(this,arguments);
  const anchor=$('#batchOffice246')||$('#editOffice244'),row=(state.officeRequests||[]).find(r=>r.id===officeView244.id);
  if(!anchor||!row||$('#officeTicks248'))return;
  const button=vatElement214('button','btn','批次勾選步驟');button.type='button';button.id='officeTicks248';
  button.onclick=()=>openOfficeTicks248((state.officeRequests||[]).find(r=>r.id===officeView244.id)||row);anchor.after(button);
 };

 /* ---------- 4. 帳務文件表：全選 ---------- */
 const docRowsBefore=accountingDocRows;
 accountingDocRows=function(items,kind,originPcId=''){
  const html=docRowsBefore.apply(this,arguments);
  if(originPcId||!items?.length)return html;
  // The first header cell (above the row boxes) gets the select-all box; disabled rows keep it disabled.
  const locked=/class="acct-row-check"[^>]*\sdisabled/.test(html);
  return html.replace(/<th([^>]*)style="width:38px"><\/th>/,(_,attrs)=>`<th${attrs}style="width:38px"><input type="checkbox" class="acct-all248" data-kind="${esc(kind)}" aria-label="全選${kind==='missing'?'欠缺文件':'待歸資料'}" ${locked?'disabled':''}></th>`);
 };
 document.addEventListener('change',event=>{
  const table=event.target.closest('.accounting-doc-table');if(!table)return;
  const all=table.querySelector('.acct-all248');if(!all)return;
  const boxes=[...table.querySelectorAll('.acct-row-check:not([data-origin-pc])')];
  // Each row box gets its own change event so the existing 已選 N 筆 / batch buttons update.
  if(event.target===all)for(const box of boxes)if(!box.disabled&&box.checked!==all.checked){box.checked=all.checked;box.dispatchEvent(new Event('change',{bubbles:true}));}
  const n=boxes.filter(b=>b.checked).length;all.checked=!!boxes.length&&n===boxes.length;all.indeterminate=n>0&&n<boxes.length;
 });
})();
