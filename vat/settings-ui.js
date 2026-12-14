/* Settings edits stay in the form until the shared Save action succeeds. */
const settingsUI243={dirty:new Set(),removed:new Set(),saving:false,key:''};
function settingsKey243(){
 const s=state.settings;
 return JSON.stringify([s.dispatchLeadDays,s.billingCompleteMode,s.receiptStatuses,s.reminderDays,s.couriers,
  s.priorities,s.cardFields,s.rememberTheme,s.dateMode,state.laws,new Date().getFullYear()]);
}
function settingStatus243(panel){
 const ui=settingsUI243;
 if(panel)ui.dirty.add(panel.id);
 for(const b of $$('.vat-settings-nav217 button')){
  b.toggleAttribute('data-edited',ui.dirty.has(b.getAttribute('aria-controls')));
 }
 const status=$('#settingMessage243');
 if(status)status.textContent=ui.saving?'儲存中…':ui.dirty.size?ui.dirty.size+' 個分類尚未儲存':'所有變更已儲存';
}
function mountSettings243(settings,grid){
 const cards=[...grid.children],nav=vatElement214('nav','vat-settings-nav217');
 const layout=vatElement214('div','settings-layout243'),body=vatElement214('div','settings-body243');
 nav.setAttribute('aria-label','設定分類');
 grid.before(layout);layout.append(nav,body);body.append(grid);grid.classList.add('vat-settings-content217');
 const buttons=cards.map((card,i)=>{
  const heading=card.querySelector('.card-h'),title=heading.textContent.trim();
  const b=vatElement214('button','btn',title);
  b.type='button';card.id='settingPanel217-'+i;heading.id='settingHeading243-'+i;
  card.setAttribute('role','region');card.setAttribute('aria-labelledby',heading.id);
  b.setAttribute('aria-controls',card.id);
  b.onclick=()=>{
   cards.forEach((node,j)=>node.hidden=j!==i);
   buttons.forEach((node,j)=>{node.classList.toggle('active',j===i);node.setAttribute('aria-pressed',String(j===i));});
  };
  b.onkeydown=e=>{
   const next={ArrowLeft:i-1,ArrowUp:i-1,ArrowRight:i+1,ArrowDown:i+1,Home:0,End:cards.length-1}[e.key];
   if(next===undefined||e.altKey||e.metaKey||e.ctrlKey)return;
   e.preventDefault();const target=buttons[(next+cards.length)%cards.length];target.focus();target.click();
  };
  nav.append(b);return b;
 });
 buttons[0].click();
 const footer=vatElement214('div','settings-save243');
 footer.innerHTML='<span role="status" id="settingMessage243"></span><button type="button" class="btn primary" id="saveBottom243">儲存設定</button>';
 body.append(footer);
 for(const field of grid.querySelectorAll('.field')){
  const label=field.querySelector(':scope>label'),input=field.querySelector(':scope>input,:scope>select');
  if(label&&input?.id)label.htmlFor=input.id;
 }
 grid.addEventListener('input',event=>{
  if(!['motionPreference211','vatDensitySettings239'].includes(event.target.id))settingStatus243(event.target.closest('.card'));
 });
 for(const [id,host] of [['addReceiptStatusBtn','receiptStatusSettings'],['addReminderDayBtn','reminderDaysSettings'],['addCourierBtn','courierSettings']]){
  const list=$('#'+host),button=$('#'+id);
  button.onclick=()=>{
   const row=appendSetting243(list);
   settingStatus243(list.closest('.card'));
   const input=row.querySelector('input');input.focus({preventScroll:true});input.select();
   row.scrollIntoView({block:'nearest'});
  };
  list.onclick=async event=>{
   const remove=event.target.closest('[data-remove243]');
   if(!remove||settingsUI243.saving)return;
   const row=remove.closest('.setting-row243');
   if(row.dataset.statusId&&state.settings.receiptStatuses.some(s=>s.id===row.dataset.statusId)){
    if(!await confirm2('刪除收件狀態','儲存設定後，使用此狀態的舊紀錄也會清除此狀態。','刪除'))return;
   }
   if(!row.isConnected||settingsUI243.saving)return;
   if(row.dataset.statusId)settingsUI243.removed.add(row.dataset.statusId);
   const target=row.nextElementSibling||row.previousElementSibling;
   row.remove();settingStatus243(list.closest('.card'));
   (target?.querySelector('input')||button).focus();
  };
 }
 $('#saveSettingsBtn').onclick=$('#saveBottom243').onclick=saveSettings;
 settingStatus243();
}
function appendSetting243(list,value){
 const row=vatElement214('div','setting-row243');
 if(list.id==='receiptStatusSettings'){
  const item=value??{id:uid('st'),name:'新狀態',active:true};
  row.dataset.statusId=item.id;
  row.innerHTML=`<input class="input rs-name" aria-label="收件狀態名稱" value="${esc(item.name)}">
   <label><input class="rs-active" type="checkbox" ${item.active!==false?'checked':''}>啟用</label>
   <label><input class="rs-complete" type="checkbox" ${item.complete?'checked':''}>視為完成</label>`;
 }else if(list.id==='reminderDaysSettings'){
  row.innerHTML=`<label>提前 <input class="input rd-val" aria-label="提前天數" type="number" min="1" value="${esc(value??1)}"> 天</label>`;
 }else{
  row.innerHTML=`<input class="input courier-val" aria-label="快遞方式" value="${esc(value??'新方式')}">`;
 }
 const remove=vatElement214('button','btn small danger','刪除');
 remove.type='button';remove.dataset.remove243='';row.append(remove);
 list.append(row);return row;
}
function renderSettings(){
 const ui=settingsUI243,key=settingsKey243();
 if(ui.key===key||ui.dirty.size)return;
 const s=state.settings;
 syncDateMode();$('#setDispatchDays').value=s.dispatchLeadDays??'';
 $('#billingCompleteMode').value=s.billingCompleteMode||'amount';
 $('#rememberTheme').checked=s.rememberTheme!==false;
 for(const [id,rows] of [['receiptStatusSettings',s.receiptStatuses],['reminderDaysSettings',s.reminderDays],['courierSettings',s.couriers]]){
  const list=$('#'+id);list.replaceChildren();
  for(const row of rows||[])appendSetting243(list,row);
 }
 const law=state.laws.find(l=>Number(l.year)===new Date().getFullYear())||state.laws[0]||{};
 $('#lawYear').value=law.year||new Date().getFullYear();
 $('#lawInterest').value=law.interest??'';$('#lawDays').value=law.lateEveryDays??3;
 $('#lawPct').value=law.latePct??1;$('#lawMax').value=law.lateMaxPct??10;$('#lawPeriod').value=law.latePeriodDays??30;
 $('#prioritySettings').innerHTML=Object.entries(EVENT_LABELS).map(([k,n])=>`<label class="priority-row243"><span>${esc(n)}</span>
  <select class="select pri-val" data-k="${esc(k)}">${[['urgent','緊急'],['today','今天要處理'],['tracking','持續追蹤']].map(([v,t])=>
   `<option value="${v}" ${s.priorities[k]===v?'selected':''}>${t}</option>`).join('')}</select></label>`).join('');
 const fields={code:'客戶代號',name:'客戶名稱',receipt:'收件狀態',appointment:'預約收件日',payment:'付款狀態',debt:'尚欠金額',taxPaid:'繳納狀態',closed:'結案狀態',priority:'今日優先級'};
 $('#cardFieldSettings').innerHTML=Object.entries(fields).map(([k,n])=>`<label class="check-row"><input class="card-field-opt" data-k="${k}" type="checkbox" ${s.cardFields[k]!==false?'checked':''}>${n}</label>`).join('');
 ui.key=key;
}
// A confirmed status removal and all affected period records commit together.
function commitSettings243(settings,law,removed){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['settings','laws',...(removed.size?['periodClients']:[])],'readwrite');
  let stale=false;
  tx.oncomplete=resolve;
  tx.onabort=()=>reject(stale?Error('其他分頁已變更收件狀態，請重新整理後核對'):tx.error||Error('設定未能儲存'));
  const previous=tx.objectStore('settings').get(settings.id);
  const signature=rows=>JSON.stringify((rows||[]).map(r=>[r.id,r.name,r.active!==false,!!r.complete]));
  previous.onsuccess=()=>{
   if(signature(previous.result?.receiptStatuses)!==signature(state.settings.receiptStatuses)){
    stale=true;tx.abort();
   }
  };
  tx.objectStore('settings').put(settings);tx.objectStore('laws').put(law);
  if(!removed.size)return;
  const request=tx.objectStore('periodClients').openCursor();
  request.onsuccess=()=>{
   const cursor=request.result;if(!cursor)return;
   if(removed.has(cursor.value.receiptStatusId))cursor.update({...cursor.value,receiptStatusId:'',receiptStatusText:''});
   cursor.continue();
  };
 });
}
async function saveSettings(){
 const ui=settingsUI243;if(ui.saving)return;
 const previous=new Map(state.settings.receiptStatuses.map(item=>[item.id,item]));
 const receiptStatuses=[];
 for(const row of $$('#receiptStatusSettings .setting-row243')){
  const id=row.dataset.statusId,name=row.querySelector('.rs-name').value.trim();
  if(!name){
   $('.vat-settings-nav217 button').click();row.querySelector('.rs-name').focus();toast('請填寫收件狀態名稱或刪除空白列');return;
  }
  receiptStatuses.push({...previous.get(id),id,name,active:row.querySelector('.rs-active').checked,complete:row.querySelector('.rs-complete').checked});
  previous.delete(id);
 }
 if([...previous.keys()].some(id=>!ui.removed.has(id))){
  toast('收件狀態已更新，請重新整理後核對');return;
 }
 const remember=$('#rememberTheme').checked;
 const settings={...state.settings,receiptStatuses,rememberTheme:remember,theme:remember?document.documentElement.dataset.theme:'light',
  dateMode:$('#dateDisplayMode').value,dispatchLeadDays:$('#setDispatchDays').value===''?null:Number($('#setDispatchDays').value),
  billingCompleteMode:$('#billingCompleteMode').value,
  reminderDays:[...new Set($$('.rd-val').map(x=>Number(x.value)).filter(x=>x>0))].sort((a,b)=>b-a),
  couriers:$$('.courier-val').map(x=>x.value.trim()).filter(Boolean),
  priorities:Object.fromEntries($$('.pri-val').map(x=>[x.dataset.k,x.value])),
  cardFields:Object.fromEntries($$('.card-field-opt').map(x=>[x.dataset.k,x.checked])),updatedAt:nowISO()};
 const y=Number($('#lawYear').value),old=state.laws.find(l=>Number(l.year)===y);
 const law={id:String(y),year:y,interest:Number($('#lawInterest').value||0),lateEveryDays:Number($('#lawDays').value||3),
  latePct:Number($('#lawPct').value||1),lateMaxPct:Number($('#lawMax').value||10),latePeriodDays:Number($('#lawPeriod').value||30),
  createdAt:old?.createdAt||nowISO(),updatedAt:nowISO()};
 ui.saving=true;settingStatus243();
 const grid=$('.vat-settings-content217');grid.inert=true;
 const buttons=[$('#saveSettingsBtn'),$('#saveBottom243')];buttons.forEach(b=>b.disabled=true);
 let committed=false;
 try{
  await commitSettings243(settings,law,new Set(previous.keys()));committed=true;
  ui.dirty.clear();ui.removed.clear();ui.key='';sessionTheme243=document.documentElement.dataset.theme;
  vatPrefs.setItem('vatDateMode',settings.dateMode);vatPrefs.setItem('vatTheme',settings.theme);
  await loadAll();toast('設定已儲存');
 }catch(error){toast(committed?'設定已儲存，請重新整理工作台':error.message||'設定未能儲存');}
 finally{ui.saving=false;grid.inert=false;buttons.forEach(b=>b.disabled=false);settingStatus243();}
}
