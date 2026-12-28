/* VAT 2.17 global composition: preserve bound inputs/buttons and financial state. */
function vatHelp217(root=document){
 const selector='.section-subtitle,.work-focus-sub,#view-work .billing-completion210:not(.done),#salesRevenueHelp214,#view-work .tax-other-sub,.tax-linked-note,.tax-register-source,.tax-other-sub,.motion-description211,.template-inline-hint211:not(.is-warning),.page-sub:not([id]),.fee-header211>div>p';
 root.querySelectorAll(selector).forEach(node=>{
  if(node.closest('.vat-help217,.pdf-paper217,#pdfLayoutPreviewBody212')||!node.textContent.trim())return;
  const work=node.closest('#view-work'),disclosure=vatElement214('details','vat-help217'),summary=vatElement214('summary','',work?'?':'說明');
  if(work){summary.title=node.textContent.trim();summary.setAttribute('aria-label','操作說明');}
  node.before(disclosure);disclosure.append(summary,node);
 });
}
function vatWorkCompose217(){
 const detail=$('#workDetail'),head=detail?.querySelector('.detail-head'),host=$('#workSaveHost211');
 if(!detail||!head||!host||head.dataset.composed217==='1')return;head.dataset.composed217='1';
 const footer=vatElement214('footer','vat-work-footer217');footer.id='workFooter217';
 const pc=state.periodClients.find(x=>x.id===state.selectedPCId),p=currentPeriod();
 footer.append(vatElement214('span','',`${pc?.snapshot?.name||'目前客戶'} · ${p?periodLabel(p):''}`),host);detail.append(footer);
 vatWorkTabs245(detail);
 $$('[data-focus-panel]').forEach(panel=>{panel.id='workPanel217-'+panel.dataset.focusPanel;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','workTab217-'+panel.dataset.focusPanel);});
 applyWorkFocusV24(state.workFocusSection,false);vatHelp217(detail);
}
const vatWorkRenderBefore217=renderWorkDetail;
renderWorkDetail=function(){
 const old=$('#workMainPane > #workModuleGrid'),head=$('#workDetail .detail-head');
 old?.remove();
 const result=vatWorkRenderBefore217();
 if(old&&head&&head===$('#workDetail .detail-head')&&!$('#workDetail #workModuleGrid'))$('#workMainPane').prepend(old);
 if(currentPeriod()&&!currentPC()&&!$('#workDetail .detail-head')){
  // An empty search has no editable customer, but all five steps stay reachable.
  const detail=$('#workDetail');
  detail.insertAdjacentHTML('afterbegin',moduleSummaryGridV24());
  vatWorkTabs245(detail);
  for(const button of $$('#workModuleGrid [data-work-focus]'))button.onclick=()=>applyWorkFocusV24(button.dataset.workFocus);
  applyWorkFocusV24(state.workFocusSection,false);
 }else vatWorkCompose217();
 return result;
};
applyWorkFocusV24=function(id,scroll=true){
 if(scroll&&id==='accounting'&&workDirty210()){toast('請先儲存本期工作，再進入帳務處理');return;}
 if(id!=='accounting'&&scroll&&state.workFocusSection==='accounting'&&(state.accountDoc245||['done','open','return'].includes(state.workQuick229))){
  state.accountDoc245='';state.workQuick229='';state.workFocusSection=id;renderWork();return;
 }
 const selected=({notes:'receipt',carry:'billing'}[id]||id||'receipt');state.workFocusSection=selected;
 $('#workModuleGrid')?.classList.remove('focus-hidden');$('#workFocusPanels')?.classList.add('active');
 $$('[data-focus-panel]').forEach(x=>x.classList.toggle('active',x.dataset.focusPanel===selected));
 $$('[data-work-focus]').forEach(b=>{const active=b.dataset.workFocus===selected;b.classList.toggle('is-current217',active);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});
 alignAccounting244();
 if(scroll)$('#workModuleGrid')?.scrollIntoView({behavior:'auto',block:'nearest'});
};
function vatGlobalMount217(){
 document.body.classList.add('vat-ui217');
 const nav=$('.sidebar'),groups=[['每日處理',['today','calendar','cases','contracts','work','wh']],['資料與輸出',['clients','templates','pdf']],['管理',['backup','settings']]];
 const nodes=new Map($$('.sidebar .nav-btn').map(b=>[b.dataset.view,b]));nodes.get('pdf').querySelector('span:last-child').textContent='列印編輯';
 nav.querySelectorAll('.nav-section-label,.side-divider').forEach(n=>n.remove());
 for(const [name,ids]of groups){nav.append(vatElement214('div','nav-section-label',name));for(const id of ids){const b=nodes.get(id);if(b){b.setAttribute('aria-label',b.textContent.trim());b.title=b.textContent.trim();nav.append(b);}}}
 nav.setAttribute('aria-label','營業稅工作台主導覽');
 $('#globalSearch')?.setAttribute('aria-label','搜尋全部客戶');
 // Settings becomes a category workspace; existing controls and save behavior are retained.
 const settings=$('#view-settings'),grid=settings?.querySelector(':scope>.grid');
 if(grid)mountSettings243(settings,grid);
 // Restore stays visually separated from export and keeps its safety text visible.
 $('#view-backup')?.querySelectorAll(':scope>.grid>.card').forEach((card,i)=>{const h=card.querySelector('.card-h');if(h)h.dataset.step217=String(i+1);});
 vatWorkCompose217();vatHelp217();
 const observer=new MutationObserver(records=>{const roots=new Set();for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1&&!n.closest('.vat-help217,.pdf-paper217,#printRoot'))roots.add(n);for(const n of roots)vatHelp217(n);});
 observer.observe($('.app'),{subtree:true,childList:true});
}
const vatSwitchBefore217=switchView;
switchView=function(v){const result=vatSwitchBefore217(v);$$('.sidebar .nav-btn').forEach(b=>{if(b.dataset.view===state.view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});return result;};
const vatWireBefore217=wire;
wire=function(){vatWireBefore217();vatGlobalMount217();};
function vatWorkTabs245(detail){
 const tabs=detail.querySelector('#workModuleGrid');if(tabs){tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','本期工作項目');$('#workMainPane').prepend(tabs);}
 $$('[data-work-focus]').forEach((b,i)=>{b.setAttribute('role','tab');b.id='workTab217-'+b.dataset.workFocus;b.setAttribute('aria-controls','workPanel217-'+b.dataset.workFocus);b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const all=$$('[data-work-focus]');const n=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length;all[n].focus();all[n].click();});});
}
