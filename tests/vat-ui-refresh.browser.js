'use strict';
// VAT 2.47 UI refresh: modal focus/semantics/exit, reduced motion (system + in-app), IME-safe search.
// Synthetic data only (vatRevisionContext seeds 合成測試客戶甲/乙). Registered in tests/browser-smoke.cjs.
// Not run in the authoring environment (no Chromium there); CI runs it.
const assert=require('node:assert/strict');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();

// Opens 新增客戶 through a real click and reports what happened inside the same task.
async function openClient(p){
 const info=await p.evaluate(()=>new Promise(resolve=>{
  const root=document.querySelector('#modalRoot'),btn=document.querySelector('#addClientBtn');
  const seen=new MutationObserver(()=>{if(!root.classList.contains('show'))return;seen.disconnect();
   setTimeout(()=>{const modal=root.querySelector('.modal');resolve({
    animations:document.getAnimations().filter(a=>a.effect?.target&&root.contains(a.effect.target)||a.effect?.target===root).length,
    role:modal?.getAttribute('role'),modalAttr:modal?.getAttribute('aria-modal'),label:document.getElementById(modal?.getAttribute('aria-labelledby')||'')?.textContent||'',
    activeInside:modal?.contains(document.activeElement)||false,activeId:document.activeElement?.id||''});},0);});
  seen.observe(root,{attributes:true,attributeFilter:['class']});btn.focus();btn.click();
 }));
 await p.locator('#modalRoot.show .modal').waitFor();
 return info;
}
async function closeClient(p){
 await p.evaluate(()=>{window.__uirGhosts=0;window.__uirGhostWatch?.disconnect();window.__uirGhostWatch=new MutationObserver(rs=>{for(const r of rs)for(const n of r.addedNodes)if(n.nodeType===1&&n.hasAttribute('data-uir-ghost247'))window.__uirGhosts++});window.__uirGhostWatch.observe(document.body,{childList:true})});
 await p.locator('#modalRoot [data-close]').click();
 await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 assert.equal(await p.locator('.modal').count(),0,'the leaving copy is invisible to document queries');
 assert.equal(await p.evaluate(()=>document.querySelectorAll('#modalRoot').length),1,'no duplicate ids leak into the document');
 return p.evaluate(()=>window.__uirGhosts);
}

async function modalFocusAndMotion(p,h){
 await nav(p,'clients');await p.locator('#addClientBtn').waitFor();
 const open=await openClient(p);
 assert.equal(open.role,'dialog');assert.equal(open.modalAttr,'true');assert.match(open.label,/新增客戶/);
 assert(open.activeInside,'focus moves into the dialog');assert.equal(open.activeId,'mClientCode','first typing field receives focus');
 assert(open.animations>0,'dialog enters with an animation when motion is allowed');
 // Tab wraps inside the dialog in both directions.
 const ends=await p.evaluate(()=>{const m=document.querySelector('#modalRoot .modal');const f=[...m.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')].filter(e=>e.getClientRects().length);f.at(-1).focus();return {first:f[0].id||f[0].className,last:f.at(-1).textContent.trim()}});
 await p.keyboard.press('Tab');
 assert(await p.evaluate(()=>document.querySelector('#modalRoot .modal').contains(document.activeElement)),'Tab from the last control stays inside ('+ends.last+')');
 await p.keyboard.press('Shift+Tab');
 assert(await p.evaluate(()=>document.querySelector('#modalRoot .modal').contains(document.activeElement)),'Shift+Tab stays inside');
 await h.screenshot(p,'vat247-modal-open-desktop');
 const ghosts=await closeClient(p);
 assert.equal(ghosts,1,'one inert exit copy is drawn when motion is allowed');
 assert.equal(await p.evaluate(()=>document.activeElement?.id),'addClientBtn','focus returns to the opener');
 await p.waitForFunction(()=>!document.querySelector('[data-uir-ghost247]'));
 // Escape works now that focus is inside (existing guarded-modal handler).
 await openClient(p);await p.keyboard.press('Escape');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
}

async function reducedMotion(p,h){
 await nav(p,'clients');await p.locator('#addClientBtn').waitFor();
 await p.emulateMedia({reducedMotion:'reduce'});
 try{
  let open=await openClient(p);
  assert.equal(open.animations,0,'system reduced motion: no dialog animation');assert(open.activeInside);
  assert.equal(await closeClient(p),0,'system reduced motion: no exit copy');
  assert.equal(await p.evaluate(()=>document.activeElement?.id),'addClientBtn');
  await p.evaluate(()=>{const t=document.createElement('div');t.className='toast';t.id='uirSyntheticToast247';t.textContent='合成提示：減少動態';document.querySelector('#toastWrap').append(t)});
  assert.equal(await p.locator('#uirSyntheticToast247').evaluate(e=>getComputedStyle(e).animationName),'none');
  await p.evaluate(()=>document.querySelector('#uirSyntheticToast247')?.remove());
  await nav(p,'work');await p.locator('#workDetail').waitFor();
  const batch=p.locator('.work-batch229>summary');
  if(await batch.count()&&await batch.first().isVisible()){await batch.first().click();assert.equal(await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.id==='workbench-reveal211').length),0,'menu opens without motion');await batch.first().click();}
 }finally{await p.emulateMedia({reducedMotion:'no-preference'});}
 // In-app 「減少動態」 setting (existing select, excluded from settings dirty tracking) sets data-motion=reduce.
 const pref=p.locator('#motionPreference211');
 const showPref=async()=>{await nav(p,'settings');const tabs=p.locator('.vat-settings-nav217 button');for(let i=0;i<await tabs.count()&&!await pref.isVisible();i++)await tabs.nth(i).click();};
 await showPref();await pref.selectOption('reduce');
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.motion),'reduce');
 try{
  await nav(p,'clients');
  const open=await openClient(p);assert.equal(open.animations,0,'in-app reduced motion: no dialog animation');
  assert.equal(await closeClient(p),0);
  assert.equal(await p.locator('.app .btn').first().evaluate(e=>getComputedStyle(e).transitionDuration.split(',').every(x=>parseFloat(x)===0)),true,'button transitions off');
 }finally{await showPref();await pref.selectOption('auto');}
 await h.screenshot(p,'vat247-settings-motion');
}

async function imeSearch(p,h){
 await nav(p,'clients');
 const rows=()=>p.locator('#clientTable tbody tr').filter({hasText:'合成測試客戶'}).count();
 const all=await rows();assert(all>=2);
 await p.evaluate(()=>{const s=document.querySelector('#clientSearch');s.value='乙';s.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,data:'乙'}))});
 assert.equal(await rows(),all,'no re-render while the IME is still composing');
 await p.evaluate(()=>document.querySelector('#clientSearch').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'乙'})));
 await p.waitForFunction(()=>[...document.querySelectorAll('#clientTable tbody tr')].filter(r=>r.textContent.includes('合成測試客戶')).length===1);
 await p.locator('#clientSearch').fill('');assert.equal(await rows(),all,'plain typing still filters immediately');
 for(const theme of ['light','dark']){
  await p.evaluate(t=>{document.documentElement.dataset.theme=t},theme);
  for(const width of [1280,390]){await p.setViewportSize({width,height:900});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no overflow '+theme+' '+width);}
  await p.setViewportSize({width:1280,height:900});await nav(p,'work');await p.locator('#workDetail').waitFor();await h.screenshot(p,'vat247-work-'+theme+'-1280');
  await p.setViewportSize({width:390,height:844});await h.screenshot(p,'vat247-work-'+theme+'-390');await nav(p,'clients');
 }
 await p.evaluate(()=>{document.documentElement.dataset.theme='light'});await p.setViewportSize({width:1440,height:1000});
}

module.exports={modalFocusAndMotion,reducedMotion,imeSearch};
