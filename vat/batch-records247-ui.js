/* VAT 2.47 record batches: cases, customer master fields, contract to-dos, rent review and categories.
   Each batch runs the single-record engine per record inside one IndexedDB transaction. */
(function(){
 const ops=createVATBatchRecords247();
 const node=(tag,cls,text)=>vatElement214(tag,cls,text);

 /* Shared picker. Own class names: other modules query the first .picker244 in the document. */
 function picker247(rows,{label='項目',unit='筆',empty='沒有可選擇的項目'}={}){
  return `<section class="pick247" data-unit247="${esc(unit)}"><div class="pick247-tools">
   <input class="input" type="search" id="pick247Search" placeholder="搜尋${esc(label)}" aria-label="搜尋${esc(label)}">
   <label class="pick247-all"><input type="checkbox" id="pick247All"> 全選顯示中的${esc(label)}</label><small id="pick247Count" role="status"></small></div>
   <div class="pick247-list" role="group" aria-label="${esc(label)}">${rows.map(r=>`<label class="pick247-row${r.disabled?' is-off247':''}">
    <input type="checkbox" class="pick247-choice" value="${esc(r.id)}" ${r.checked?'checked':''} ${r.disabled?'disabled':''}>
    <span><strong>${esc(r.title)}</strong>${r.sub?`<small>${esc(r.sub)}</small>`:''}</span>${r.tagHtml||''}</label>`).join('')}
   <p class="empty" id="pick247Empty" ${rows.length?'hidden':''}>${esc(empty)}</p></div></section>`;
 }
 function wirePicker247(){
  const all=$('#pick247All'),search=$('#pick247Search'),boxes=$$('.pick247-choice'),unit=$('.pick247')?.dataset.unit247||'筆';
  if(!all)return;
  const update=()=>{
   const q=search.value.trim().toLowerCase();let picked=0,shown=0,checked=0;
   for(const box of boxes){
    const row=box.closest('label');row.hidden=!!q&&!row.textContent.toLowerCase().includes(q);
    if(box.checked)picked++;
    if(!row.hidden&&!box.disabled){shown++;if(box.checked)checked++;}
   }
   all.disabled=!shown;all.checked=!!shown&&checked===shown;all.indeterminate=checked>0&&checked<shown;
   $('#pick247Empty').hidden=boxes.some(box=>!box.closest('label').hidden);
   $('#pick247Count').textContent=`已選 ${picked} / ${boxes.filter(b=>!b.disabled).length} ${unit}`;
  };
  search.oninput=update;
  all.onchange=()=>{for(const box of boxes)if(!box.closest('label').hidden&&!box.disabled)box.checked=all.checked;update();};
  $('.pick247-list').onchange=update;update();
 }
 const picked247=()=>$$('.pick247-choice:checked').map(n=>n.value);
 const saveButton=()=>$('#modalRoot .modal-foot button:last-child');
 function menu247(id,items){
  const box=node('details','batch247-menu');box.id=id;
  box.innerHTML=`<summary class="btn">批次作業</summary><div class="batch247-menu-list" role="menu">${items.map(([key,label,hint])=>
   `<button type="button" class="btn ghost" role="menuitem" data-batch247="${key}" title="${esc(hint||'')}">${esc(label)}</button>`).join('')}</div>`;
  box.addEventListener('click',event=>{const button=event.target.closest('[data-batch247]');if(!button)return;box.open=false;actions247[button.dataset.batch247]?.();});
  // Open toward whichever side has room, so the list never widens the page.
  box.addEventListener('toggle',()=>{if(!box.open)return;const list=box.lastElementChild,left=box.getBoundingClientRect().left;box.classList.toggle('to-left247',left+list.offsetWidth>innerWidth-8);});
  return box;
 }
 const actions247={};
 const placeMenu=(actions,menu)=>{const primary=[...actions.children].find(n=>n.matches('.btn.primary'));primary?actions.insertBefore(menu,primary):actions.append(menu);};
 document.addEventListener('click',event=>{for(const menu of $$('.batch247-menu[open]'))if(!menu.contains(event.target))menu.open=false;});
 const clientName=id=>{const c=clientById(id);return c?[c.code,c.name].filter(Boolean).join(' · '):'客戶已移除';};
 const byClient=(a,b)=>compareClient243(clientById(a.clientId)?.code||'',clientById(b.clientId)?.code||'');
 // A transaction that reads whole stores, lets a pure planner decide and writes only its result.
 function storeTx247(stores,plan,label){return new Promise((resolve,reject)=>{
  let tr;try{tr=db.transaction(stores,'readwrite')}catch(error){reject(error);return}
  const requests=stores.map(name=>tr.objectStore(name).getAll());let failure,result,done=false;
  const run=()=>{
   if(done||requests.some(r=>r.readyState!=='done'))return;done=true;
   try{
    result=plan(Object.fromEntries(stores.map((name,i)=>[name,requests[i].result])),nowISO());
    for(const {store,value,action,id} of result.writes)action==='delete'?tr.objectStore(store).delete(id):tr.objectStore(store).put(value);
   }catch(error){failure=error;try{tr.abort()}catch{}}
  };
  for(const r of requests)r.onsuccess=run;
  tr.oncomplete=()=>resolve(result);tr.onabort=()=>reject(failure||tr.error||Error(label+'未完成儲存，請重試'));tr.onerror=()=>{};
 });}

 /* ---------------- 1. Cases ---------------- */
 const casePut=records=>records.map(value=>({store:'cases',value}));
 const mountCasesBefore247=mountCases219;
 mountCases219=function(){
  mountCasesBefore247();
  const actions=$('#view-cases .page-head .actions');
  if(!actions||$('#caseBatchMenu247'))return;
  placeMenu(actions,menu247('caseBatchMenu247',[['caseMulti','多位客戶新增同一案件','每位客戶各建立一件，名稱、日期、狀態與備註相同'],
   ['caseStatus','批次變更狀態／結案','可一次改為進行中、待處理、已完成或已取消'],['caseAck','批次確認案件提醒','只列出已到時間、尚未確認的提醒']]));
 };
 const renderCasesBefore247=renderCases219;
 renderCases219=function(){
  const result=renderCasesBefore247.apply(this,arguments);
  const button=$('#caseBatchMenu247 [data-batch247="caseAck"]');
  if(button){const due=caseReminderEvents219().length;button.textContent='批次確認案件提醒'+(due?`（${due}）`:'');button.disabled=!due;}
  return result;
 };
 actions247.caseMulti=function(){
  if(!state.clients.length){toast('請先在客戶庫新增客戶');return}
  const preset=caseRuntime219.clientId;
  const rows=state.clients.slice().sort((a,b)=>compareClient243(a.code||a.name||'',b.code||b.name||'')).map(c=>({id:c.id,title:c.name||'未命名客戶',sub:c.code||'',checked:c.id===preset}));
  const reset=guardedWorkspaceModal('多位客戶新增同一案件',`<p class="small muted">每位勾選的客戶各建立一件案件，內容相同；之後可分別編輯與新增進度。</p>
  <div class="form-grid two batch247-grid">
   <div class="field span-2"><label for="cm247Title">案件名稱</label><input id="cm247Title" class="input" maxlength="200"></div>
   <div class="field"><label for="cm247Status">狀態</label><select id="cm247Status" class="select">${Object.entries(CASE_STATUS219).map(([k,l])=>`<option value="${k}" ${k==='inProgress'?'selected':''}>${l}</option>`).join('')}</select></div>
   <div class="field"><label for="cm247Start">開始日期</label><input id="cm247Start" class="input" type="date" value="${esc(localDate())}"></div>
   <div class="field"><label for="cm247Due">截止日期（選填）</label><input id="cm247Due" class="input" type="date"></div>
   <div class="field"><label for="cm247DueTime">截止時間（選填）</label><input id="cm247DueTime" class="input" type="time"></div>
   <label class="cases-check219 span-2"><input id="cm247Reminder" type="checkbox"> 提醒</label>
   <div class="field" data-cm247-reminder hidden><label for="cm247ReminderDate">提醒日期</label><input id="cm247ReminderDate" class="input" type="date"></div>
   <div class="field" data-cm247-reminder hidden><label for="cm247ReminderTime">提醒時間</label><input id="cm247ReminderTime" class="input" type="time" value="09:00"></div>
   <div class="field span-2"><label for="cm247Note">備註（選填）</label><textarea id="cm247Note" class="textarea" rows="2" maxlength="12000"></textarea></div>
  </div>${picker247(rows,{label:'客戶',unit:'位'})}`,async()=>{
   const ids=picked247();if(!ids.length)throw Error('請至少勾選一位客戶');
   const due=$('#cm247Due').value,on=$('#cm247Reminder').checked;
   const base={title:$('#cm247Title').value,status:$('#cm247Status').value,startDate:$('#cm247Start').value,dueDate:due,dueTime:due?$('#cm247DueTime').value:'',
    reminderEnabled:on,reminderDate:on?$('#cm247ReminderDate').value:'',reminderTime:$('#cm247ReminderTime').value,note:$('#cm247Note').value};
   const saved=await storeTx247(['cases','clients'],({cases,clients},at)=>{
    const records=ops.caseCreate({base,clientIds:ids,clients,existingIds:cases.map(r=>r.id),at,today:localDate(),makeId:()=>uid('case')});
    return {records,writes:casePut(records)};
   },'案件');
   const runtime=caseRuntime219;
   Object.assign(runtime,{query:'',clientId:ids.length===1?ids[0]:'',revealIds:new Set(saved.records.map(r=>r.id))});
   if(runtime.status!=='all'&&runtime.status!==base.status&&!(runtime.status==='active'&&caseEngine219().active(base.status)))runtime.status='all';
   await loadAll();renderCases219();
   toast(`已為 ${saved.records.length} 位客戶建立案件`);
  },'caseBatchError247');
  const sync=()=>{for(const el of $$('[data-cm247-reminder]'))el.hidden=!$('#cm247Reminder').checked;$('#cm247DueTime').disabled=!$('#cm247Due').value;};
  $('#cm247Reminder').onchange=sync;$('#cm247Due').oninput=sync;sync();
  wirePicker247();reset();saveButton().textContent='建立案件';$('#cm247Title').focus();
 };
 actions247.caseStatus=function(){
  const baselines=clone(state.cases||[]),engine=caseEngine219();
  if(!baselines.length){toast('尚無案件');return}
  const rows=baselines.slice().sort((a,b)=>byClient(a,b)||Number(!engine.active(a.status))-Number(!engine.active(b.status))||(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).map(r=>{
   const orphan=!clientById(r.clientId);
   return {id:r.id,title:r.title,sub:[clientName(r.clientId),r.dueDate?'截止 '+fmtDate(r.dueDate):'開始 '+fmtDate(r.startDate)].join(' · '),disabled:orphan,tagHtml:orphan?statusBadge('客戶已移除','orange'):caseStatusBadge219(r.status)};
  });
  const reset=guardedWorkspaceModal('批次變更案件狀態',`<p class="small muted">與單筆編輯相同：改為已完成會記錄完成時間；重新開啟已結案的案件會重新啟用提醒。客戶已移除的案件請先逐筆重新選擇客戶。</p>
  <div class="field"><label for="cs247Status">改為</label><select id="cs247Status" class="select">${Object.entries(CASE_STATUS219).map(([k,l])=>`<option value="${k}" ${k==='done'?'selected':''}>${l}${k==='done'?'（結案）':''}</option>`).join('')}</select></div>
  ${picker247(rows,{label:'案件',unit:'件'})}`,async()=>{
   const ids=picked247(),status=$('#cs247Status').value;
   const saved=await storeTx247(['cases','clients'],({cases,clients},at)=>{
    const plan=ops.caseStatus({rows:cases,baselines,ids,status,clients,at,today:localDate()});
    if(!plan.records.length)throw Error('所選案件已是「'+CASE_STATUS219[status]+'」，沒有需要更新的案件');
    return {...plan,writes:casePut(plan.records)};
   },'案件');
   await loadAll();renderCases219();
   toast(`已將 ${saved.records.length} 件案件改為${CASE_STATUS219[status]}${saved.unchanged.length?`；${saved.unchanged.length} 件原本就是此狀態`:''}`);
  },'caseBatchError247');
  wirePicker247();reset();saveButton().textContent='套用狀態';
 };
 actions247.caseAck=function(){
  const due=caseReminderEvents219();if(!due.length){toast('目前沒有待確認的案件提醒');return}
  const baselines=clone(state.cases||[]),byId=new Map(baselines.map(r=>[r.id,r]));
  const rows=due.map(e=>{const r=byId.get(e.caseId);return {id:e.caseId,title:e.detail,sub:[e.client,r?`${fmtDate(r.reminderDate)} ${r.reminderTime||''}`:''].filter(Boolean).join(' · '),checked:true};});
  const reset=guardedWorkspaceModal('批次確認案件提醒',`<p class="small muted">與日曆中的「確認」相同：記錄確認時間，案件內容不變。</p>${picker247(rows,{label:'提醒',unit:'件'})}`,async()=>{
   const ids=picked247();
   const saved=await storeTx247(['cases','clients'],({cases,clients},at)=>{
    const records=ops.caseAck({rows:cases,baselines,ids,clients,at,now:new Date()});
    return {records,writes:casePut(records)};
   },'案件提醒');
   await loadAll();
   if($('#calendarDrawer')?.classList.contains('show'))openCalendarDrawer(state.calendarSelectedDate);
   toast(`已確認 ${saved.records.length} 件案件提醒`);
  },'caseBatchError247');
  wirePicker247();reset();saveButton().textContent='確認提醒';
 };

 /* ---------------- 2. Clients ---------------- */
 const openPeriod247=()=>{const p=currentPeriod();return p&&!(p.status==='已結束'&&!p.unlocked)?p:null;};
 const shownClientIds=()=>$$('#clientTable [data-edit-client]').map(b=>b.dataset.editClient);
 const clientActions=$('#view-clients .page-head .actions');
 if(clientActions&&!$('#clientBatchMenu247')){
  placeMenu(clientActions,menu247('clientBatchMenu247',[['clientEdit','批次修改客戶資料','寄送設定、申報方式、記帳費、營業狀態、貼紙'],['clientExport','匯出客戶清單（Excel）','匯出目前列表顯示的客戶，欄位與批量新增範本相同']]));
 }
 // Same in-memory shape as loadAll, so stored rows compare equal to state.clients baselines.
 const normClient247=c=>({...c,contacts:(c.contacts||[]).map(x=>({...x,title:x.title||''})),businessItem:c.businessItem||'',businessStatus:c.businessStatus||'',businessStatusExplicit:c.businessStatusExplicit===true,pauseStart:c.pauseStart||'',pauseEnd:c.pauseEnd||'',bookkeepingFee:c.bookkeepingFee??'',stickerCount:Math.max(0,Math.floor(Number(c.stickerCount||0))),stickerHistory:Array.isArray(c.stickerHistory)?c.stickerHistory:[],shippingPreset:normalizeShip(c.shippingPreset||{}),shippingSettingHistory:Array.isArray(c.shippingSettingHistory)?c.shippingSettingHistory:[]});
 const keep='__keep247';
 const keepOption='<option value="'+keep+'" selected>不變更</option>';
 const opts=pairs=>pairs.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
 actions247.clientEdit=async function(){
  if(!state.clients.length){toast('尚未建立客戶');return}
  // Baselines are the stored rows, not state.clients: loadAll reshapes clients in memory.
  let stored;try{stored=await getAll('clients')}catch{toast('客戶資料讀取失敗，請重新整理');return}
  const baselines=clone(stored),period=openPeriod247(),initialRows=period?clone(pcForPeriod(period.id)):[],initialPeriod=period?clone(period):null;
  const shown=new Set(shownClientIds());
  const rows=baselines.slice().sort((a,b)=>compareClient243(a.code||a.name||'',b.code||b.name||'')).map(c=>({id:c.id,title:c.name||'未命名客戶',
   sub:[c.code,c.bookkeepingFee===''||c.bookkeepingFee==null?'':'記帳費 '+money(c.bookkeepingFee),normalizeShip(c.shippingPreset||{}).type,'貼紙 '+clientStickerCount(c)].filter(Boolean).join(' · ')}));
  const reset=guardedWorkspaceModal('批次修改客戶資料',`<p class="small muted">只修改有選擇的項目，其他欄位維持各客戶原值。既有期別的客戶快照不受影響。</p>
  <div class="batch247-form">
   <fieldset><legend>寄送設定</legend><div class="form-grid two">
    <div class="field"><label for="cb247Courier">快遞方式</label><select id="cb247Courier" class="select">${keepOption}${opts([['','—（清除）'],...(state.settings.couriers||[]).map(x=>[x,x])])}</select></div>
    <div class="field"><label for="cb247ShipType">寄送種類</label><select id="cb247ShipType" class="select">${keepOption}${opts([['','清除'],...ops.SHIP_TYPES.map(x=>[x,x])])}</select></div>
    <div class="field"><label for="cb247Address">地址來源</label><select id="cb247Address" class="select">${keepOption}${opts([['設籍地','設籍地'],['聯絡地','聯絡地'],['client','客戶聯繫地址']])}</select></div>
    <div class="field"><label for="cb247Recipient">收件人來源</label><select id="cb247Recipient" class="select">${keepOption}${opts([['負責人','負責人'],['聯絡人','聯絡人'],['client','客戶聯絡人']])}</select></div>
   </div><p class="small muted">來源改變時，依各客戶自己的聯繫地址或第一位聯絡人帶入；需要逐戶自訂請在客戶編輯修改。寄送設定變更會留下修改紀錄。</p></fieldset>
   <fieldset><legend>申報方式</legend><div class="form-grid two">
    <div class="field"><label for="cb247Filing">申報方式</label><select id="cb247Filing" class="select">${keepOption}${opts([['','未設定'],...filingMethods239.map(x=>[x,x])])}</select></div>
    <div class="field" id="cb247FilingCustomField" hidden><label for="cb247FilingCustom">其他申報方式（選填）</label><input id="cb247FilingCustom" class="input" maxlength="60"></div>
   </div></fieldset>
   <fieldset><legend>記帳費</legend><label class="check-row"><input type="checkbox" id="cb247FeeOn"> 修改客戶庫記帳費</label>
    <div class="form-grid two"><div class="field"><label for="cb247Fee">記帳費（空白表示清除）</label><input id="cb247Fee" class="input" inputmode="decimal" disabled></div></div>
    <label class="check-row"><input type="checkbox" id="cb247FeePeriod" disabled> 同時更新${period?'本期（'+esc(periodLabel(period))+'）':'本期'}的記帳費</label>
    <p class="small muted" id="cb247FeeHint">${period?'本期記帳費與「批次登記 › 記帳費」相同處理：會重新核對沖銷與後期承接餘額，若與已保存的付款沖銷衝突，整批不儲存。本期不適用的客戶會略過。':'目前期別已結束或尚未選擇，只能修改客戶庫。'}</p></fieldset>
   <fieldset><legend>營業狀態</legend><div class="form-grid two">
    <div class="field"><label for="cb247Business">狀態</label><select id="cb247Business" class="select">${keepOption}${opts([['','正常營業'],['執行業務','執行業務'],['暫停','暫停']])}</select></div>
    <div class="field" data-cb247-pause hidden><label for="cb247PauseStart">暫停起日</label><input id="cb247PauseStart" class="input" type="date"></div>
    <div class="field" data-cb247-pause hidden><label for="cb247PauseEnd">暫停迄日</label><input id="cb247PauseEnd" class="input" type="date"></div>
   </div></fieldset>
   <fieldset><legend>貼紙</legend><div class="form-grid two">
    <div class="field"><label for="cb247StickerMode">調整方式</label><select id="cb247StickerMode" class="select">${keepOption}${opts([['set','調整為指定數量'],['add','增加或減少（可填負數）']])}</select></div>
    <div class="field" data-cb247-sticker hidden><label for="cb247StickerValue">張數</label><input id="cb247StickerValue" class="input" inputmode="numeric"></div>
    <div class="field span-2" data-cb247-sticker hidden><label for="cb247StickerReason">原因（選填）</label><input id="cb247StickerReason" class="input" maxlength="120" placeholder="例如補充貼紙"></div>
   </div><p class="small muted">每位客戶各記一筆貼紙異動，與前期寄送的貼紙調整相同。</p></fieldset>
  </div>
  <div class="batch247-pickbar"><button type="button" class="btn small" id="cb247PickShown" ${shown.size?'':'disabled'}>勾選客戶庫目前列表（${shown.size} 位）</button></div>
  ${picker247(rows,{label:'客戶',unit:'位'})}`,async()=>{
   const value=id=>$('#'+id).value,raw={};
   for(const [id,key] of [['cb247Courier','courier'],['cb247ShipType','shipType'],['cb247Address','addressSource'],['cb247Recipient','recipientSource']])if(value(id)!==keep)raw[key]=value(id);
   if(value('cb247Filing')!==keep)raw.filingMethod=value('cb247Filing')==='其他'?(value('cb247FilingCustom').trim()||'其他'):value('cb247Filing');
   if($('#cb247FeeOn').checked)raw.bookkeepingFee=value('cb247Fee');
   if(value('cb247Business')!==keep)raw.business={status:value('cb247Business'),pauseStart:value('cb247PauseStart'),pauseEnd:value('cb247PauseEnd')};
   if(value('cb247StickerMode')!==keep)raw.sticker={mode:value('cb247StickerMode'),value:value('cb247StickerValue'),reason:value('cb247StickerReason')};
   const patch=ops.clientPatch(raw,{couriers:state.settings.couriers||[]}),ids=picked247();
   if(!ids.length)throw Error('請至少勾選一位客戶');
   const withPeriod=patch.bookkeepingFee!==undefined&&$('#cb247FeePeriod').checked;
   const plan=at=>clients=>ops.clientBatch({rows:clients.map(normClient247),baselines:baselines.map(normClient247),ids,patch,at,periodId:state.periodId||'',makeId:uid,
    addressOf:c=>c.address||'',recipientOf:c=>contactDisplay((c.contacts||[]).find(x=>x.name||x.contact))});
   // Dry run against the stored rows first, so a stale or invalid customer stops before any period write.
   const dry=plan(nowISO())(await getAll('clients'));
   let periodCount=0,skipped=[];
   if(withPeriod){
    const p=openPeriod247();
    if(!p||!initialPeriod||p.id!==initialPeriod.id)throw Error('目前期別已變更或已結束，請重新開啟');
    if(!allowPeriodEntry214())throw Error('請先儲存或捨棄本期工作的未儲存變更');
    if(!window.vatBulk246)throw Error('本期批次登記功能未載入，請重新整理');
    const entries=ops.bookkeepingEntries(initialRows,ids,patch.bookkeepingFee);skipped=entries.skipped;
    if(entries.entries.length)periodCount=await window.vatBulk246.commitBulk({periodId:p.id,action:'bookkeeping',entries:entries.entries},initialRows,initialPeriod);
   }
   if(!dry.records.length&&!periodCount)throw Error('所選客戶的資料都已相同，沒有需要更新的內容');
   let saved={records:[]};
   try{
    if(dry.records.length)saved=await storeTx247(['clients'],({clients},at)=>{const r=plan(at)(clients);return {...r,writes:r.records.map(value=>({store:'clients',value}))};},'客戶資料');
   }catch(error){
    if(!periodCount)throw error;
    await loadAll();$('#modalRoot').classList.remove('show');$('#modalRoot').innerHTML='';
    toast(`本期記帳費已更新 ${periodCount} 位，但客戶庫未儲存：${error.message||'請重新整理後再試'}`);return;
   }
   await loadAll();
   const parts=[saved.records.length?`已更新 ${saved.records.length} 位客戶資料`:'客戶庫資料原本已相同'];
   if(withPeriod)parts.push(`本期記帳費更新 ${periodCount} 位${skipped.length?`（略過 ${skipped.length} 位：${skipped.slice(0,3).map(s=>s.name+' '+s.reason).join('、')}${skipped.length>3?' 等':''}）`:''}`);
   toast(parts.join('；'));
  },'clientBatchError247');
  const sync=()=>{
   $('#cb247FilingCustomField').hidden=$('#cb247Filing').value!=='其他';
   const fee=$('#cb247FeeOn').checked;$('#cb247Fee').disabled=!fee;$('#cb247FeePeriod').disabled=!fee||!period;if(!fee)$('#cb247FeePeriod').checked=false;
   for(const el of $$('[data-cb247-pause]'))el.hidden=$('#cb247Business').value!=='暫停';
   for(const el of $$('[data-cb247-sticker]'))el.hidden=$('#cb247StickerMode').value===keep;
  };
  for(const id of ['cb247Filing','cb247FeeOn','cb247Business','cb247StickerMode'])$('#'+id).addEventListener('change',sync);
  sync();
  $('#cb247PickShown').onclick=()=>{for(const box of $$('.pick247-choice'))box.checked=shown.has(box.value);$('.pick247-list').dispatchEvent(new Event('change'));};
  wirePicker247();reset();saveButton().textContent='套用到勾選客戶';
 };
 actions247.clientExport=function(){
  const ids=shownClientIds(),order=ids.length?ids:state.clients.map(c=>c.id),clients=order.map(id=>clientById(id)).filter(Boolean);
  if(!clients.length){toast('沒有可匯出的客戶');return}
  const table=ops.clientTable(clients,{status:clientBusinessStatus});
  downloadBlob(makeZip(ops.xlsxFiles(table,'客戶清單')),`客戶清單_${localDate()}.xlsx`);
  toast(`已匯出 ${clients.length} 位客戶（可用「批量新增」再匯入）`);
 };

 /* ---------------- 3. Contracts ---------------- */
 const contractStores=['contracts','clients','contractCategories'];
 const contractWrites=(result)=>[...result.records.map(value=>({store:'contracts',value})),...(result.adds||[]).map(value=>({store:'contractCategories',value})),
  ...(result.updates||[]).map(value=>({store:'contractCategories',value})),...(result.removes||[]).map(id=>({store:'contractCategories',action:'delete',id}))];
 const contractTx=planner=>storeTx247(contractStores,({contracts,clients,contractCategories},at)=>{
  const result=planner({rows:contracts,clients,categories:contractCategories},at);return {...result,writes:contractWrites(result)};
 },'合約');
 const mountContractsBefore247=mountContracts220;
 mountContracts220=function(){
  mountContractsBefore247();
  const actions=$('#view-contracts .page-head .actions');
  if(!actions||$('#contractBatchMenu247'))return;
  placeMenu(actions,menu247('contractBatchMenu247',[['contractTasks','批次完成／重開待辦','一次處理多筆合約的到期待辦'],['rentReview','租金發票核對（依申報期）','列出所有租約在某一申報期的逐月租金，集中核對'],
   ['contractMove','批次改類別','把勾選的合約移到同一類別'],['contractCategories','類別改名／合併','整理自訂合約類別']]));
 };
 const contractData=()=>({rows:contracts220(),clients:state.clients,categories:customContractTypes220()});
 const contractRow=(row,tagHtml='',extra={})=>({id:row.id,title:row.title,sub:[clientName(row.clientId),contractTypeName220(row.categoryId),contractEngine220.owned(row)?'自有':'到期 '+fmtDate(row.endDate)].join(' · '),tagHtml,...extra});
 actions247.contractTasks=function(){
  const baselines=clone(contracts220());
  if(!baselines.length){toast('尚無合約');return}
  let action='complete';
  const draw=()=>{
   const data=contractData(),today=localDate(),rows=[],blocked={};
   for(const row of baselines.slice().sort(byClient)){
    const reason=ops.taskEligible(row,action,data,today);
    if(reason){if(row.reminderEnabled&&!row.closed)blocked[reason]=(blocked[reason]||0)+1;continue;}
    rows.push(contractRow(row,action==='complete'?statusBadge('待處理','orange'):statusBadge('已完成 '+fmtDateTime(row.taskCompletedAt),'green'),{sub:contractRow(row).sub+' · '+row.task}));
   }
   $('#ct247Pick').innerHTML=picker247(rows,{label:'合約',unit:'筆',empty:action==='complete'?'目前沒有到提醒日、尚未完成的待辦':'目前沒有可重開的已完成待辦'});
   const notes=Object.entries(blocked).map(([k,n])=>`${k} ${n} 筆`).join('、');
   $('#ct247Note').textContent=notes?'未列入：'+notes:'';
   wirePicker247();
  };
  const reset=guardedWorkspaceModal('批次完成／重開合約待辦',`<p class="small muted">與合約上的「完成待辦」「重開待辦」相同。已續約的合約請到下一期處理。</p>
  <div class="field"><label for="ct247Action">操作</label><select id="ct247Action" class="select"><option value="complete">完成待辦</option><option value="reopen">重開待辦</option></select></div>
  <p class="small muted" id="ct247Note"></p><div id="ct247Pick"></div>`,async()=>{
   const ids=picked247();
   const saved=await contractTx(({rows,clients,categories},at)=>({records:ops.contractTasks({rows,clients,categories,baselines,ids,action,today:localDate(),at})}));
   await loadAll();
   if($('#calendarDrawer')?.classList.contains('show'))openCalendarDrawer(state.calendarSelectedDate);
   toast(`已${action==='complete'?'完成':'重開'} ${saved.records.length} 筆合約待辦`);
  },'contractBatchError247');
  $('#ct247Action').onchange=e=>{action=e.target.value;draw();reset();};
  draw();reset();saveButton().textContent='套用';
 };
 actions247.contractMove=function(){
  const baselines=clone(contracts220());
  if(!baselines.length){toast('尚無合約');return}
  const rows=baselines.slice().sort(byClient).map(row=>contractRow(row));
  const reset=guardedWorkspaceModal('批次改合約類別',`<p class="small muted">與單筆管理合約改類別相同，合約其他內容不變。</p>
  <div class="form-grid two"><div class="field"><label for="cm247Target">移到類別</label><select id="cm247Target" class="select">${contractTypeOptions220('')}<option value="__new">＋ 新增類別</option></select></div>
  <div class="field" id="cm247NameField" hidden><label for="cm247Name">新類別名稱</label><input id="cm247Name" class="input" maxlength="32"></div></div>
  ${picker247(rows,{label:'合約',unit:'筆'})}`,async()=>{
   const ids=picked247(),target=$('#cm247Target').value,name=target==='__new'?$('#cm247Name').value:'';
   if(target==='__new'&&!name.trim())throw Error('請填寫新類別名稱');
   const saved=await contractTx(({rows,clients,categories},at)=>{
    const plan=ops.contractMove({rows,clients,categories,baselines,ids,categoryId:target==='__new'?'':target,categoryName:name,at});
    if(!plan.records.length)throw Error('所選合約已在「'+plan.target.name+'」');
    return plan;
   });
   await loadAll();
   toast(`已將 ${saved.records.length} 筆合約移到「${saved.target.name}」${saved.unchanged.length?`；${saved.unchanged.length} 筆原本就在此類別`:''}`);
  },'contractBatchError247');
  $('#cm247Target').onchange=()=>{$('#cm247NameField').hidden=$('#cm247Target').value!=='__new';};
  wirePicker247();reset();saveButton().textContent='移動';
 };
 actions247.contractCategories=function(){
  const custom=customContractTypes220().slice().sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'));
  if(!custom.length){toast('尚無自訂類別；內建「租約」「其他」不可改名');return}
  const baselines=clone(contracts220()),count=id=>baselines.filter(r=>r.categoryId===id).length;
  const reset=guardedWorkspaceModal('合約類別改名／合併',`<p class="small muted">改名或合併後，該類別的合約會一起移過去，原類別移除。內建「租約」「其他」不可改名，但可作為合併目標。</p>
  <ul class="batch247-cats">${custom.map(t=>`<li><strong>${esc(t.name)}</strong><span>${count(t.id)} 筆合約</span></li>`).join('')}</ul>
  <div class="form-grid two">
   <div class="field"><label for="cc247From">類別</label><select id="cc247From" class="select">${custom.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}（${count(t.id)} 筆）</option>`).join('')}</select></div>
   <div class="field"><label for="cc247Mode">操作</label><select id="cc247Mode" class="select"><option value="rename">改名</option><option value="merge">合併到其他類別</option></select></div>
   <div class="field" id="cc247NameField"><label for="cc247Name">新名稱</label><input id="cc247Name" class="input" maxlength="32"></div>
   <div class="field" id="cc247ToField" hidden><label for="cc247To">合併到</label><select id="cc247To" class="select"></select></div>
  </div>`,async()=>{
   const fromId=$('#cc247From').value,mode=$('#cc247Mode').value,toName=mode==='rename'?$('#cc247Name').value:'',toId=mode==='merge'?$('#cc247To').value:'';
   if(mode==='rename'&&!toName.trim())throw Error('請填寫新名稱');
   const saved=await contractTx(({rows,clients,categories},at)=>ops.categoryChange({rows,clients,categories,baselines,fromId,toName,toId,at}));
   if(contractRuntime220.categoryId===fromId)contractRuntime220.categoryId=saved.removes.length?saved.target.id:fromId;
   await loadAll();
   toast(saved.removes.length?`已移到「${saved.target.name}」，共 ${saved.moved} 筆合約`:`類別已改名為「${saved.target.name}」`);
  },'contractBatchError247');
  const sync=()=>{
   const merge=$('#cc247Mode').value==='merge',from=$('#cc247From').value;
   $('#cc247NameField').hidden=merge;$('#cc247ToField').hidden=!merge;
   const to=$('#cc247To'),prior=to.value;
   to.innerHTML=contractTypes220().filter(t=>t.id!==from).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
   if([...to.options].some(o=>o.value===prior))to.value=prior;
  };
  $('#cc247Mode').onchange=sync;$('#cc247From').onchange=sync;sync();reset();saveButton().textContent='套用';
 };

 /* Rent invoice review across company leases for one VAT period. Amounts are cents. */
 const review247={periodId:'',filter:'all',baselines:[]};
 const reviewFilters={all:'全部',todo:'待核對',issue:'未開或有差異',matched:'已相符'};
 const keepRow=(row,filter)=>filter==='all'||filter==='todo'&&['pending','unknown'].includes(row.result)||filter==='issue'&&['missing','different'].includes(row.result)||filter==='matched'&&row.result==='matched';
 function reviewGroups(){
  const p=state.periods.find(x=>x.id===review247.periodId);if(!p)return {range:null,groups:[]};
  const range=periodDateRange(p),groups=[];
  for(const record of review247.baselines.slice().sort((a,b)=>byClient(a,b)||a.title.localeCompare(b.title,'zh-Hant'))){
   const rows=ops.rentRowsInRange(record,leaseRates224(),range);
   if(rows.length)groups.push({record,rows});
  }
  return {range,groups};
 }
 function drawReview(){
  const host=$('#rr247Body');if(!host)return;
  const {groups}=reviewGroups(),filter=review247.filter;let months=0,shown=0;
  host.innerHTML=groups.map(({record,rows})=>{
   const lease=record.lease,visible=rows.filter(row=>keepRow(row,filter));months+=rows.length;shown+=visible.length;
   if(!visible.length)return '';
   const basis=rentBasisLabel234(lease.rentBasis);
   return `<section class="rr247-group" data-rr247-contract="${esc(record.id)}"><header><strong>${esc(record.title)}</strong><small>${esc(clientName(record.clientId))} · ${esc(basis)}${record.closed?' · 已結案':''}</small></header>
    ${visible.map(row=>{
     const actual=row.actual===null?null:leaseEngine224.convertRent(row.actual,row.basis,lease.rentBasis,lease.rentVatRate);
     return `<label class="rr247-row"><input type="checkbox" class="rr247-choice" data-contract="${esc(record.id)}" value="${esc(row.key)}" data-actual="${row.actual===null?'':'1'}" ${row.invoice?'disabled title="此月已列入多月發票，請在合約基本資料編輯"':''} aria-label="${esc(record.title)} ${esc(rentMonthLabel234(row))}">
      <strong>${esc(rentMonthLabel234(row))}</strong><span>應開 ${esc(leaseMoney224(row.base))}</span><span>${row.invoice?'已列入多月發票':'實開 '+esc(actual===null?'—':leaseMoney224(actual))}</span>${leaseOutcomeBadge224(row.result)}</label>`;
    }).join('')}</section>`;
  }).join('')||`<p class="empty">${groups.length?'沒有符合篩選的月份':'此申報期沒有公司出租方租約的租金月份'}</p>`;
  $('#rr247Summary').textContent=`${groups.length} 筆租約 · 本期 ${months} 個月${filter==='all'?'':` · 顯示 ${shown} 個月`}`;
  syncReview();
 }
 function syncReview(){
  const boxes=$$('.rr247-choice').filter(b=>!b.disabled),count=boxes.filter(b=>b.checked).length,all=$('#rr247All');
  all.disabled=!boxes.length;all.checked=!!boxes.length&&count===boxes.length;all.indeterminate=count>0&&count<boxes.length;
  $('#rr247Selected').textContent=`已選 ${count} 月`;
  for(const b of $$('[data-rr247-action]'))b.disabled=!count||review247.busy;
 }
 async function runReview(kind){
  if(review247.busy)return;
  const picked=$$('.rr247-choice:checked'),selection=picked.map(b=>({contractId:b.dataset.contract,key:b.value}));
  if(!selection.length)return;
  if(kind!=='match'&&picked.some(b=>b.dataset.actual)&&!window.confirm(kind==='clear'?'清除勾選月份的核對狀態與實開金額？':'標記未開會清除勾選月份已填的實開金額。繼續？'))return;
  const p=state.periods.find(x=>x.id===review247.periodId),range=periodDateRange(p),error=$('#rr247Error');
  review247.busy=true;error.hidden=true;syncReview();
  try{
   const saved=await contractTx(({rows,clients,categories},at)=>ops.rentBatch({rows,clients,categories,baselines:review247.baselines,selection,kind,rates:leaseRates224(),start:range.start,end:range.end,at}));
   await loadAll();review247.baselines=clone(contracts220());
   toast(!saved.months?'勾選月份已是此狀態，沒有變更':kind==='match'?`已核對 ${saved.months} 月（${saved.records.length} 筆租約）`:kind==='missing'?`已標記 ${saved.months} 月未開`:`已清除 ${saved.months} 月核對`);
  }catch(failure){error.textContent=failure.message||'核對未儲存，請重試';error.hidden=false;}
  finally{review247.busy=false;drawReview();}
 }
 actions247.rentReview=function(){
  if(!state.periods.length){toast('請先建立期別');return}
  const periods=state.periods.slice().sort((a,b)=>Number(b.year)-Number(a.year)||Number(b.slot)-Number(a.slot));
  Object.assign(review247,{periodId:currentPeriod()?.id||periods[0].id,filter:'all',baselines:clone(contracts220()),busy:false});
  showModal('租金發票核對（依申報期）',`<p class="small muted">列出公司出租方租約在所選申報期的逐月租金。操作與合約內「逐月租金核對」相同，按下後立即儲存；空白實開會帶入應開金額，已填實開的月份核對時保留原值。個人房東與自有據點不在此列。</p>
  <div class="rr247-tools"><div class="field"><label for="rr247Period">申報期</label><select id="rr247Period" class="select">${periods.map(p=>`<option value="${esc(p.id)}" ${p.id===review247.periodId?'selected':''}>${esc(periodLabel(p))}</option>`).join('')}</select></div>
   <div class="field"><label for="rr247Filter">顯示</label><select id="rr247Filter" class="select">${Object.entries(reviewFilters).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></div>
   <output id="rr247Summary" role="status"></output></div>
  <div class="rr247-actions"><label class="cases-check219"><input type="checkbox" id="rr247All"> 全選顯示中的月份</label><span id="rr247Selected" role="status"></span>
   <button type="button" class="btn primary" data-rr247-action="match">核對勾選</button><button type="button" class="btn" data-rr247-action="missing">標記未開</button><button type="button" class="btn ghost" data-rr247-action="clear">清除核對</button></div>
  <p class="notice warn" id="rr247Error" role="alert" hidden></p><div id="rr247Body" class="rr247-body"></div>`,[{text:'關閉',value:false}],()=>{});
  $('#modalRoot .modal').classList.add('rr247-modal');
  $('#rr247Period').onchange=e=>{review247.periodId=e.target.value;drawReview();};
  $('#rr247Filter').onchange=e=>{review247.filter=e.target.value;drawReview();};
  $('#rr247All').onchange=e=>{for(const b of $$('.rr247-choice'))if(!b.disabled)b.checked=e.target.checked;syncReview();};
  $('#rr247Body').onchange=syncReview;
  for(const b of $$('[data-rr247-action]'))b.onclick=()=>runReview(b.dataset.rr247Action);
  drawReview();
 };
})();
