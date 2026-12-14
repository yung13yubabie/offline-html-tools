/* VAT_PERIOD_FEATURES214_START */
// Per-period values only. Existing client master notes and period-client notes stay independent.
const MAX_SHARED_MESSAGES214=20,MAX_SHARED_MESSAGE_LENGTH214=4000;
function sharedMessages214(period){
 const value=period?.sharedMessages214;if(value==null)return [''];
 if(!Array.isArray(value)||value.length>MAX_SHARED_MESSAGES214||value.some(x=>typeof x!=='string'||x.length>MAX_SHARED_MESSAGE_LENGTH214))throw new Error('共用備註格式錯誤：最多 20 則，每則最多 4000 字');
 return value.length?value.slice():[''];
}
function salesRevenueValue214(raw){
 if(raw==null||raw==='')return '';if(typeof raw!=='number'&&typeof raw!=='string')throw new Error('銷貨收入格式錯誤');
 const text=String(raw).trim();if(!text)return '';
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text))throw new Error('銷貨收入請填 0 以上的金額，最多兩位小數');
 const clean=text.replace(/,/g,''),parts=clean.split('.'),cents=Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0'));
 if(!Number.isSafeInteger(cents)||cents>99999999999999)throw new Error('銷貨收入超出範圍，最多 999,999,999,999.99');
 return cents/100;
}
function salesRevenueText214(pc){const value=salesRevenueValue214(pc?.salesRevenue214);return value===''?'尚未填寫':Number(value).toLocaleString('zh-TW',{maximumFractionDigits:2})}
function periodVariables214(pc,p){const notes=sharedMessages214(p),vars={銷貨收入:salesRevenueText214(pc),本期共用備註:notes.filter(x=>x.trim()).join('\n\n')};for(let i=1;i<=MAX_SHARED_MESSAGES214;i++)vars['共用備註'+i]=notes[i-1]||'';return vars}
for(const key of ['銷貨收入','本期共用備註',...Array.from({length:MAX_SHARED_MESSAGES214},(_,i)=>'共用備註'+(i+1))]){if(!VARS.includes(key))VARS.push(key);VAR_SOURCE[key]=key==='銷貨收入'?'本期工作／客戶清單 → 本期銷貨收入（未填與 0 分開顯示）':key==='本期共用備註'?'本期設定 → 所有非空白共用備註，依順序合併':'本期設定 → 第 '+key.slice(4)+' 則共用備註；未設定時留空';}
const templateContextBefore214=templateContext;
let tokenRender214=null,tokenCounter214=0;
templateContext=function(pc=currentPC(),p=currentPeriod()){const vars=periodVariables214(pc,p),base=templateContextBefore214(pc,p);if(base.欠缺文件明細!=null)vars.欠缺文件明細=base.欠缺文件明細;if(tokenRender214)for(const key of Object.keys(vars)){const token=tokenRender214.prefix+tokenRender214.values.length+'\uE001';tokenRender214.values.push([token,String(vars[key])]);vars[key]=token}return {...base,...vars}};
// Insert common messages once, after the legacy placeholder loop, so braces stay literal.
const applyPeriodTokensBefore214=applyTemplate;
applyTemplate=function(type,text,pc=currentPC(),p=currentPeriod()){const haystack=String(text||'')+JSON.stringify(pc||{})+JSON.stringify(p||{});let prefix;do{prefix='\uE000vat214_'+(++tokenCounter214)+'_'}while(haystack.includes(prefix));const runtime={prefix,values:[]},before=tokenRender214;tokenRender214=runtime;let out;try{out=applyPeriodTokensBefore214(type,text,pc,p)}finally{tokenRender214=before}for(const [token,value] of runtime.values)out=String(out).split(token).join(value);return out};
const renderPeriodVariablesBefore214=renderVariableChips;
renderVariableChips=function(){renderPeriodVariablesBefore214();const count=Math.max(2,sharedMessages214(currentPeriod()).length);$$('#variableChips [data-var]').forEach(button=>{const match=button.dataset.var.match(/^共用備註(\d+)$/);if(match&&Number(match[1])>count)button.closest('.var-item').style.display='none'})};
const prepareRevenueBefore214=preparedPC210;
preparedPC210=function(obj,old=null){const pc=prepareRevenueBefore214(obj,old);if(Object.prototype.hasOwnProperty.call(pc,'salesRevenue214'))pc.salesRevenue214=salesRevenueValue214(pc.salesRevenue214);return pc};
const validatePeriodFeaturesBefore214=validateBackup210;
validateBackup210=function(b){validatePeriodFeaturesBefore214(b);for(const p of b.data.periods||[])sharedMessages214(p);for(const pc of b.data.periodClients||[])if(Object.prototype.hasOwnProperty.call(pc,'salesRevenue214'))salesRevenueValue214(pc.salesRevenue214)};
const renderBillingRevenueBefore214=renderBillingBody;
renderBillingBody=function(pc,p){return `<section class="sales-revenue214"><div class="field"><label for="wSalesRevenue214">本期銷貨收入</label><input class="input money" id="wSalesRevenue214" inputmode="decimal" maxlength="20" value="${esc(pc.salesRevenue214??'')}" placeholder="尚未填寫" aria-describedby="salesRevenueHelp214"><div class="small muted" id="salesRevenueHelp214">依本期記錄，通知模板可插入 {銷貨收入}；不加入應收款或稅金計算。</div></div></section>`+renderBillingRevenueBefore214(pc,p)};
const captureRevenueBefore214=captureWorkForm210;
captureWorkForm210=function(){const pc=captureRevenueBefore214();if(pc&&$('#wSalesRevenue214'))pc.salesRevenue214=$('#wSalesRevenue214').value;return pc};
const persistRevenueBefore214=persistWork210;
persistWork210=async function(pc,old){if(Object.prototype.hasOwnProperty.call(pc,'salesRevenue214'))pc.salesRevenue214=salesRevenueValue214(pc.salesRevenue214);return persistRevenueBefore214(pc,old)};
const clientRevenueCardBefore214=clientCardHtml;
clientCardHtml=function(pc,p){return clientRevenueCardBefore214(pc,p).replace(/<\/div>$/,()=>`${clientProfile239(periodProfile239(pc),'card')}<div class="client-sales214"><span>本期銷貨收入</span><strong>${esc(salesRevenueText214(pc))}</strong></div></div>`)};
function sharedMessagesMarkup214(period){return `<section class="period-shared-messages214"><div class="section-title">本期共用備註</div><p class="small muted">此期所有客戶共用；通知模板可插入 {本期共用備註} 或 {共用備註1}、{共用備註2}。不影響個別客戶的本期補充事項。</p><div id="sharedMessageRows214">${sharedMessages214(period).map((text,i)=>sharedMessageRow214(text,i)).join('')}</div><button type="button" class="btn small" id="addSharedMessage214">新增一則備註</button></section>`}
function sharedMessageRow214(text,i){return `<div class="shared-message-row214"><div class="field"><label for="sharedMessage214_${i+1}">共用備註 ${i+1}<span class="small muted">　{共用備註${i+1}}</span></label><textarea id="sharedMessage214_${i+1}" class="textarea shared-message-text214" maxlength="4000" rows="3">${esc(text)}</textarea></div><button type="button" class="btn small danger" data-remove-shared214="${i}" aria-label="刪除共用備註 ${i+1}">刪除</button></div>`}
function collectSharedMessages214(){return $$('.shared-message-text214').map(x=>x.value)}
function bindSharedMessages214(){
 const render=rows=>{$('#sharedMessageRows214').innerHTML=rows.map((text,i)=>sharedMessageRow214(text,i)).join('');bindSharedMessages214()};
 $('#addSharedMessage214').disabled=$$('.shared-message-text214').length>=MAX_SHARED_MESSAGES214;
 $('#addSharedMessage214').onclick=()=>{const rows=collectSharedMessages214();if(rows.length>=MAX_SHARED_MESSAGES214)return;rows.push('');render(rows);$$('.shared-message-text214').at(-1)?.focus()};
 $$('[data-remove-shared214]').forEach(button=>button.onclick=()=>{const rows=collectSharedMessages214(),index=Number(button.dataset.removeShared214);if(rows[index]?.trim()&&!window.confirm('確定移除這則共用備註？其他備註的編號會依順序前移。'))return;rows.splice(index,1);render(rows.length?rows:[''])});
}
// The legacy modal closes immediately after an async callback. These forms keep drafts and errors visible.
function guardedPeriodModal214(title,html,save,label='儲存',locked=false){
 showModal(title,html,[{text:locked?'關閉':'取消',value:false},...locked?[]:[{text:label,value:true,cls:'primary'}]],()=>{});
 if(typeof syncWorkDates229==='function')syncWorkDates229();
 const root=$('#modalRoot'),dialog=root.querySelector('.modal'),snapshot=()=>JSON.stringify([...dialog.querySelectorAll('input,textarea,select')].map(x=>x.type==='checkbox'?x.checked:x.value));let baseline=snapshot(),busy=false;
 const error=document.createElement('p');error.className='notice warn';error.id='periodError214';error.hidden=true;error.setAttribute('role','alert');dialog.querySelector('.modal-body').append(error);
 const close=()=>{if(busy)return;if(snapshot()!==baseline&&!window.confirm('本期設定尚未儲存，確定捨棄這次變更？'))return;root.classList.remove('show');root.innerHTML=''};
 root.querySelector('[data-close]').onclick=close;root.querySelector('.modal-foot button').onclick=close;root.onclick=e=>{if(e.target===root)close()};
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}});
 if(locked){dialog.querySelectorAll('input,textarea,select,[data-remove-shared214],#addSharedMessage214').forEach(x=>x.disabled=true);return}
 const button=root.querySelector('.modal-foot button:last-child');button.onclick=async()=>{if(busy)return;busy=true;const controls=[...dialog.querySelectorAll('input,textarea,select,button')].map(el=>[el,el.disabled]);for(const [el] of controls)el.disabled=true;error.hidden=true;try{await save();baseline=snapshot();root.classList.remove('show');root.innerHTML=''}catch(e){error.textContent=e.message||'儲存失敗，請保留目前內容後再試';error.hidden=false}finally{busy=false;for(const [el,disabled] of controls)if(el.isConnected)el.disabled=disabled}};
}
function periodFormValues214(prefix){
 const read=name=>$('#'+prefix+name).value,remit=read('Remit'),dispatch=read('DispatchDate'),due=read('Due'),lead=read('Dispatch');
 if(!validDate210(remit))throw new Error('請設定有效的本期最晚匯款日');if(dispatch&&!validDate210(dispatch))throw new Error('最晚寄出日格式錯誤');if(due&&!validDate210(due))throw new Error('法定繳款日格式錯誤');if(lead!==''&&(!/^\d+$/.test(lead)||Number(lead)>3650))throw new Error('往前天數請填 0～3650 的整數');
 return {latestRemitDate:remit,latestDispatchDate:dispatch,dispatchLeadDaysOverride:lead===''?null:Number(lead),dueDate:due,sharedMessages214:sharedMessages214({sharedMessages214:collectSharedMessages214()})};
}
function periodDateFields214(prefix,p){return `<div class="form-grid two"><div class="field"><label for="${prefix}Remit">本期共用最晚匯款日</label><input id="${prefix}Remit" class="input" type="date" value="${esc(p.latestRemitDate||'')}"></div><div class="field"><label for="${prefix}DispatchDate">本期最晚寄出日</label><input id="${prefix}DispatchDate" class="input" type="date" value="${esc(p.latestDispatchDate||'')}"></div><div class="field"><label for="${prefix}Dispatch">未填最晚寄出日時，自動往前幾天</label><input id="${prefix}Dispatch" class="input" type="number" min="0" max="3650" step="1" placeholder="沿用平常設定" value="${esc(p.dispatchLeadDaysOverride??'')}"></div><div class="field"><label for="${prefix}Due">法定繳款日</label><input id="${prefix}Due" class="input" type="date" value="${esc(p.dueDate||'')}"></div></div>`}
function allowPeriodEntry214(){if(!workDirty210())return true;if(!allowDiscard210())return false;renderWorkDetail();return true}
const periodManagerBefore214=openPeriodManager;
openPeriodManager=function(){if(allowPeriodEntry214())return periodManagerBefore214()};
openPeriodSettings=function(p){
 if(!p||!allowPeriodEntry214())return;const locked=p.status==='已結束'&&!p.unlocked,initialUpdated=p.updatedAt||'',html=periodDateFields214('ep',{...p,dueDate:p.dueDate||statutoryDueDate(p.year,p.slot)})+sharedMessagesMarkup214(p)+`<div class="hr"></div><div class="strong">本期優先級</div><div class="grid grid-2">${Object.entries(EVENT_LABELS).map(([k,n])=>`<div class="field"><label>${esc(n)}</label><select class="select ep-pri" data-k="${esc(k)}"><option value="">沿用平常設定</option>${[['urgent','緊急'],['today','今天要處理'],['tracking','持續追蹤']].map(([v,label])=>`<option value="${v}" ${p.priorityOverrides?.[k]===v?'selected':''}>${label}</option>`).join('')}</select></div>`).join('')}</div>${locked?'<p class="notice warn">此期已結束，請先解鎖再修改本期設定與共用備註。</p>':''}`;
 guardedPeriodModal214(`本期設定｜${periodLabel(p)}`,html,async()=>{const values=periodFormValues214('ep'),latest=await getOne('periods',p.id);if(!latest)throw new Error('此期已不存在');if(latest.status==='已結束'&&!latest.unlocked)throw new Error('此期已結束，請先解鎖');if((latest.updatedAt||'')!==initialUpdated)throw new Error('本期資料已更新，請關閉後重新開啟設定，避免覆寫其他變更');const next={...latest,...values,priorityOverrides:Object.fromEntries($$('.ep-pri').filter(x=>x.value).map(x=>[x.dataset.k,x.value])),updatedAt:nowISO()};if(next.status==='已結束'&&next.unlocked){next.unlocked=false;next.relockedAt=nowISO();next.unlockHistory=clone(next.unlockHistory||[]);const h=next.unlockHistory.at(-1);if(h&&!h.relockedAt)h.relockedAt=next.relockedAt}await put('periods',next);await loadAll();toast('本期設定與共用備註已儲存')},'儲存',locked);if(!locked)bindSharedMessages214();
};
function newPeriodClient214(c,p){const t=nowISO(),fees=[];if(c.bookkeepingFee!==''&&c.bookkeepingFee!=null)fees.push({id:uid('fee'),name:'記帳費',amount:Number(c.bookkeepingFee||0),note:'',createdAt:t,updatedAt:t});return preparedPC210({id:p.id+'::'+c.id,periodId:p.id,clientId:c.id,snapshot:{code:c.code,name:c.name,businessItem:c.businessItem||'',bookkeepingFee:c.bookkeepingFee??'',businessStatus:clientBusinessStatus(c),businessStatusExplicit:clientBusinessStatus(c)!=='',pauseStart:c.pauseStart||'',pauseEnd:c.pauseEnd||'',address:c.address,courier:c.courier,contacts:clone(c.contacts||[]),note:c.note||'',filingMethod:c.filingMethod||'',stickerCountAtPeriodStart:clientStickerCount(c),shippingPreset:normalizeShip(c.shippingPreset||{})},preShipping:normalizeShip(c.shippingPreset||{}),shippingHistory:[],preShippingChangeHistory:[],notApplicable:false,notApplicableReason:'',appointmentDate:'',receiptNote:'',receiptStatusHistory:[],receiptStatusId:state.settings.receiptStatuses.find(s=>s.name==='未收到')?.id||state.settings.receiptStatuses[0]?.id||'',dispatchLeadDaysOverride:null,taxAmount:'',salesRevenue214:'',fees,payments:[],carryInvoiceForward:false,priorCarryInvoiceHandled:false,billingConfirmed:false,taxPaid:false,taxPaidDate:'',taxPaidAmount:'',plannedTaxPayDate:'',caseClosed:false,notes:'',scheduleHistory:[],dueDateOverride:'',lawSnapshot:lawSnapshotFor(p.dueDate||statutoryDueDate(p.year,p.slot)),createdAt:t,updatedAt:t});}
openNewPeriodModal=function(){
 if(!allowPeriodEntry214())return;const year=new Date().getFullYear(),yearText=currentDateMode()==='roc'?'民國年度':'西元年度',html=`<div class="form-grid two"><div class="field"><label for="npYear">${yearText}</label><input id="npYear" class="input" type="number" value="${esc(displayYearNumber(year))}"></div><div class="field"><label for="npSlot">期別</label><select id="npSlot" class="select">${PERIOD_SLOTS.map((x,i)=>`<option value="0${i+1}">${x[1]}</option>`).join('')}</select></div></div>`+periodDateFields214('np',{dueDate:statutoryDueDate(year,'01')})+sharedMessagesMarkup214({});
 guardedPeriodModal214('建立新一期',html,async()=>{const rawYear=$('#npYear').value;if(!/^\d{1,4}$/.test(rawYear))throw new Error('請填寫有效年度');const year=Number(rawYear)+(currentDateMode()==='roc'?1911:0),slot=$('#npSlot').value;if(year<1||year>9998||Number(slot)<1||Number(slot)>6)throw new Error('年度或期別超出範圍');const periods=await getAll('periods');if(periods.some(p=>Number(p.year)===year&&Number(p.slot)===Number(slot)))throw new Error('這一期已存在');const values=periodFormValues214('np'),t=nowISO(),p={id:year+'-'+slot,year,slot,status:'尚未開始',...values,dueDate:values.dueDate||statutoryDueDate(year,slot),priorityOverrides:{},unlockHistory:[],createdAt:t,updatedAt:t},clients=await getAll('clients'),eligible=clients.filter(c=>clientEligibleForPeriod(c,p)),ops=[{store:'periods',value:p},...eligible.map(c=>({store:'periodClients',value:newPeriodClient214(c,p)}))];await writeBatch210(ops);state.periodId=p.id;vatPrefs.setItem('vatCurrentPeriod',p.id);await loadAll();toast(`新期別已建立｜加入 ${eligible.length} 位，略過 ${clients.length-eligible.length} 位`)},'建立');bindSharedMessages214();const sync=()=>{const yy=Number($('#npYear').value)+(currentDateMode()==='roc'?1911:0);$('#npDue').value=statutoryDueDate(yy,$('#npSlot').value)};$('#npYear').onchange=sync;$('#npSlot').onchange=sync;sync();
};
function openRevenueEditor214(pcId){
 if(!allowDiscard210())return;const pc=state.periodClients.find(x=>x.id===pcId),p=state.periods.find(x=>x.id===pc?.periodId);if(!pc||!p)return;const locked=p.status==='已結束'&&!p.unlocked;
 guardedPeriodModal214('本期銷貨收入｜'+(pc.snapshot?.name||''),`<p>${esc(periodLabel(p))}</p><div class="field"><label for="quickSalesRevenue214">銷貨收入</label><input id="quickSalesRevenue214" class="input money" inputmode="decimal" maxlength="20" value="${esc(pc.salesRevenue214??'')}" placeholder="尚未填寫"></div><p class="small muted">可填 0；留空表示尚未填寫。只記錄本期銷貨收入，不加入應收款。</p>${locked?'<p class="notice warn">此期已結束，請先解鎖再修改。</p>':''}`,async()=>{const value=salesRevenueValue214($('#quickSalesRevenue214').value),latest=await getOne('periodClients',pcId),period=await getOne('periods',p.id);if(!latest||!period)throw new Error('客戶或期別已不存在');if(period.status==='已結束'&&!period.unlocked)throw new Error('此期已結束，請先解鎖');const next=await persistWork210({...latest,salesRevenue214:value},latest);await loadAll();toast('本期銷貨收入已儲存')},'儲存',locked);
}
const renderClientsRevenueBefore214=renderClients;
renderClients=function(){renderClientsRevenueBefore214();const table=$('#clientTable table');if(!table)return;for(const [i,row] of [...table.tHead.rows].entries()){const th=document.createElement('th');th.textContent=i===0?'本期銷貨收入':'';th.className='client-sales-column214';row.insertBefore(th,row.lastElementChild)}for(const row of table.tBodies[0].rows){const clientId=row.querySelector('[data-edit-client]')?.dataset.editClient,pc=state.periodClients.find(x=>x.clientId===clientId&&x.periodId===state.periodId),cell=document.createElement('td');cell.className='client-sales-column214 money';if(pc){const button=document.createElement('button');button.className='revenue-edit214';button.type='button';button.setAttribute('aria-label','編輯本期銷貨收入：'+salesRevenueText214(pc));button.textContent=salesRevenueText214(pc);button.title='編輯 '+periodLabel(currentPeriod())+' 銷貨收入';button.onclick=()=>openRevenueEditor214(pc.id);cell.append(button)}else cell.textContent='未加入本期';row.insertBefore(cell,row.lastElementChild)
 const headings=table.tHead.rows[0].cells;
 for(let i=2;i<row.cells.length-1;i++){
  row.cells[i].dataset.label=headings[i].textContent.replace(/[↑↓↕▲▼]/g,'').trim();
 }
}};
/* VAT_PERIOD_FEATURES214_END */
