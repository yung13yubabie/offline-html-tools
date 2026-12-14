/* View-only preferences, no source data migration. */
function vatDensityMount239(){
 const allowed=['compact','normal','comfortable'];
 let value=vatPrefs.getItem('vatDensity239')||'compact';if(!allowed.includes(value))value='compact';
 const select=document.createElement('select');select.id='vatDensity239';select.className='select';select.setAttribute('aria-label','資訊密度');
 for(const [key,label] of [['compact','緊湊'],['normal','標準'],['comfortable','舒適']])select.add(new Option(label,key));
 select.value=value;document.body.dataset.vatDensity239=value;
 const label=document.createElement('label');label.className='field vat-density-settings239';label.textContent='工作台資訊密度';
 const settingsSelect=select.cloneNode(true);settingsSelect.id='vatDensitySettings239';settingsSelect.value=value;label.append(settingsSelect);
 document.querySelector('#dateDisplayMode').closest('.card-b').prepend(label);
 function apply(v){document.body.dataset.vatDensity239=v;select.value=v;settingsSelect.value=v;vatPrefs.setItem('vatDensity239',v);}
 select.onchange=()=>apply(select.value);settingsSelect.onchange=()=>apply(settingsSelect.value);
 const util=document.querySelector('.topbar .top-utilities');if(util)util.prepend(select);else document.querySelector('.topbar')?.append(select);
}
function vatMaxButton239(node,header,id){
 const button=document.createElement('button');button.type='button';button.className='btn small';button.id=id;button.textContent='最大化';button.setAttribute('aria-pressed','false');
 button.onclick=()=>{const active=node.toggleAttribute('data-max239');button.setAttribute('aria-pressed',String(active));button.textContent=active?'還原':'最大化';};
 header.insertBefore(button,header.lastElementChild);return button;
}
const vatOpenTaskBefore239=openTask210;
openTask210=function(...args){
 const result=vatOpenTaskBefore239(...args),dialog=$('#taskDialog210');if(!dialog?.open||dialog.querySelector('#taskMax239'))return result;
 dialog.removeAttribute('data-max239');
 const width=()=>Math.min(innerWidth,Math.max(Math.min(480,innerWidth),Number(vatPrefs.getItem('vatTaskWidth239'))||760));
 const handle=document.createElement('button');handle.type='button';handle.className='task-resize239';handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label','調整待辦面板寬度');handle.setAttribute('aria-valuemin',String(Math.min(480,innerWidth)));handle.setAttribute('aria-valuemax',String(innerWidth));
 function setWidth(n,save=false){n=Math.round(Math.min(innerWidth,Math.max(Math.min(480,innerWidth),n)));dialog.style.setProperty('--task-width239',n+'px');handle.setAttribute('aria-valuenow',String(n));if(save)vatPrefs.setItem('vatTaskWidth239',String(n));}
 setWidth(width());dialog.prepend(handle);
 handle.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();handle.setPointerCapture(e.pointerId);const start=e.clientX,old=dialog.getBoundingClientRect().width;handle.onpointermove=move=>setWidth(old+start-move.clientX);handle.onpointerup=handle.onpointercancel=()=>{handle.onpointermove=null;setWidth(dialog.getBoundingClientRect().width,true);};};
 handle.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const old=dialog.getBoundingClientRect().width;setWidth(e.key==='Home'?480:e.key==='End'?innerWidth:old+(e.key==='ArrowLeft'?24:-24),true);};
 vatMaxButton239(dialog,dialog.querySelector('.task-dialog-head210'),'taskMax239');return result;
};
const vatOpenCaseBefore239=openCase219;
openCase219=function(...args){
 const result=vatOpenCaseBefore239(...args),modal=$('#modalRoot .cases-modal219:not(.contract-modal220)');if(modal&&!modal.querySelector('#caseMax239'))vatMaxButton239(modal,modal.querySelector('.modal-head'),'caseMax239');return result;
};
/* Primary/detail data list: retain all source field settings and linked-payment badges. */
const vatClientCardBefore240=clientCardHtml;
clientCardHtml=function(pc,p){
 const template=document.createElement('template');template.innerHTML=vatClientCardBefore240(pc,p).trim();
 const card=template.content.firstElementChild,top=card?.querySelector('.cc-top'),meta=card?.querySelector('.cc-meta');if(!card||!top||!meta)return template.innerHTML;
 const name=top.querySelector('.cc-name'),code=top.querySelector('.cc-code'),priority=top.querySelector('.badge'),sales=card.querySelector('.client-sales214');
 const fullName=pc.snapshot?.name||'未命名';
 const sub=document.createElement('div');sub.className='cc-sub240';
 if(code)sub.append(code);if(priority)sub.append(priority);
 if(name){name.title=name.textContent;top.replaceChildren(name);}else top.replaceChildren();
 if(sub.childElementCount)top.append(sub);
 const debt=[...meta.querySelectorAll('.badge')].find(b=>/^尚欠 |^已付清$/.test(b.textContent.trim()));
 if(debt||sales){
  const finance=document.createElement('div');finance.className='cc-finance240';
  if(debt)finance.append(debt);if(sales)finance.append(sales);card.append(finance);
 }
 const missing=accPendingDocs(pc).length;
 if(missing)meta.insertAdjacentHTML('afterbegin',workMissingBadge245(pc));
 if(!meta.childElementCount)meta.hidden=true;
 card.title=fullName;card.setAttribute('role','button');card.setAttribute('aria-label',fullName+(missing?' 待補 '+missing+' 件':'')+(pc.snapshot?.code?' '+pc.snapshot.code:''));card.setAttribute('aria-pressed',String(pc.id===state.selectedPCId));
 card.tabIndex=pc.id===state.selectedPCId?0:-1;
 return card.outerHTML;
};
let vatListFrame240=0;
function vatFitClientList240(){
 if(vatListFrame240)return;
 vatListFrame240=requestAnimationFrame(()=>{
  vatListFrame240=0;const list=$('#workClientList');if(!list||!list.getClientRects().length||!list.clientWidth)return;
  const top=Math.max(0,list.getBoundingClientRect().top),height=Math.max(180,Math.min(Math.floor(innerHeight*.80),Math.floor(innerHeight-top-12)));
  const value=height+'px';if(list.style.getPropertyValue('--client-list-max240')!==value)list.style.setProperty('--client-list-max240',value);
 });
}
function vatClientListMount240(){
 const list=$('#workClientList');if(!list)return;
 list.setAttribute('aria-label','本期客戶清單');
 list.addEventListener('keydown',event=>{
  const card=event.target.closest('.client-card');if(!card)return;
  const cards=[...list.querySelectorAll('.client-card')],i=cards.indexOf(card);
  if(event.key==='Enter'||event.key===' '){event.preventDefault();const id=card.dataset.pcid;card.click();[...list.querySelectorAll('.client-card')].find(n=>n.dataset.pcid===id)?.focus({preventScroll:true});return;}
  const next=event.key==='ArrowDown'?Math.min(cards.length-1,i+1):event.key==='ArrowUp'?Math.max(0,i-1):event.key==='Home'?0:event.key==='End'?cards.length-1:-1;
  if(next<0)return;event.preventDefault();cards.forEach((n,j)=>n.tabIndex=j===next?0:-1);cards[next].focus();
 });
 window.addEventListener('resize',vatFitClientList240,{passive:true});
 $('.main')?.addEventListener('scroll',vatFitClientList240,{passive:true});
 const rail=$('#view-work .work-list-card');if(rail)new ResizeObserver(vatFitClientList240).observe(rail);
 vatFitClientList240();
}
const vatWorkBefore239=renderWork;
renderWork=function(){const result=vatWorkBefore239();if(!currentPeriod())$('#workMainPane > #workModuleGrid')?.remove();vatFitClientList240();return result;};
const vatWireBefore239=wire;
wire=function(){vatWireBefore239();vatDensityMount239();vatRecordPrintMount239();vatClientListMount240();};
