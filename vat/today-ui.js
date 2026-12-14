/* Customer jump is available from every view, including the narrow header. */
function openGlobalSearch(){
 const dialog=$('#customerJump226');
 if(dialog.open){$('#globalSearch').focus();return;}
 if($('#modalRoot.show')||document.querySelector('dialog[open]'))return;
 if($('#jumpViews242').getAttribute('aria-selected')==='true')$('#jumpClients242').click();
 dialog.showModal();
 renderCustomerJump226();
 $('#globalSearch').focus();
 $('#globalSearch').select();
}
function renderCustomerJump226(){
 const query=$('#globalSearch').value.trim().toLocaleLowerCase();
 if($('#jumpViews242').getAttribute('aria-selected')==='true'){
  const views=Object.entries({...vatWorkspaceLabels241,office:'事務所交辦',bookkeeping:'本期工作 · 帳務處理',expiry:'即將到期通知'}).filter(([key,label])=>
   (label+' '+key+(key==='contracts'?' 租賃 房東 自有':key==='expiry'?' 合約 租約 續約':'')).includes(query));
  $('#customerJumpCount226').textContent=views.length?'符合 '+views.length+' 項 · ↑ ↓ 選擇，Enter 開啟':'查無功能，請試試「租約」或「通知」';
  $('#customerJumpResults226').innerHTML=views.map(([key,label])=>`<li><button type="button" data-jump-view="${key}">
   <span><strong>${esc(label)}</strong></span><span>${state.view===key?'目前頁面':key==='expiry'?'通知／模板':'開啟'} ›</span>
  </button></li>`).join('');
  return;
 }
 const matches=state.clients.filter(client=>!query||[client.name,client.code,client.address,
  ...(client.contacts||[]).flatMap(contact=>[contact.name,contact.contact])].join(' ').toLocaleLowerCase().includes(query));
 const visible=matches.slice(0,30),members=new Set(pcForPeriod().map(row=>row.clientId));
 $('#customerJumpCount226').textContent=`符合 ${matches.length} 位${matches.length>visible.length?' · 顯示前 '+visible.length+' 位':''}`;
 $('#customerJumpResults226').innerHTML=visible.map(client=>`<li>
  <button type="button" data-g-client="${esc(client.id)}">
   <span><strong>${esc(client.name)}</strong><small>${esc(client.code||'')}</small></span>
   <span>${members.has(client.id)?'本期工作':'客戶資料'} <span aria-hidden="true">›</span></span>
  </button>
 </li>`).join('');
}
function bindGlobalSearch226(){
 const dialog=$('#customerJump226'),input=$('#globalSearch'),results=$('#customerJumpResults226');
 const tabs=[$('#jumpClients242'),$('#jumpViews242')],queries=['',''];
 tabs.forEach((tab,i)=>{
  tab.onclick=()=>{
   if(tab.getAttribute('aria-selected')==='true'){input.focus();return;}
   queries[1-i]=input.value;
   input.value=queries[i];
   tabs.forEach((node,j)=>{node.setAttribute('aria-selected',String(i===j));node.tabIndex=i===j?0:-1;});
   $('#jumpPanel242').setAttribute('aria-labelledby',tab.id);
   input.placeholder=i?'輸入功能名稱，例如「到期」':'名稱、代號、聯絡人或地址';
   input.setAttribute('aria-label',i?'搜尋工作台功能':'搜尋全部客戶');
   renderCustomerJump226();input.focus();input.select();
  };
  tab.onkeydown=e=>{
   const target={ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1}[e.key];
   if(target===undefined)return;
   e.preventDefault();tabs[target].click();tabs[target].focus();
  };
 });
 results.onkeydown=e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const buttons=[...results.querySelectorAll('button')],i=buttons.indexOf(e.target);
  e.preventDefault();
  (buttons[i+(e.key==='ArrowDown'?1:-1)]||input).focus();
 };
 $('.sidebar').addEventListener('keydown',e=>{
  if(!e.target.matches('.nav-btn')||e.ctrlKey||e.metaKey||e.altKey)return;
  const buttons=[...document.querySelectorAll('.sidebar .nav-btn')].filter(b=>b.getClientRects().length);
  const index=buttons.indexOf(e.target);
  const next={Home:0,End:buttons.length-1,ArrowDown:index+1,ArrowUp:index-1}[e.key];
  if(next===undefined||!buttons.length)return;
  e.preventDefault();buttons[(next+buttons.length)%buttons.length].focus();
 });
 $('#globalSearchLaunch').onclick=openGlobalSearch;
 $('#closeCustomerJump226').onclick=()=>dialog.close();
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!event.isComposing){event.preventDefault();dialog.close();}
 });
 input.oninput=event=>{if(!event.isComposing)renderCustomerJump226();};
 input.oncompositionend=renderCustomerJump226;
 input.onkeydown=event=>{
  if(event.isComposing)return;
  const first=results.querySelector('button');
  if(event.key==='ArrowDown'&&first){event.preventDefault();first.focus();}
  if(event.key==='Enter'&&first){event.preventDefault();first.click();}
 };
 results.onclick=event=>{
  const target=event.target.closest('[data-jump-view]')?.dataset.jumpView;
  if(target){
   dialog.close();
   if(target==='office'||target==='bookkeeping'){
    if(vatWorkspaceGo241('work',state.view)){
     switchWorkTab(target==='office'?'office':'main');
     if(target==='bookkeeping')document.querySelector('[data-work-focus=accounting]')?.click();
    }
   }else if(target==='expiry')openExpiry242();
   else vatWorkspaceGo241(target,state.view);
   return;
  }
  const button=event.target.closest('[data-g-client]');
  if(!button)return;
  const client=clientById(button.dataset.gClient),pc=pcForPeriod().find(row=>row.clientId===client?.id);
  if(!client)return;
  if(pc&&state.view==='work'&&pc.id===state.selectedPCId){dialog.close();return;}
  if(!allowDiscard210())return;
  if(state.view==='work')state.workDraft=null;
  dialog.close();
  if(!pc){
   if(state.view==='work')renderWork();
   openClientModal(client);
   return;
  }
  state.selectedPCId=pc.id;
  state.workFilters=[];state.workQuick229='';state.accountDoc245='';
  $('#workSearch').value='';
  state.workTab='main';
  switchView('work');
 };
}
