/* VAT 2.48: 批次續約. Each picked contract is renewed exactly as its own 續約 button would
   (contract-renew248-core.js mirrors openContract220 + writeContract220 with renewalFrom), all in one
   IndexedDB transaction: one refusal writes nothing. */
(function(){
 const renew=createContractRenew248();
 const money=value=>value==null?'':leaseMoney224(value);
 const clientName=id=>{const c=clientById(id);return c?[c.code,c.name].filter(Boolean).join(' · '):'客戶已移除';};
 function renewTx(planner){return new Promise((resolve,reject)=>{
  const stores=['contracts','clients','contractCategories'];
  let tr;try{tr=db.transaction(stores,'readwrite');}catch(error){reject(error);return;}
  const reads=stores.map(name=>tr.objectStore(name).getAll());let failure,result,done=false;
  const run=()=>{
   if(done||reads.some(r=>r.readyState!=='done'))return;done=true;
   try{
    result=planner({rows:reads[0].result,clients:reads[1].result,categories:reads[2].result},nowISO());
    for(const row of result)tr.objectStore('contracts').put(row);
   }catch(error){failure=error;try{tr.abort();}catch{}}
  };
  for(const r of reads)r.onsuccess=run;
  tr.oncomplete=()=>resolve(result);tr.onabort=()=>reject(failure||tr.error||Error('續約未完成儲存，請重試'));tr.onerror=()=>{};
 });}
 const dueish=row=>['upcoming','expired'].includes(contractEngine220.status(row,localDate(),false));
 function openBatchRenew248(){
  const baselines=clone(contracts220());
  if(!baselines.length){toast('尚無合約');return;}
  const data={rows:baselines,clients:state.clients,categories:customContractTypes220()};
  const candidates=[],skipped=[],counts={};
  for(const row of baselines.slice().sort((a,b)=>compareClient243(clientById(a.clientId)?.code||'',clientById(b.clientId)?.code||'')||a.endDate.localeCompare(b.endDate))){
   const reason=renew.skipReason(row,data);
   if(!reason){candidates.push(row);continue;}
   if(reason.startsWith('已續約')||reason.startsWith('自有')){counts[reason]=(counts[reason]||0)+1;continue;}
   skipped.push({row,reason});
  }
  if(!candidates.length&&!skipped.length){toast('沒有可續約的合約');return;}
  const anyDue=candidates.some(dueish);
  const line=row=>{
   const length=renew.termLength(row),start=contractEngine220.shiftDay(row.endDate,1),rent=renew.defaultRent(row);
   return `<div class="renew248-row" role="row" data-renew-row248="${esc(row.id)}" data-due248="${dueish(row)?'1':''}">
    <label role="cell"><input type="checkbox" class="renew248-pick" value="${esc(row.id)}" aria-label="續約 ${esc(row.title)}"></label>
    <div role="cell" class="renew248-name"><strong>${esc(row.title)}</strong><small>${esc(clientName(row.clientId))} · ${esc(contractTypeName220(row.categoryId))}${row.closed?' · 已結案':''}</small>
     <small>上期 ${row.startDate?esc(fmtDate(row.startDate))+'–':''}${esc(fmtDate(row.endDate))}（${esc(renew.lengthLabel(length))}）</small></div>
    <div role="cell" data-label248="新約開始"><time datetime="${esc(start)}">${esc(fmtDate(start))}</time></div>
    <label role="cell" class="field" data-label248="新約到期日"><input type="date" class="input" data-renew-end248 min="${esc(start)}" aria-label="${esc(row.title)} 新約到期日"></label>
    <label role="cell" class="field" data-label248="月租（元）"><input class="input" inputmode="decimal" data-renew-rent248 value="${esc(leaseEngine224.format(rent))}" data-default248="${esc(leaseEngine224.format(rent))}" placeholder="${row.lease?'未設定':'無月租紀錄'}" aria-label="${esc(row.title)} 月租"></label>
   </div>`;
  };
  const notes=Object.entries(counts).map(([k,n])=>`${k.split('，')[0]} ${n} 筆`).join('、');
  const reset=guardedWorkspaceModal('批次續約',`<p class="small muted">每筆與合約上的「續約」相同：新約自上期到期日次日開始，沿用客戶、類別、出租方、到期提醒、待辦、月租基準與押金；備註不帶入，上期改為「已續約」。上期有調租、多月一次發票或每月分多次給付的合約請逐筆續約。</p>
   <div class="renew248-defaults">
    <label class="field">續約期限（套用至所有列）<select id="renew248Term" class="select"><option value="same">與上期同長度</option><option value="1">1 年</option><option value="2">2 年</option><option value="3">3 年</option></select></label>
    <button type="button" class="btn small" id="renew248Rent">月租恢復沿用上期</button>
    <label class="field">顯示<select id="renew248Filter" class="select"><option value="due" ${anyDue?'selected':''}>即將到期與已到期</option><option value="all" ${anyDue?'':'selected'}>全部可續約</option></select></label>
    <input id="renew248Search" class="input" type="search" placeholder="搜尋合約或客戶" aria-label="搜尋合約或客戶">
   </div>
   <div class="renew248-tools"><label><input type="checkbox" id="renew248All"> 全選顯示中的合約</label><small id="renew248Count" role="status"></small></div>
   <div class="renew248-table" role="table" aria-label="批次續約">
    <div class="renew248-row renew248-head" role="row" aria-hidden="true"><span></span><span>合約</span><span>新約開始</span><span>新約到期日</span><span>月租（元）</span></div>
    ${candidates.map(line).join('')}
    <p class="empty" id="renew248Empty" hidden>沒有符合條件的合約</p>
   </div>
   ${skipped.length?`<details class="renew248-skipped"><summary>未列入 ${skipped.length} 筆（需逐筆處理）</summary><ul>${skipped.map(({row,reason})=>`<li data-renew-skip248="${esc(row.id)}"><strong>${esc(row.title)}</strong> · ${esc(clientName(row.clientId))}：${esc(reason)}</li>`).join('')}</ul></details>`:''}
   ${notes?`<p class="small muted">另有 ${esc(notes)}，不需續約。</p>`:''}`,async()=>{
   const picked=$$('.renew248-pick:checked').map(box=>box.closest('[data-renew-row248]'));
   if(!picked.length)throw Error('請至少勾選一筆合約');
   const items=picked.map(rowNode=>({sourceId:rowNode.dataset.renewRow248,id:uid('contract'),
    endDate:rowNode.querySelector('[data-renew-end248]').value,rentText:rowNode.querySelector('[data-renew-rent248]').value}));
   const saved=await renewTx(({rows,clients,categories},at)=>renew.plan({rows,clients,categories,baselines,items,at}));
   if(state.view==='contracts')revealSavedContracts237(saved,{focusClient:new Set(saved.map(r=>r.clientId)).size===1});
   await loadAll();
   if($('#calendarDrawer')?.classList.contains('show'))openCalendarDrawer(state.calendarSelectedDate);
   toast(`已續約 ${saved.length} 筆合約`);
  },'renewBatchError248');
  const rowsAll=()=>$$('[data-renew-row248]');
  const fillEnds=()=>{const mode=$('#renew248Term').value;for(const node of rowsAll()){const row=baselines.find(r=>r.id===node.dataset.renewRow248);node.querySelector('[data-renew-end248]').value=renew.defaultEnd(row,mode);}};
  function update(){
   const q=$('#renew248Search').value.trim().toLowerCase(),due=$('#renew248Filter').value==='due';let shown=0,checked=0,picked=0;
   for(const node of rowsAll()){
    const box=node.querySelector('.renew248-pick');
    node.hidden=(due&&!node.dataset.due248&&!box.checked)||(!!q&&!node.textContent.toLowerCase().includes(q));
    if(box.checked)picked++;
    if(!node.hidden){shown++;if(box.checked)checked++;}
   }
   const all=$('#renew248All');all.disabled=!shown;all.checked=!!shown&&checked===shown;all.indeterminate=checked>0&&checked<shown;
   $('#renew248Empty').hidden=!!shown;
   $('#renew248Count').textContent=`已選 ${picked} / ${candidates.length} 筆`;
  }
  $('#renew248Term').onchange=()=>{fillEnds();};
  $('#renew248Rent').onclick=()=>{for(const input of $$('[data-renew-rent248]'))input.value=input.dataset.default248;};
  $('#renew248Filter').onchange=update;$('#renew248Search').oninput=update;
  $('#renew248All').onchange=event=>{for(const node of rowsAll())if(!node.hidden)node.querySelector('.renew248-pick').checked=event.target.checked;update();};
  $('.renew248-table').addEventListener('change',event=>{if(event.target.matches('.renew248-pick'))update();});
  fillEnds();update();reset();
  const save=$('#modalRoot .modal-foot button:last-child');save.textContent='確認續約';
  $('#modalRoot .modal').classList.add('renew248-modal');
 }
 window.openBatchRenew248=openBatchRenew248;
 const mountBefore248=mountContracts220;
 mountContracts220=function(){
  const result=mountBefore248.apply(this,arguments);
  const list=$('#contractBatchMenu247 .batch247-menu-list');
  if(list&&!$('#contractRenewBatch248')){
   list.insertAdjacentHTML('afterbegin','<button type="button" class="btn ghost" role="menuitem" id="contractRenewBatch248" title="勾選多筆合約，一次續約">批次續約</button>');
   $('#contractRenewBatch248').onclick=()=>{const menu=$('#contractBatchMenu247');if(menu)menu.open=false;openBatchRenew248();};
  }
  return result;
 };
})();
