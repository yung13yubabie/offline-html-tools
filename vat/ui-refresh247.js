/* VAT 2.47 UI refresh: motion, focus and re-render smoothness. Presentation only:
 * no data writes, no new storage keys except the first-run theme seed below, no network.
 * Motion obeys prefers-reduced-motion and the existing in-app 「減少動態」 (data-motion=reduce,
 * saved by applyMotion211 through vatPrefs 'vatMotion211'). Pure helpers live in uiRefresh247.pure
 * so tests/vat-ui-refresh.cjs can run them under node. */
const uiRefresh247=(()=>{
 const pure={
  // Keep only scroll containers that were replaced by a re-render and came back at the top.
  scrollRestorePlan(before,after){
   const plan=[];
   for(const b of before||[]){const a=(after||[]).find(x=>x.id===b.id);if(!a||a.same)continue;if(a.top===0&&a.left===0&&(b.top>0||b.left>0))plan.push({id:b.id,top:b.top,left:b.left});}
   return plan;
  },
  // Focus goes back only when the old element vanished and nothing else took focus.
  shouldRestoreFocus({hadId,oldConnected,activeIsBody,newExists,newVisible}){return !!(hadId&&!oldConnected&&activeIsBody&&newExists&&newVisible);},
  // First field a person would type into; buttons are never auto-focused (Enter must not confirm by accident).
  firstFieldIndex(fields){
   return (fields||[]).findIndex(f=>f&&!f.disabled&&!f.readOnly&&f.visible&&(f.tag==='textarea'||f.tag==='select'||(f.tag==='input'&&!['hidden','checkbox','radio','button','submit','reset','file','image','range','color'].includes(f.type||'text'))));
  },
  // Tab / Shift+Tab inside a dialog wraps instead of escaping to the page behind it.
  trapIndex(count,current,shift){if(count<=0)return -1;if(current<0)return shift?count-1:0;if(shift&&current===0)return count-1;if(!shift&&current===count-1)return 0;return -2;},
  wasHidden(oldClass,oldHiddenAttr){return !!oldHiddenAttr||/(^|\s)hidden(\s|$)/.test(oldClass||'');},
  initialTheme(stored,prefersDark){return stored==='dark'||stored==='light'?null:(prefersDark?'dark':null);}
 };
 if(typeof document==='undefined')return {pure};

 const reduced=()=>document.documentElement.dataset.motion==='reduce'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const EASE='cubic-bezier(.2,0,0,1)',EASE_OUT='cubic-bezier(.05,.7,.1,1)',EASE_IN='cubic-bezier(.3,0,.8,.15)';
 // Every animation is also finished by a timer: content that becomes hidden mid-way (a <details> closing)
 // stops being rendered and its animation would otherwise never settle.
 const settle=(a,ms)=>{setTimeout(()=>{try{if(a.playState==='running'||a.playState==='paused')a.finish()}catch{}},ms+120);return a};
 const animate=(el,frames,opts)=>{if(!el||reduced()||!el.animate)return null;try{const a=el.animate(frames,opts);a.id='workbench-reveal211';return settle(a,opts.duration||0)}catch{return null}};
 const visible=el=>!!(el&&el.isConnected&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
 const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';

 /* First run only: no saved theme anywhere yet -> follow the system dark preference once.
  * Afterwards the existing 🌙 toggle and settings record stay the single source of truth. */
 try{if(typeof vatPrefs!=='undefined'){const seed=pure.initialTheme(vatPrefs.getItem('vatTheme'),matchMedia('(prefers-color-scheme: dark)').matches);if(seed)vatPrefs.setItem('vatTheme',seed);}}catch{}

 /* View switch: same WAAPI id as reveal211 so applyMotion211 can cancel it; standard easing. */
 if(typeof reveal211==='function'){
  reveal211=function(el){if(!el||reduced())return;el.getAnimations?.().forEach(a=>{if(a.id==='workbench-reveal211')a.cancel()});animate(el,[{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:200,easing:EASE_OUT});};
 }

 /* Re-render smoothness: keep scroll offsets of replaced lists and the caret of a replaced field. */
 const SCROLLERS='.client-list,.accounting-client-list,.table-wrap,.task-table-scroll210,.modal-body,[data-uir-scroll]';
 let depth=0;
 function capture(){
  const active=document.activeElement,scope=document.querySelector('.view.active');
  const scrolls=[];
  if(scope)for(const el of scope.querySelectorAll(SCROLLERS)){if(el.id&&(el.scrollTop||el.scrollLeft))scrolls.push({id:el.id,el,top:el.scrollTop,left:el.scrollLeft});}
  let focus=null;
  if(active&&active!==document.body&&active.id&&active.closest?.('.main')){
   focus={el:active,id:active.id,start:null,end:null};
   try{if(typeof active.selectionStart==='number'){focus.start=active.selectionStart;focus.end=active.selectionEnd}}catch{}
  }
  return {scrolls,focus};
 }
 function restore(snap){
  if(snap.scrolls.length){
   const after=snap.scrolls.map(s=>{const n=document.getElementById(s.id);return n?{id:s.id,same:n===s.el,top:n.scrollTop,left:n.scrollLeft}:null}).filter(Boolean);
   for(const step of pure.scrollRestorePlan(snap.scrolls,after)){const n=document.getElementById(step.id);if(n){n.scrollTop=step.top;n.scrollLeft=step.left}}
  }
  const f=snap.focus;if(!f)return;
  const n=document.getElementById(f.id),activeIsBody=!document.activeElement||document.activeElement===document.body;
  if(pure.shouldRestoreFocus({hadId:!!f.id,oldConnected:f.el.isConnected,activeIsBody,newExists:!!n,newVisible:visible(n)})){
   try{n.focus({preventScroll:true});if(f.start!=null&&typeof n.setSelectionRange==='function'&&n.value!=null)n.setSelectionRange(Math.min(f.start,n.value.length),Math.min(f.end,n.value.length))}catch{}
  }
 }
 // The workbench script is one strict IIFE, so render functions are wrapped by name, not via window.
 function wrapRender(before){
  if(typeof before!=='function')return before;
  return function(){
   if(depth>0)return before.apply(this,arguments);
   let snap=null;try{snap=capture()}catch{}
   depth++;
   try{return before.apply(this,arguments)}
   finally{depth--;if(snap)try{restore(snap)}catch{}}
  };
 }
 try{renderAll=wrapRender(renderAll)}catch{}
 try{renderWork=wrapRender(renderWork)}catch{}
 try{renderClients=wrapRender(renderClients)}catch{}
 try{renderAccounting=wrapRender(renderAccounting)}catch{}
 try{renderToday=wrapRender(renderToday)}catch{}
 try{renderCalendar=wrapRender(renderCalendar)}catch{}
 try{if(typeof renderCases219==='function')renderCases219=wrapRender(renderCases219)}catch{}
 try{if(typeof renderContracts220==='function')renderContracts220=wrapRender(renderContracts220)}catch{}
 try{if(typeof renderOffice244==='function')renderOffice244=wrapRender(renderOffice244)}catch{}
 try{if(typeof renderWorkTasks210==='function')renderWorkTasks210=wrapRender(renderWorkTasks210)}catch{}
 try{if(typeof renderPreShipping==='function')renderPreShipping=wrapRender(renderPreShipping)}catch{}
 try{if(typeof renderFeeSearch211==='function')renderFeeSearch211=wrapRender(renderFeeSearch211)}catch{}

 /* Chinese IME: don't re-render a list on every bopomofo keystroke; render once on commit. */
 const IME_SEARCH=new Set(['clientSearch','workSearch','calendarSearch','casesSearch219','contractSearch220','globalSearch','gpSearch214','bulkModuleSearch216','bulkBillingSearch246','bulkSearch215','acctSearch245','pickSearch244','officeFind244','txtClientSearch','variableSearch','wquery']);
 document.addEventListener('input',e=>{if(e.isComposing&&e.target&&IME_SEARCH.has(e.target.id))e.stopImmediatePropagation()},true);
 document.addEventListener('compositionend',e=>{const t=e.target;if(t&&IME_SEARCH.has(t.id))setTimeout(()=>{if(t.isConnected)t.dispatchEvent(new Event('input',{bubbles:true}))},0)},true);

 /* Modal (#modalRoot): enter animation, dialog semantics, focus in/trap/return, exit ghost. */
 const root=document.getElementById('modalRoot');
 let opener=null,ghostSheet=null;
 function buildGhostSheet(){
  if(ghostSheet!==null||typeof CSSStyleSheet!=='function')return;
  try{
   const parts=[];
   for(const sheet of document.styleSheets){let rules;try{rules=sheet.cssRules}catch{continue}for(const r of rules){if(r.type===3)continue;const m=r.media?.mediaText||'';if(/print/.test(m)&&!/screen/.test(m))continue;parts.push(r.cssText)}}
   const s=new CSSStyleSheet();s.replaceSync(parts.join('\n'));const lock=new CSSStyleSheet();lock.replaceSync('*,*::before,*::after{pointer-events:none!important;caret-color:transparent}');ghostSheet=[s,lock];
  }catch{ghostSheet=false}
 }
 function copyValues(from,to){
  const a=from.querySelectorAll('input,select,textarea'),b=to.querySelectorAll('input,select,textarea');
  for(let i=0;i<a.length&&i<b.length;i++){try{if(a[i].type==='checkbox'||a[i].type==='radio')b[i].checked=a[i].checked;else if(a[i].type!=='file')b[i].value=a[i].value}catch{}}
 }
 // The leaving dialog is drawn as an inert copy in a closed shadow root: its ids, classes and
 // data-* hooks are invisible to document queries, tests and the review tool, and it takes no input.
 function exitGhost(modal){
  if(!modal||reduced()||!document.body)return;
  const host=document.createElement('div');host.setAttribute('aria-hidden','true');host.inert=true;host.dataset.uirGhost247='';
  host.style.cssText='position:fixed;inset:0;z-index:99;pointer-events:none;contain:strict';
  let shadow;try{shadow=host.attachShadow({mode:'closed'})}catch{return}
  const scrim=document.createElement('div');scrim.className='modal-backdrop show';scrim.id='modalRoot';
  scrim.style.cssText='display:flex;position:fixed;inset:0;pointer-events:none';
  if(ghostSheet){shadow.adoptedStyleSheets=ghostSheet;const copy=modal.cloneNode(true);copyValues(modal,copy);copy.querySelectorAll('iframe,object,embed,video,audio,script').forEach(n=>n.remove());copy.style.animation='none';scrim.appendChild(copy)}
  else scrim.style.background=getComputedStyle(root).backgroundColor;
  shadow.appendChild(scrim);document.body.appendChild(host);
  const done=()=>host.remove();
  const a=settle(scrim.animate([{opacity:1},{opacity:0}],{duration:170,easing:EASE_IN,fill:'forwards'}),170);
  const b=scrim.firstElementChild?.animate([{transform:'none'},{transform:'translateY(4px) scale(.97)'}],{duration:170,easing:EASE_IN,fill:'forwards'});if(b)settle(b,170);
  a.onfinish=done;a.oncancel=done;setTimeout(done,400);
 }
 function labelModal(modal){
  modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  const title=modal.querySelector('.modal-title');
  if(title&&!modal.hasAttribute('aria-labelledby')){if(!title.id)title.id='uirModalTitle247';modal.setAttribute('aria-labelledby',title.id)}
  if(!modal.hasAttribute('tabindex'))modal.tabIndex=-1;
 }
 function focusInto(modal){
  if(modal.contains(document.activeElement))return;
  if(matchMedia('(pointer: coarse)').matches){modal.focus({preventScroll:true});return}
  const fields=[...modal.querySelectorAll('.modal-body input,.modal-body select,.modal-body textarea')];
  const auto=modal.querySelector('[autofocus]');
  const i=pure.firstFieldIndex(fields.map(f=>({tag:f.tagName.toLowerCase(),type:(f.getAttribute('type')||'text').toLowerCase(),disabled:f.disabled,readOnly:f.readOnly,visible:visible(f)})));
  const target=auto&&visible(auto)?auto:i>=0?fields[i]:modal;
  try{target.focus({preventScroll:true})}catch{}
 }
 function onOpen(){
  const modal=root.querySelector(':scope>.modal');if(!modal)return;
  labelModal(modal);
  animate(root,[{opacity:0},{opacity:1}],{duration:180,easing:EASE});
  animate(modal,[{opacity:0,transform:'translateY(4px) scale(.97)'},{opacity:1,transform:'none'}],{duration:200,easing:EASE_OUT});
  focusInto(modal);
 }
 function onClose(modal){
  exitGhost(modal);
  const back=opener;opener=null;
  const activeIsBody=!document.activeElement||document.activeElement===document.body||!document.activeElement.isConnected;
  if(!activeIsBody)return;
  let target=back&&back.isConnected?back:back?.id?document.getElementById(back.id):null;
  if(target&&visible(target))try{target.focus({preventScroll:true})}catch{}
 }
 if(root){
  // Remember who opened the dialog before any click handler builds it.
  document.addEventListener('pointerdown',e=>{if(!root.classList.contains('show')&&!root.contains(e.target))opener=e.target.closest?.(FOCUSABLE)||null},true);
  document.addEventListener('keydown',e=>{if(!root.classList.contains('show')&&(e.key==='Enter'||e.key===' ')&&!root.contains(e.target))opener=document.activeElement},true);
  let shown=root.classList.contains('show'),lastModal=null,lastFocusId=null;
  root.addEventListener('focusin',e=>{lastFocusId=e.target.id||null});
  new MutationObserver(records=>{
   for(const r of records)if(r.type==='childList')for(const n of r.removedNodes)if(n.nodeType===1&&n.classList?.contains('modal'))lastModal=n;
   const now=root.classList.contains('show'),current=root.querySelector(':scope>.modal');
   if(now&&!shown){const a=document.activeElement;if(a&&a!==document.body&&!root.contains(a))opener=a;else if(opener&&root.contains(opener))opener=null;onOpen()}
   else if(now&&current&&!current.hasAttribute('role')){labelModal(current);const a=document.activeElement;if(!a||a===document.body||!a.isConnected){const same=lastFocusId&&current.querySelector('#'+CSS.escape(lastFocusId));try{(same&&visible(same)?same:current).focus({preventScroll:true})}catch{}}}
   else if(!now&&shown)onClose(current||lastModal);
   if(now&&current)lastModal=current;
   shown=now;
  }).observe(root,{attributes:true,attributeFilter:['class'],childList:true});
  document.addEventListener('keydown',e=>{
   if(e.key!=='Tab'||!root.classList.contains('show'))return;
   const modal=root.querySelector(':scope>.modal');if(!modal)return;
   const active=document.activeElement;
   if(active&&active!==document.body&&!modal.contains(active))return; // e.g. the review tool's own panel
   const items=[...modal.querySelectorAll(FOCUSABLE)].filter(visible);
   const idx=pure.trapIndex(items.length,items.indexOf(active),e.shiftKey);
   if(idx>=0){e.preventDefault();items[idx].focus()}
  });
 }

 /* Toasts leave with a short fade before the existing 3.2 s removal. */
 const toastWrap=document.getElementById('toastWrap');
 if(toastWrap)new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1&&n.classList.contains('toast'))setTimeout(()=>n.classList.add('uir-leaving247'),2980)}).observe(toastWrap,{childList:true});

 /* Menus and disclosures: animate only when a person opened them (not when a render recreates them open). */
 const POPUP='.work-batch229,.ws-related241,.operations-menu,.calendar-tools230';
 let userToggled=null;
 document.addEventListener('click',e=>{const s=e.target.closest?.('summary');userToggled=s?s.parentElement:null},true);
 document.addEventListener('toggle',e=>{
  const d=e.target;if(!(d instanceof HTMLDetailsElement))return;
  if(!d.open){for(const a of d.getAnimations?.({subtree:true})||[])if(a.id==='workbench-reveal211')try{a.finish()}catch{}return}
  if(d!==userToggled)return;userToggled=null;
  if(d.matches(POPUP)){const menu=[...d.children].find(c=>c.tagName!=='SUMMARY');animate(menu,[{opacity:0,transform:'translateY(-4px) scale(.98)'},{opacity:1,transform:'none'}],{duration:160,easing:EASE_OUT});return}
  let n=0;for(const c of d.children){if(c.tagName==='SUMMARY')continue;if(++n>12)break;animate(c,[{opacity:0},{opacity:1}],{duration:180,easing:EASE})}
 },true);

 /* Tab panes (Pane/Panel ids, role=tabpanel) fade in when a tab reveals them. */
 const app=document.querySelector('.app');
 if(app)new MutationObserver(records=>{
  if(reduced())return;
  for(const r of records){
   const t=r.target;if(t.nodeType!==1||!(t.id&&/(Pane|Panel)\d*$/.test(t.id)||t.getAttribute('role')==='tabpanel'))continue;
   const oldHidden=r.attributeName==='hidden'?r.oldValue!==null:t.hasAttribute('hidden');
   const oldClass=r.attributeName==='class'?r.oldValue:t.className;
   if(pure.wasHidden(oldClass,oldHidden)&&!t.hidden&&!t.classList.contains('hidden'))animate(t,[{opacity:0},{opacity:1}],{duration:180,easing:EASE});
  }
 }).observe(app,{subtree:true,attributes:true,attributeFilter:['class','hidden'],attributeOldValue:true});

 /* Skeleton while the first load is slow (CSS shows it only after 300 ms). */
 if(typeof boot==='function'){
  const bootBefore=boot;
  boot=function(){
   let sample=false;try{sample=!!vatSampleTier}catch{}
   let sk=null;
   if(!sample&&document.body){sk=document.createElement('div');sk.className='uir-boot247';sk.setAttribute('aria-hidden','true');sk.innerHTML='<i></i><i></i><i></i><i></i><i></i><i></i>';document.body.appendChild(sk)}
   if(sk)setTimeout(()=>sk.remove(),8000);
   const end=()=>{sk?.remove();const idle=window.requestIdleCallback||(f=>setTimeout(f,1200));idle(buildGhostSheet,{timeout:4000})};
   let out;try{out=bootBefore.apply(this,arguments)}catch(e){end();throw e}
   Promise.resolve(out).then(end,end);
   return out;
  };
 }
 return {pure,reduced};
})();
if(typeof module==='object'&&module.exports)module.exports=uiRefresh247;
