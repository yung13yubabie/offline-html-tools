/* VAT_BULK_BILLING246_START — batch editors for fields the single editor already owns: revenue, fees, confirmation, due date, not-applicable and late-fee rules. */
function openBulkBilling246(group,{policy,commitBulk}){
 if(!allowPeriodEntry214())return;
 const period=currentPeriod();if(!period){toast('請先選擇期別');return}if(period.status==='已結束'&&!period.unlocked){toast('此期已結束，請先解鎖再批次登記');return}
 const manual=state.settings.billingCompleteMode==='manual',linkedFeeTypes=typeof V25_LINKED_FEE_TYPES!=='undefined'?V25_LINKED_FEE_TYPES:[];
 const data=clone({periodClients:state.periodClients,periods:state.periods,receiptStatuses:state.settings.receiptStatuses}),initialRows=data.periodClients.filter(pc=>pc.periodId===period.id),initialPeriod=clone(period);
 data.billingMode=state.settings.billingCompleteMode;data.linkedFeeTypes=linkedFeeTypes;
 const names={billing:'本期款項',schedule:'繳款期限／本期不適用'},fields={
  billing:{salesRevenue214:{label:'銷售額',type:'money',action:'revenue'},bookkeepingFee:{label:'記帳費',type:'money',action:'bookkeeping'},feeAdd:{label:'新增其他費用',type:'feeAdd',action:'feeAdd'},billingConfirmed:{label:'款項已確認',type:'boolean',action:'confirm',disabled:!manual}},
  schedule:{dueDateOverride:{label:'法定繳款日',type:'date',action:'due'},notApplicable:{label:'本期不適用',type:'na',action:'na'},lawSnapshot:{label:'依目前規則重新計算滯納金',type:'law',action:'law'}}
 }[group];
 let field=Object.keys(fields).find(key=>!fields[key].disabled),busy=false,baseline='';
 const meta=()=>fields[field],root=$('#modalRoot'),title='批次'+names[group];
 const bookOf=pc=>{const books=(pc.fees||[]).filter(f=>f.name==='記帳費');return books.length?books.reduce((a,f)=>a+Number(f.amount||0),0):''};
 const dueOf=pc=>effectiveDueDate(pc,period),lawText=law=>law?`每 ${law.lateEveryDays} 日加徵 ${law.latePct}%，上限 ${law.lateMaxPct}%；逾 ${law.latePeriodDays} 日起計息 ${Object.entries(law.interestRates||{}).map(([y,r])=>y+' 年 '+r+'%').join('、')||'—'}`:'尚未保存規則';
 const valueOf=pc=>({salesRevenue214:pc.salesRevenue214??'',bookkeepingFee:bookOf(pc),billingConfirmed:!!pc.billingConfirmed,dueDateOverride:pc.dueDateOverride||'',notApplicable:!!pc.notApplicable})[field];
 showModal(title,`<div id="bulkBillingForm246" data-review-id="vat-workbench-bulkBillingForm246" data-review-name="本期款項批次編輯"><p class="bulk-work-period215">${esc(periodLabel(period))}</p><div class="bulk-work-controls215"><div class="field"><label for="bulkBillingField246">登記項目</label><select id="bulkBillingField246" class="select">${Object.entries(fields).map(([id,m])=>`<option value="${id}" ${m.disabled?'disabled':''}>${esc(m.label)}${m.disabled?'（設定為手動確認時可用）':''}</option>`).join('')}</select></div><div id="bulkBillingCommon246" class="bulk-billing-common246"></div><div class="field"><label for="bulkBillingSearch246">搜尋客戶</label><input id="bulkBillingSearch246" type="search" class="input" placeholder="代號、名稱、聯絡人"></div><div class="field"><label for="bulkBillingFilter246">顯示客戶</label><select id="bulkBillingFilter246" class="select"><option value="all">全部</option><option value="missing">尚未填寫／否</option><option value="set">已填寫／是</option></select></div></div><div class="bulk-work-selection215"><button type="button" id="bulkBillingSelect246" class="btn small">勾選符合客戶</button><button type="button" id="bulkBillingClear246" class="btn small">清除勾選</button><strong id="bulkBillingCount246" role="status"></strong></div><div class="bulk-work-table215"><table><thead><tr><th>選取</th><th>客戶</th><th>目前資料</th><th id="bulkBillingHeading246">本次登記</th></tr></thead><tbody id="bulkBillingRows246"></tbody></table><p id="bulkBillingEmpty246" class="empty" hidden>沒有符合客戶</p></div><p id="bulkBillingHelp246" class="bulk-work-help215"></p><p id="bulkBillingError246" class="notice warn" role="alert" hidden></p></div>`,[{text:'取消',value:false},{text:'儲存勾選客戶',value:true,cls:'primary'}],()=>{});
 const dialog=root.querySelector('.modal');dialog.classList.add('bulk-work-modal215','bulk-module-modal216');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);
 const save=dialog.querySelector('.modal-foot button:last-child'),error=$('#bulkBillingError246'),rows=()=>$$('#bulkBillingRows246 tr'),selected=()=>rows().filter(row=>row.querySelector('.billing-choice246').checked);
 const snapshot=()=>JSON.stringify([...dialog.querySelectorAll('.billing-choice246,.billing-value246,#bulkBillingField246,.billing-common246')].map(el=>el.type==='checkbox'?el.checked:el.value));
 function close(){if(busy)return false;if(snapshot()!==baseline&&!confirm('批次登記尚未儲存，確定捨棄這次變更？'))return false;root.classList.remove('show');root.innerHTML='';return true}
 root.querySelector('[data-close]').onclick=close;dialog.querySelector('.modal-foot button').onclick=close;root.onclick=event=>{if(event.target===root)close()};
 dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close()}else if(event.key==='Tab'){const nodes=[...dialog.querySelectorAll('button,input,select,textarea,summary')].filter(el=>!el.disabled&&el.getClientRects().length);if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes.at(-1)?.focus()}else if(!event.shiftKey&&document.activeElement===nodes.at(-1)){event.preventDefault();nodes[0]?.focus()}}});
 const canEdit=pc=>field==='notApplicable'||!pc.notApplicable&&!meta().disabled;
 function current(pc){
  const type=meta().type;if(field==='salesRevenue214')return salesRevenueText214(pc);
  if(field==='bookkeepingFee'){const v=bookOf(pc);return v===''?'未設定記帳費':money(v)+' 元'}
  if(type==='feeAdd'){const others=otherFeesOf(pc);return others.length?others.map(f=>`${f.name||'其他費用'} ${money(f.amount)} 元`).join('、'):'沒有其他費用'}
  if(type==='boolean')return pc.billingConfirmed?'已確認':'尚未確認';
  if(type==='date')return pc.dueDateOverride?fmtDate(pc.dueDateOverride)+'（個別設定）':'沿用期別 '+fmtDate(dueOf(pc));
  if(type==='na')return pc.notApplicable?'本期不適用'+(pc.notApplicableReason?'：'+pc.notApplicableReason:''):'本期適用';
  return lawText(pc.lawSnapshot);
 }
 function editor(pc){
  const c=pc.snapshot||{},label=esc((c.name||c.code||'客戶')+' '+meta().label),type=meta().type,value=valueOf(pc);
  if(type==='money')return `<input class="input billing-value246" data-billing246="value" inputmode="decimal" maxlength="22" placeholder="空白＝清除" aria-label="${label}" value="${esc(value)}">`;
  if(type==='feeAdd')return `<input class="input billing-value246" data-billing246="value" inputmode="decimal" maxlength="22" placeholder="本次金額" aria-label="${label}金額" value=""><span class="badge b-yellow billing-dup246" hidden>已有同名費用</span>`;
  if(type==='boolean')return `<select class="select billing-value246" data-billing246="value" aria-label="${label}"><option value="false" ${value?'':'selected'}>尚未確認</option><option value="true" ${value?'selected':''}>已確認</option></select>`;
  if(type==='date')return `<input class="input billing-value246" data-billing246="value" type="date" aria-label="${label}" value="${esc(value)}"><span class="small muted">空白＝沿用期別</span>`;
  if(type==='na')return `<select class="select billing-value246" data-billing246="value" aria-label="${label}"><option value="false" ${value?'':'selected'}>本期適用</option><option value="true" ${value?'selected':''}>本期不適用</option></select><input class="input billing-value246" data-billing246="reason" maxlength="4000" placeholder="不適用原因（選填）" aria-label="${label}原因" value="${esc(pc.notApplicableReason||'')}">`;
  return `<span class="small">改為：${esc(lawText(lawSnapshotFor(dueOf(pc))))}</span>`;
 }
 function common(){
  const type=meta().type,box=$('#bulkBillingCommon246');
  const apply='<button type="button" id="bulkBillingApply246" class="btn">套用至已勾選</button>';
  if(type==='money')box.innerHTML=`<div class="field"><label for="bulkBillingCommonValue246">共用${esc(meta().label)}</label><input id="bulkBillingCommonValue246" class="input billing-common246" inputmode="decimal" maxlength="22" placeholder="空白＝清除"></div>${apply}`;
  else if(type==='feeAdd')box.innerHTML=`<div class="field"><label for="bulkBillingFeeName246">費用項目</label><input id="bulkBillingFeeName246" class="input billing-common246" maxlength="200" list="bulkBillingFeeTypes246" placeholder="例如 登記規費"><datalist id="bulkBillingFeeTypes246">${linkedFeeTypes.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div><div class="field"><label for="bulkBillingCommonValue246">共用金額</label><input id="bulkBillingCommonValue246" class="input billing-common246" inputmode="decimal" maxlength="22"></div><div class="field"><label for="bulkBillingFeeNote246">備註（選填）</label><input id="bulkBillingFeeNote246" class="input billing-common246" maxlength="4000"></div>${apply}`;
  else if(type==='boolean')box.innerHTML=`<div class="field"><label for="bulkBillingCommonValue246">共用設定</label><select id="bulkBillingCommonValue246" class="select billing-common246"><option value="true">已確認</option><option value="false">尚未確認</option></select></div>${apply}`;
  else if(type==='date')box.innerHTML=`<div class="field"><label for="bulkBillingCommonValue246">共用法定繳款日</label><input id="bulkBillingCommonValue246" class="input billing-common246" type="date"></div>${apply}`;
  else if(type==='na')box.innerHTML=`<div class="field"><label for="bulkBillingCommonValue246">共用設定</label><select id="bulkBillingCommonValue246" class="select billing-common246"><option value="true">本期不適用</option><option value="false">本期適用</option></select></div><div class="field"><label for="bulkBillingCommonReason246">共用原因（選填）</label><input id="bulkBillingCommonReason246" class="input billing-common246" maxlength="4000"></div>${apply}`;
  else box.innerHTML=`<p class="small">目前規則：依各客戶繳款期限所屬年度的法規設定重新保存；其他期別與未勾選客戶不受影響。</p>`;
  const button=$('#bulkBillingApply246');if(button)button.onclick=()=>{const value=$('#bulkBillingCommonValue246').value;if(type==='money'||type==='feeAdd'){try{if(value.trim()!==''||type==='feeAdd')policy.amount(value,meta().label)}catch(e){error.textContent=e.message;error.hidden=false;return}}for(const row of selected()){const control=row.querySelector('[data-billing246="value"]');if(control){control.value=value;control.dataset.userEdited='1';control.removeAttribute('aria-invalid')}if(type==='na'){const reason=row.querySelector('[data-billing246="reason"]');reason.value=value==='true'?$('#bulkBillingCommonReason246').value:'';reason.dataset.userEdited='1'}}error.hidden=true;};
  if(type==='feeAdd')$('#bulkBillingFeeName246').oninput=duplicates;
 }
 const help={salesRevenue214:'銷售額只供通知與報表使用，不加入應收款；空白表示清除，0 為已填寫。',bookkeepingFee:'修改本期記帳費，會重新核對沖銷與後期承接餘額；空白表示移除本期記帳費。已被付款沖抵的費用若會衝突，整批不儲存。',feeAdd:'為勾選客戶各新增一筆相同項目的其他費用，金額可逐家調整。項目為暫繳稅款或營所稅時，會同步到繳納清單。',billingConfirmed:'只在設定為手動確認款項時使用，與個別明細的「本期款項資料已確認完成」相同。',dueDateOverride:'個別法定繳款日會影響逾期與滯納金試算；空白表示沿用期別設定。',notApplicable:'與個別明細「設為本期不適用」相同；恢復適用時清除原因。本期不適用的客戶不會出現在其他批次作業。',lawSnapshot:'與個別明細「依目前規則重新計算」相同，只更新勾選客戶保存的法規參數；滯納金不計入應收款。'};
 function duplicates(){const name=$('#bulkBillingFeeName246')?.value.trim()||'';for(const row of rows()){const badge=row.querySelector('.billing-dup246');if(badge)badge.hidden=!name||!otherFeesOf(initialRows.find(x=>x.id===row.dataset.pcid)).some(f=>f.name===name)}}
 function render(){
  common();$('#bulkBillingHeading246').textContent=meta().label;$('#bulkBillingHelp246').textContent=help[field];
  $('#bulkBillingRows246').innerHTML=initialRows.map(pc=>{const c=pc.snapshot||{},editable=canEdit(pc);return `<tr data-pcid="${esc(pc.id)}"><td><label class="bulk-choice-hit215"><input type="checkbox" class="bulk-choice215 billing-choice246" aria-label="勾選 ${esc(c.code||'')} ${esc(c.name||'')}" ${editable?'':'disabled'}></label></td><td><div class="bulk-client-name215">${esc(c.name||'未命名客戶')}</div><div class="bulk-client-code215">${esc(c.code||'無代號')}</div><div class="bulk-client-contact215">${esc(contactSummary(c)||'未填聯絡人')}</div>${pc.notApplicable?'<span class="badge b-gray">本期不適用</span>':''}</td><td>${esc(current(pc))}</td><td>${editor(pc)}</td></tr>`}).join('');
  for(const row of rows()){const pc=initialRows.find(x=>x.id===row.dataset.pcid),choice=row.querySelector('.billing-choice246');for(const control of row.querySelectorAll('.billing-value246')){control.disabled=!canEdit(pc);for(const type of ['input','change'])control.addEventListener(type,()=>{control.dataset.userEdited='1';choice.checked=true;control.removeAttribute('aria-invalid');count()})}choice.onchange=()=>{if(choice.checked)applyDefault(row);count()};}
  filter();
 }
 function applyDefault(row){const type=meta().type,control=row.querySelector('[data-billing246="value"]');if(!control||control.dataset.userEdited)return;const value=$('#bulkBillingCommonValue246')?.value??'';if(type==='feeAdd'&&!control.value)control.value=value;else if((type==='boolean'||type==='na')&&value)control.value=value;else if(type==='date'&&!control.value&&value)control.value=value;if(type==='na'){const reason=row.querySelector('[data-billing246="reason"]');if(!reason.dataset.userEdited&&control.value==='true'&&!reason.value)reason.value=$('#bulkBillingCommonReason246')?.value||''}}
 function count(){const all=rows(),chosen=selected(),visible=all.filter(row=>!row.hidden);$('#bulkBillingCount246').textContent=`已勾選 ${chosen.length} 家｜目前顯示 ${visible.length} 家${chosen.some(row=>row.hidden)?'（含搜尋外的勾選）':''}`;$('#bulkBillingEmpty246').hidden=visible.length>0;save.disabled=!chosen.length;}
 function filter(){const query=$('#bulkBillingSearch246').value.trim().toLowerCase(),which=$('#bulkBillingFilter246').value;for(const row of rows()){const pc=initialRows.find(x=>x.id===row.dataset.pcid),value=field==='feeAdd'?otherFeesOf(pc).length>0:field==='lawSnapshot'?!!pc.lawSnapshot:valueOf(pc),set=typeof value==='boolean'?value:String(value??'').trim()!=='';row.hidden=!!query&&![pc.snapshot?.code,pc.snapshot?.name,contactSummary(pc.snapshot||{})].join(' ').toLowerCase().includes(query)||which==='set'&&!set||which==='missing'&&set;}count()}
 $('#bulkBillingSearch246').oninput=filter;$('#bulkBillingFilter246').onchange=filter;
 $('#bulkBillingSelect246').onclick=()=>{for(const row of rows())if(!row.hidden&&!row.querySelector('.billing-choice246').disabled){row.querySelector('.billing-choice246').checked=true;applyDefault(row)}count()};
 $('#bulkBillingClear246').onclick=()=>{for(const row of rows())row.querySelector('.billing-choice246').checked=false;count()};
 $('#bulkBillingField246').onchange=event=>{const next=event.target.value;event.target.value=field;if(snapshot()!==baseline&&!confirm('切換登記項目會清空本次批次草稿，是否繼續？'))return;field=next;event.target.value=field;render();baseline=snapshot();};
 function request(){
  const type=meta().type,entries=selected().map(row=>{const pc=initialRows.find(x=>x.id===row.dataset.pcid),value=row.querySelector('[data-billing246="value"]')?.value;if(type==='na')return {pcId:pc.id,value,reason:value==='true'?row.querySelector('[data-billing246="reason"]').value:''};if(type==='law')return {pcId:pc.id,value:lawSnapshotFor(dueOf(pc))};return {pcId:pc.id,value}});
  return {periodId:period.id,action:meta().action,entries,...type==='feeAdd'?{feeName:$('#bulkBillingFeeName246').value,feeNote:$('#bulkBillingFeeNote246').value}:{}};
 }
 save.onclick=async()=>{
  if(busy)return;const input=request();error.hidden=true;
  try{policy.plan({...input,entries:input.entries.map(entry=>({...entry,feeId:uid('preview')}))},data,nowISO());}catch(e){const row=rows().find(row=>row.dataset.pcid===e.pcId),control=row?.querySelector('[data-billing246="value"]');if(control){control.setAttribute('aria-invalid','true');control.focus()}error.textContent=(row?row.querySelector('.bulk-client-name215').textContent+'：':'')+e.message;error.hidden=false;return}
  busy=true;const controls=[...dialog.querySelectorAll('input,select,textarea,button')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);
  try{const changed=await commitBulk(input,initialRows,initialPeriod);let refreshed=true;try{await loadAll()}catch{refreshed=false}baseline=snapshot();root.classList.remove('show');root.innerHTML='';toast(`已儲存 ${changed} 家客戶的${meta().label}${refreshed?'':'；畫面更新失敗，請重新整理，勿重複登記'}`);}
  catch(e){error.textContent=e.message==='選取的資料與原資料相同，無需儲存'&&field==='lawSnapshot'?'勾選客戶已使用目前規則，無需重新計算':e.message||'整批尚未儲存，請保留輸入後再試';error.hidden=false}
  finally{busy=false;for(const [el,disabled]of controls)if(el.isConnected)el.disabled=disabled;}
 };
 render();baseline=snapshot();$('#bulkBillingSearch246').focus();
}
/* VAT_BULK_BILLING246_END */
