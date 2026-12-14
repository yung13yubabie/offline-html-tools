'use strict';
const assert=require('node:assert/strict');
module.exports=async function(p,h){
 const views=['today','calendar','cases','contracts','work','accounting','clients','templates','pdf','backup','settings'];
 await p.setViewportSize({width:1440,height:900});
 await p.locator('#vatDensity239').selectOption('compact');
 const nav=async view=>{await p.locator('.sidebar .nav-btn[data-view="'+view+'"]').click();assert(await p.locator('#view-'+view).isVisible(),'Navigation to '+view+' failed at '+p.viewportSize().width);};
 // All 11 pages are mounted, each action points at an existing destination, and the
 // directed graph is connected. No placeholders, dead routes or duplicate menus.
 const graph={};
 for(const view of views){
  await nav(view);const menu=p.locator('#view-'+view+' .ws-related241');assert.equal(await menu.count(),1);
  await menu.locator('summary').click();await menu.locator('[data-ws-target241]').first().waitFor();
  graph[view]=await menu.locator('[data-ws-target241]').evaluateAll(nodes=>nodes.map(n=>n.dataset.wsTarget241));
  assert.equal(new Set(graph[view]).size,graph[view].length,'Duplicate route from '+view);
  await menu.locator('summary').press('Escape');
 }
 assert.deepEqual(Object.keys(graph).sort(),views.slice().sort());
 for(const start of views){
  const seen=new Set(),queue=[start];while(queue.length){const v=queue.shift();if(seen.has(v))continue;seen.add(v);for(const next of graph[v]){assert(views.includes(next));queue.push(next);}}
  assert.equal(seen.size,views.length,'Disconnected route from '+start);
 }
 // Real same-customer round trip across existing renderers.
 await nav('work');
 const source=p.locator('#workClientList .client-card.active');await source.waitFor();
 const pcid=await source.getAttribute('data-pcid');
 const backup=await h.backup(p),client=backup.data.periodClients.find(row=>row.id===pcid).clientId;
 await nav('work'); // The backup helper switches to the backup view.
 const go=async(from,to)=>{
  const m=p.locator('#view-'+from+' .ws-related241');
  // A reopened details can expose the previous buttons before its toggle handler rebuilds them.
  const previous=await m.locator('[data-ws-target241]').first().elementHandle();
  await m.locator('summary').click();
  await p.waitForFunction(button=>!button.isConnected,previous);
  await previous.dispose();
  const b=m.locator('[data-ws-target241="'+to+'"]');
  await b.waitFor();
  assert.equal(await b.getAttribute('data-ws-client241'),client,from+' -> '+to);
  await b.click();assert(await p.locator('#view-'+to).isVisible());
 };
 await go('work','cases');assert.equal(await p.locator('#casesClient219').inputValue(),client);
 await go('cases','contracts');assert.equal(await p.locator('#contractClientFilter220').inputValue(),client);
 await go('contracts','pdf');assert.equal(await p.locator('#pdfScope').inputValue(),'contractsDetail');assert.equal(await p.locator('#pdfRecordClient232').inputValue(),client);
 await go('pdf','cases');assert.equal(await p.locator('#casesClient219').inputValue(),client);await go('cases','work');assert.equal(await p.locator('#workClientList .client-card.active').getAttribute('data-pcid'),pcid);
 await go('work','accounting');assert.equal(await p.locator('[data-accounting-pc][aria-pressed="true"]').getAttribute('data-accounting-pc'),pcid);
 await go('accounting','work');await go('work','pdf');assert.equal(await p.locator('#pdfScope').inputValue(),'client');assert.equal(await p.locator('#pdfClient').inputValue(),pcid);await go('pdf','work');await go('work','templates');assert.equal(await p.locator('#noticeClient').inputValue(),pcid);await go('templates','work');
 // Draft rejection via contextual navigation is the original guard, not a bypass.
 await p.locator('[data-work-focus="receipt"]').click();
 await p.locator('#wNotes').fill('SYNTHETIC UNSAVED ROUTE CHECK');
 await p.locator('#view-work .ws-related241 summary').click();
 p.once('dialog',d=>d.dismiss());await p.locator('#view-work [data-ws-target241="cases"]').click();
 assert(await p.locator('#view-work').isVisible());assert.equal(await p.locator('#wNotes').inputValue(),'SYNTHETIC UNSAVED ROUTE CHECK');
 // The underlying sidebar click closes the menu even when the user keeps the draft.
 if(!await p.locator("#view-work .ws-related241").evaluate(menu=>menu.open))await p.locator("#view-work .ws-related241 summary").click();
 p.once('dialog',d=>d.accept());await p.locator('#view-work [data-ws-target241="cases"]').click();assert(await p.locator('#view-cases').isVisible());
 await nav('work');
 assert.notEqual(await p.locator('#wNotes').inputValue(),'SYNTHETIC UNSAVED ROUTE CHECK');
 // Actual widths of all eleven modules, not just the viewport at one screen size.
 for(const width of [1920,1440,1366,1280,1024,768,390,320]){
  await p.setViewportSize({width,height:width<800?844:900});
  for(const view of views){
   await nav(view);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Document overflow '+view+' '+width);
   assert(await p.locator('#view-'+view+' > .page-head').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Header overflow '+view+' '+width);
   if([1440,390].includes(width))await h.screenshot(p,'vat241-'+view+'-'+width);
  }
 }
 await p.setViewportSize({width:1440,height:900});
};
