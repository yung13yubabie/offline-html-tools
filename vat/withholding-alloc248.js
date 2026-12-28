/* VAT 2.48: 一張單據分配到多筆給付 inside one individual-lessor contract's 逐期扣繳核對.
   The allocation edits the same in-memory payment rows as the per-row 單據 editor and is written
   with the contract (one writeContract220 save), exactly like applyDoc. Only within one contract:
   payments of other contracts (another 據點 of the same lessor) are not reachable from here. */
(function(){
 const alloc=createWithholdingAlloc248();
 const money=value=>value==null?'—':leaseMoney224(value);
 const format=value=>leaseEngine224.format(value);
 const kindLabel={tax:'租賃所得扣繳繳款書',nhi:'二代健保補充保費繳款單'};
 const statusLabel={pending:'待核對',checked:'已核對',missing:'缺單'};
 function section(){
  return `<section id="leaseAlloc248" class="lease-document-editor240 lease-alloc248" hidden aria-labelledby="leaseAllocTitle248">
   <h4 id="leaseAllocTitle248">一張單據分配到多筆給付</h4>
   <p class="small muted">一張繳款書或繳款單涵蓋多筆給付時使用：總額、日期與編號只填一次，勾選涵蓋的給付後依各筆應扣預填，可逐筆修改；合計須等於單據總額才可套用。僅限本合約，儲存合約後生效。</p>
   <div class="lease-document-fields240">
    <label class="field">單據種類<select id="leaseAllocPart248" class="select">${Object.entries(kindLabel).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>
    <label class="field">單據總額（元）<input id="leaseAllocTotal248" class="input" inputmode="decimal" autocomplete="off"></label>
    <label class="field">單據日期（選填）<input id="leaseAllocDate248" class="input" type="date"></label>
    <label class="field">單據編號／備註（選填）<input id="leaseAllocRef248" class="input" maxlength="120"></label>
   </div>
   <div class="lease-alloc-tools248">
    <label><input type="checkbox" id="leaseAllocAll248"> 全選可分配</label>
    <label><input type="checkbox" id="leaseAllocReplace248"> 取代既有單據</label>
    <button type="button" class="btn small" id="leaseAllocDefault248">依應扣重新預填</button>
    <button type="button" class="btn small" id="leaseAllocSettle248">差額併入最後一筆</button>
   </div>
   <div id="leaseAllocRows248" class="lease-alloc-rows248" role="table" aria-label="單據分配"></div>
   <p id="leaseAllocSummary248" class="lease-alloc-summary248" role="status" aria-live="polite"></p>
   <p class="notice warn" id="leaseAllocError248" role="alert" tabindex="-1" hidden></p>
   <div class="lease-document-actions240"><button class="btn ghost" id="leaseAllocCancel248" type="button">取消</button><button class="btn" id="leaseAllocPending248" type="button">套用待核對</button><button class="btn primary" id="leaseAllocCheck248" type="button">確認單據</button></div>
  </section>`;
 }
 function attach(api){
  const root=$('#leaseIndividualReview238'),host=api?.host248;
  if(!root||!host||$('#leaseAlloc248'))return api;
  $('#leaseDocumentEditor240').insertAdjacentHTML('afterend',section());
  for(const part of ['tax','nhi']){
   const buttons=root.querySelector(`[data-review-part240="${part}"] .lease-review-buttons240`);
   buttons?.insertAdjacentHTML('afterbegin',`<button class="btn small" type="button" data-alloc248="${part}" title="一張單據涵蓋多筆給付時，一次分配">一張單據分配</button>`);
  }
  const box=$('#leaseAlloc248'),list=$('#leaseAllocRows248'),error=$('#leaseAllocError248');
  const get=key=>$('#leaseAlloc'+key+'248');
  let part='tax',rows=[],chosen=new Set(),amounts=new Map(),initial='';
  const others=()=>[...root.querySelectorAll('.lease-individual-main240 > *, .lease-individual-period240, .lease-individual-heading240')].filter(n=>n!==box);
  const snapshot=()=>JSON.stringify([part,get('Total').value,get('Date').value,get('Ref').value,get('Replace').checked,[...chosen].sort(),[...amounts].sort()]);
  const dirty=()=>!box.hidden&&snapshot()!==initial;
  const prefill=id=>{const row=rows.find(r=>r.id===id);amounts.set(id,format(alloc.expected(row,part)));};
  function read(){
   // Returns {total, allocations} in cents; throws with the field to fix.
   let total;
   try{total=leaseEngine224.amount(get('Total').value);}catch{throw Error('請核對單據總額格式（最多兩位小數）');}
   if(total===null)throw Error('請輸入單據總額');
   const allocations=rows.filter(r=>chosen.has(r.id)).map(r=>{
    let amount;
    try{amount=leaseEngine224.amount(amounts.get(r.id)||'');}catch{throw Error(fmtDate(r.date)+' 的分配金額格式錯誤');}
    if(amount===null)throw Error(fmtDate(r.date)+' 尚未填寫分配金額');
    return {id:r.id,amount};
   });
   return {total,allocations};
  }
  function summary(){
   const out=get('Summary'),count=chosen.size;
   let total=null,sum=0,bad=false;
   try{total=leaseEngine224.amount(get('Total').value);}catch{bad=true;}
   for(const id of chosen){try{const v=leaseEngine224.amount(amounts.get(id)||'');if(v===null)bad=true;else sum+=v;}catch{bad=true;}}
   const diff=!bad&&total!==null?total-sum:null;
   out.dataset.state248=diff===0&&count>1?'ok':'diff';
   out.textContent=`已選 ${count} 筆 · 分配合計 ${money(sum)} · 單據總額 ${total===null?'未填':money(total)}`+(diff===null?(bad?' · 請核對金額格式':''):diff===0?' · 合計相符':' · 差額 '+money(diff));
   get('Settle').disabled=diff===null||diff===0||!count;
   for(const b of [get('Pending'),get('Check')])b.disabled=!(diff===0&&count>1);
  }
  function draw(){
   const replace=get('Replace').checked;
   const eligible=rows.filter(r=>replace||!alloc.hasDocument(r,part));
   for(const id of [...chosen])if(!eligible.some(r=>r.id===id)){chosen.delete(id);amounts.delete(id);}
   list.innerHTML=rows.length?`<div class="lease-alloc-row248 lease-alloc-head248" role="row"><span role="columnheader"></span><span role="columnheader">給付日／總額</span><span role="columnheader">應扣</span><span role="columnheader">既有單據</span><span role="columnheader">分配金額（元）</span></div>`+rows.map(r=>{
    const proof=r[alloc.parts[part].key],locked=!!proof&&!replace,on=chosen.has(r.id);
    return `<div class="lease-alloc-row248${locked?' is-locked248':''}" role="row" data-alloc-row248="${esc(r.id)}">
     <label role="cell"><input type="checkbox" data-alloc-pick248="${esc(r.id)}" ${on?'checked':''} ${locked?'disabled':''} aria-label="選取 ${esc(fmtDate(r.date))} 給付"></label>
     <div role="cell"><time datetime="${esc(r.date)}">${esc(fmtDate(r.date))}</time><strong>${esc(money(r.amount))}</strong>${r.note?`<small>${esc(r.note)}</small>`:''}</div>
     <div role="cell" data-label248="應扣">${esc(money(alloc.expected(r,part)))}</div>
     <div role="cell" data-label248="既有單據">${proof?`${statusBadge(statusLabel[proof.status]||proof.status,proof.status==='checked'?'green':'orange')}${proof.amount!=null?`<small>${esc(money(proof.amount))}</small>`:''}`:'<small>無</small>'}</div>
     <div role="cell" data-label248="分配金額"><input class="input" inputmode="decimal" data-alloc-amount248="${esc(r.id)}" value="${esc(on?amounts.get(r.id)||'':'')}" ${on?'':'disabled'} aria-label="${esc(fmtDate(r.date))} 分配金額"></div>
    </div>`;
   }).join(''):'<div class="lease-review-empty240">本合約尚無實際給付，請先新增給付。</div>';
   const all=get('All'),count=eligible.filter(r=>chosen.has(r.id)).length;
   all.disabled=!eligible.length;all.checked=!!eligible.length&&count===eligible.length;all.indeterminate=count>0&&count<eligible.length;
   summary();
  }
  function setInert(on){for(const n of others()){if(on){n.dataset.allocInert248=n.inert?'1':'';n.inert=true;}else if('allocInert248' in n.dataset){n.inert=n.dataset.allocInert248==='1';delete n.dataset.allocInert248;}}}
  function open(which){
   if(host.busy()){toast('請先套用或取消目前編輯');return;}
   part=which;rows=host.rows().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
   chosen=new Set(host.selected(part).filter(id=>rows.some(r=>r.id===id&&!alloc.hasDocument(r,part))));amounts=new Map();
   for(const id of chosen)prefill(id);
   get('Part').value=part;get('Total').value='';get('Date').value='';get('Ref').value='';get('Replace').checked=false;error.hidden=true;
   box.hidden=false;setInert(true);draw();initial=snapshot();box.scrollIntoView({block:'nearest'});get('Total').focus();
  }
  function close(){box.hidden=true;error.hidden=true;setInert(false);list.replaceChildren();chosen.clear();amounts.clear();}
  function apply(status){
   try{
    const {total,allocations}=read();
    const result=alloc.plan({rows:host.rows(),part,total,date:get('Date').value,reference:get('Ref').value,allocations,replace:get('Replace').checked,status});
    if(result.replaced&&!window.confirm('將以這張單據取代 '+result.replaced+' 筆既有'+(part==='tax'?'所得稅':'健保')+'單據紀錄？'))return;
    host.apply(result.rows);close();
    toast('已將單據分配到 '+result.count+' 筆給付'+(status==='checked'?'並確認':'（待核對）')+'，儲存合約後生效');
    root.querySelector(`[data-alloc248="${part}"]`)?.focus();
   }catch(failure){error.textContent=failure.message;error.hidden=false;error.focus();}
  }
  root.addEventListener('click',event=>{const b=event.target.closest('[data-alloc248]');if(b&&box.hidden)open(b.dataset.alloc248);});
  get('Part').onchange=event=>{
   if(chosen.size&&!window.confirm('切換單據種類會重新預填分配金額，繼續？')){event.target.value=part;return;}
   part=event.target.value;chosen=new Set(host.selected(part).filter(id=>rows.some(r=>r.id===id&&!alloc.hasDocument(r,part))));amounts=new Map();for(const id of chosen)prefill(id);draw();
  };
  get('Replace').onchange=draw;
  get('Total').oninput=summary;
  get('All').onchange=event=>{
   const replace=get('Replace').checked;
   for(const r of rows){if(!replace&&alloc.hasDocument(r,part))continue;if(event.target.checked){if(!chosen.has(r.id)){chosen.add(r.id);prefill(r.id);}}else{chosen.delete(r.id);amounts.delete(r.id);}}
   draw();
  };
  list.onchange=event=>{
   const pick=event.target.closest('[data-alloc-pick248]');if(!pick)return;
   const id=pick.dataset.allocPick248;
   if(pick.checked){chosen.add(id);prefill(id);}else{chosen.delete(id);amounts.delete(id);}
   draw();list.querySelector(`[data-alloc-amount248="${CSS.escape(id)}"]`)?.focus();
  };
  list.oninput=event=>{const input=event.target.closest('[data-alloc-amount248]');if(!input)return;amounts.set(input.dataset.allocAmount248,input.value);summary();};
  get('Default').onclick=()=>{for(const id of chosen)prefill(id);draw();};
  get('Settle').onclick=()=>{
   try{
    const {total,allocations}=read();
    const next=alloc.settleDifference(total,allocations);
    for(const item of next)amounts.set(item.id,format(item.amount));draw();
   }catch(failure){error.textContent=failure.message;error.hidden=false;}
  };
  get('Cancel').onclick=()=>{if(dirty()&&!window.confirm('單據分配尚未套用，捨棄？'))return;close();root.querySelector(`[data-alloc248="${part}"]`)?.focus();};
  get('Pending').onclick=()=>apply('pending');
  get('Check').onclick=()=>apply('checked');
  // The contract save collects payments: an open allocation must be applied or cancelled first.
  const collectBefore=api.collect,snapshotBefore=api.snapshot;
  api.collect=function(...args){
   if(!box.hidden){if(dirty())throw Error('單據分配尚未套用，請先套用或取消');close();}
   return collectBefore.apply(this,args);
  };
  api.snapshot=()=>JSON.stringify([snapshotBefore(),dirty()?snapshot():'']);
  return api;
 }
 const mountBefore248=mountIndividualLease238;
 mountIndividualLease238=function(baseline){return attach(mountBefore248(baseline));};
})();
