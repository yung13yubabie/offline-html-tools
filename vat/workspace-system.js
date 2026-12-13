/* Shared workspace routes. Every destination is an existing view and renderer.
 * Related actions use stable customer IDs; they never duplicate records or write data. */
const vatWorkspaceRoutes241={
 today:['calendar','cases','contracts','work','accounting'],
 calendar:['today','cases','contracts','pdf'],
 cases:['calendar','contracts','work','clients','pdf'],
 contracts:['calendar','cases','work','clients','pdf'],
 work:['accounting','cases','contracts','clients','templates','pdf'],
 accounting:['today','work','clients','templates','pdf'],
 clients:['work','accounting','cases','contracts','pdf'],
 templates:['work','accounting','today','clients'],
 pdf:['work','cases','contracts','calendar','backup'],
 backup:['settings','clients','pdf','today'],
 settings:['backup','work','templates','today']
};
const vatWorkspaceLabels241={today:'今日待辦',calendar:'日曆記事',cases:'案件',contracts:'租約與合約',work:'本期工作',accounting:'帳務處理',clients:'客戶庫',templates:'通知／模板',pdf:'列印編輯',backup:'備份／匯入',settings:'設定'};
function vatWorkspaceClient241(view){
 let id='';
 if(view==='work'&&state.workTab==='main')id=currentPC()?.clientId;
 if(view==='accounting')id=state.periodClients.find(pc=>pc.id===state.accountingPCId&&pc.periodId===state.periodId)?.clientId;
 if(view==='cases')id=caseRuntime219.clientId;
 if(view==='contracts')id=contractRuntime220.clientId;
 if(view==='calendar')id=state.calendarFilters?.clientId;
 return id?clientById(id):null;
}
function vatWorkspaceCanCarry241(target,client,source){
 if(!client)return false;
 if(['cases','contracts','calendar','clients'].includes(target))return true;
 if(['work','accounting'].includes(target))return pcForPeriod().some(pc=>pc.clientId===client.id);
 return target==='pdf'&&['cases','contracts'].includes(source);
}
function vatWorkspaceGo241(target,source,clientId=''){
 if(!Object.hasOwn(vatWorkspaceRoutes241,target)||state.view!==source)return false;
 const client=clientId?clientById(clientId):null;
 if(clientId&&!client){toast('找不到原客戶，請重新選擇');return false;}
 const carry=vatWorkspaceCanCarry241(target,client,source);
 // The original guarded navigation owns discard prompts and page activation.
 const destination=document.querySelector('.sidebar .nav-btn[data-view="'+target+'"]');
 if(!destination)return false;
 destination.click();if(state.view!==target)return false;
 if(!carry)return true;
 const id=client.id,pc=pcForPeriod().find(row=>row.clientId===id);
 if(target==='work'&&pc){state.selectedPCId=pc.id;state.workFilters=[];state.workQuick229='';$('#workSearch').value='';state.workTab='main';renderWork();}
 else if(target==='accounting'&&pc){state.accountingPCId=pc.id;state.accountingFocus=null;state.accountingSearch='';$('#accountingSearch').value='';$('#accountingStatus223').value='';renderAccounting();}
 else if(target==='cases'){Object.assign(caseRuntime219,{query:'',clientId:id,status:'all',page:1});$('#casesSearch219').value='';renderCases219();}
 else if(target==='contracts'){Object.assign(contractRuntime220,{query:'',clientId:id,categoryId:'',year:'',status:'all',page:1});$('#contractSearch220').value='';renderContracts220();}
 else if(target==='calendar'){state.calendarFilters={q:'',clientId:id,from:'',to:''};renderCalendar();}
 else if(target==='clients'){openClientModal(client);}
 else if(target==='pdf'){const scope=$('#pdfScope');scope.value=source==='cases'?'casesDetail':'contractsDetail';scope.dispatchEvent(new Event('change',{bubbles:true}));const filter=$('#pdfRecordClient232');filter.value=id;filter.dispatchEvent(new Event('change',{bubbles:true}));}
 return true;
}
function vatWorkspaceMenu241(view,menu){
 const client=vatWorkspaceClient241(view),content=menu.querySelector('div');
 content.replaceChildren();
 const hint=document.createElement('div');hint.className='ws-context241';hint.textContent=client?'目前客戶：'+client.name:'相關功能（保留各頁原有條件）';content.append(hint);
 for(const target of vatWorkspaceRoutes241[view]){
  const carry=vatWorkspaceCanCarry241(target,client,view),button=document.createElement('button');button.type='button';button.dataset.wsTarget241=target;button.dataset.wsClient241=carry?client.id:'';
  const name=document.createElement('span');name.textContent=vatWorkspaceLabels241[target];button.append(name);
  const note=document.createElement('small');note.textContent=carry?'同一客戶 · '+(target==='pdf'?'完整明細':target==='clients'?'基本資料':'定位來源'):'開啟功能頁';button.append(note);
  button.onclick=()=>{if(vatWorkspaceGo241(target,view,button.dataset.wsClient241))menu.open=false;};content.append(button);
 }
}
function vatWorkspaceMount241(){
 const main=$('.main');if(!main)return;
 const measure=()=>{const n=main.clientWidth,mode=n>=1160?'wide':n>=740?'medium':'narrow';if(main.dataset.space241!==mode)main.dataset.space241=mode;};
 measure();new ResizeObserver(measure).observe(main);
 for(const [view] of Object.entries(vatWorkspaceRoutes241)){
  const root=$('#view-'+view),head=root?.querySelector(':scope>.page-head');if(!root||!head)continue;
  root.dataset.layout241=view;
  const actions=head.querySelector(':scope>.actions');if(!actions||actions.querySelector('.ws-related241'))continue;
  const menu=document.createElement('details');menu.className='ws-related241';menu.dataset.wsView241=view;
  const summary=document.createElement('summary');summary.textContent='相關作業';summary.setAttribute('aria-label','相關作業：'+vatWorkspaceLabels241[view]);
  const content=document.createElement('div');menu.append(summary,content);actions.append(menu);
  menu.addEventListener('toggle',()=>{if(menu.open){for(const other of document.querySelectorAll('.ws-related241[open]'))if(other!==menu)other.open=false;vatWorkspaceMenu241(view,menu);}});
  menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){event.preventDefault();event.stopPropagation();menu.open=false;summary.focus();}});
 }
 document.addEventListener('click',event=>{for(const menu of document.querySelectorAll('.ws-related241[open]'))if(!menu.contains(event.target))menu.open=false;});
}
const vatWorkspaceWireBefore241=wire;
wire=function(){vatWorkspaceWireBefore241();vatWorkspaceMount241();};
