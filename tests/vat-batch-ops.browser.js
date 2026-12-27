'use strict';
// VAT 2.46 batch operations, synthetic data only. Registered in tests/browser-smoke.cjs (vatRevisionContext seeds
// synthetic-a/-b in 2026-1 進行中 and 2026-2 已結束). Not run in the authoring environment (no Chromium there).
const assert=require('node:assert/strict');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();
async function save(p){
 await p.locator('#modalRoot .modal-foot button:last-child').click();
 await p.locator('#modalRoot .modal').waitFor({state:'detached'});
}
function readStore(p,name){
 return p.evaluate(store=>new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)}}),name);
}
async function seed(p,h,{clients={},pcs={},office=[],tasks=[],rates=[]}={}){
 await p.evaluate(async({clients,pcs,office,tasks,rates})=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['clients','periodClients','officeRequests','workTasks','leaseRates'],'readwrite');
   const update=(name,patch)=>{const s=tx.objectStore(name),q=s.getAll();q.onsuccess=()=>{for(const row of q.result)if(patch[row.id])s.put({...row,...patch[row.id]})}};
   update('clients',clients);update('periodClients',pcs);
   for(const row of office)tx.objectStore('officeRequests').put(row);
   for(const row of tasks)tx.objectStore('workTasks').put(row);
   for(const row of rates)tx.objectStore('leaseRates').put(row);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 },{clients,pcs,office,tasks,rates});await h.reload(p);
}
const at='2026-01-01T00:00:00.000Z';
const request=(members,extra={})=>({id:'office-synthetic',title:'合成交辦：薪資表',createdAt:at,updatedAt:at,revision:1,members,...extra});

async function preShipBatch(p,h){
 await seed(p,h,{clients:{'synthetic-a':{stickerCount:3},'synthetic-b':{stickerCount:0}},pcs:{'2026-1::synthetic-a':{preShipping:{type:'便利帶',addressSource:'client',recipientSource:'client'}},'2026-1::synthetic-b':{preShipping:{type:'掛號',addressSource:'client',recipientSource:'client'}}}});
 await nav(p,'work');await p.locator('#preShipTab').click();
 await p.locator('#preShipBatchSend246').click();
 const modal=p.locator('#modalRoot .modal');
 assert.equal(await modal.locator('.preship-batch246').count(),1);
 assert.match(await modal.innerText(),/貼紙不足，需要 1 張，目前 0 張/);
 await save(p);
 const rows=await readStore(p,'periodClients'),a=rows.find(r=>r.id==='2026-1::synthetic-a'),b=rows.find(r=>r.id==='2026-1::synthetic-b');
 assert.equal(a.preShipping.sent,true);assert.equal(a.shippingHistory.at(-1).stickerUsed,2);assert.equal(a.shippingHistory.at(-1).stickerBalanceAfter,1);
 assert.equal(!!b.preShipping.sent,false);
 const clients=await readStore(p,'clients');
 assert.equal(clients.find(c=>c.id==='synthetic-a').stickerCount,1);assert.equal(clients.find(c=>c.id==='synthetic-a').stickerHistory.at(-1).reason,'便利帶寄送');
 assert.equal(clients.find(c=>c.id==='synthetic-b').stickerCount,0);
 await h.screenshot(p,'vat246-preship-batch');
}

async function accountingBatch(p,h){
 await seed(p,h,{pcs:{'2026-1::synthetic-a':{accountingMissingDocs:[],accountingCompletedAt:''},'2026-1::synthetic-b':{accountingCompletedAt:'',accountingMissingDocs:[{id:'miss-synthetic',name:'合成缺件',note:'',status:'pending',createdAt:at,updatedAt:at,recordedAt:at,sourcePeriodId:'2026-1',sourceItemId:'miss-synthetic',lineageRootId:'miss-synthetic'}]}}});
 await nav(p,'work');await p.locator('[data-work-focus=accounting]').click();
 await p.locator('#accountingBatchCompleteBtn246').click();
 assert.equal(await p.locator('.choice244').count(),1,'only customers without pending documents are offered');
 await p.check('.choice244[value="2026-1::synthetic-a"]');await save(p);
 const rows=await readStore(p,'periodClients');
 assert(rows.find(r=>r.id==='2026-1::synthetic-a').accountingCompletedAt);
 assert.equal(rows.find(r=>r.id==='2026-1::synthetic-b').accountingCompletedAt||'','');
 await p.selectOption('#topPeriod','2026-2');await nav(p,'work');await p.locator('[data-work-focus=accounting]').click();
 const closed=p.locator('#accountingBatchCompleteBtn246');
 if(!(await closed.isDisabled())){await closed.click();assert.equal(await p.locator('#modalRoot.show').count(),0,'closed period stays read-only');}
}

async function officeBatch(p,h){
 await seed(p,h,{office:[request([{clientId:'synthetic-a',status:'pending',steps:[]},{clientId:'synthetic-b',status:'doing',steps:[{done:false,text:'已電話提醒'}]}])]});
 await nav(p,'work');await p.click('#officeTab244');await p.click('#batchOffice246');
 await p.selectOption('#officeBatchStatus246','done');await p.fill('#officeBatchStep246','已電話提醒');
 await p.check('#pickAll244');await save(p);
 const [row]=await readStore(p,'officeRequests');
 assert.equal(row.revision,2);assert.deepEqual(row.members.map(m=>m.status),['done','done']);
 assert.deepEqual(row.members.map(m=>m.steps.length),[1,1],'existing identical step is not duplicated');
 assert.equal(await p.locator('.member244 select[data-status=done]').count(),2);
}

async function noticeRecords(p,h){
 await nav(p,'templates');await p.click('[data-template-tab=export]');
 // A plain template: collection and missing-document notices have their own eligibility rules.
 // The app's functions live inside its IIFE, so read templates from IndexedDB ('collectionTomorrow211' and 'accountingMissing' are the special types).
 const templates=new Map((await readStore(p,'templates')).map(t=>[t.id,t]));
 const choices=await p.locator('.txt-template-choice').evaluateAll(ns=>ns.map(n=>n.value)),plain=choices.includes('firstBilling')?'firstBilling':choices.find(id=>{const t=templates.get(id);return t&&t.typeId!=='collectionTomorrow211'&&t.typeId!=='accountingMissing'});
 await p.locator('#exportTemplateClearBtn').click();
 assert(plain,'synthetic data has a plain notice template');
 await p.check(`.txt-template-choice[value="${plain}"]`);await p.click('#txtSelectAllBtn');
 const beforeIds=new Set((await readStore(p,'notifications')).map(n=>n.id)),before=beforeIds.size;
 await h.download(p,()=>p.click('#exportTxtBtn'));
 assert.equal((await readStore(p,'notifications')).length,before,'opt-in only');
 await p.check('#txtRecordNotice246');
 await h.download(p,()=>p.click('#exportTxtBtn'));
 await p.waitForFunction(()=>[...document.querySelectorAll('.toast')].some(t=>t.textContent.includes('已發送通知')));
 const rows=await readStore(p,'notifications');
 // getAll returns rows in id order, so pick the new records by id rather than by position.
 const added=rows.filter(n=>!beforeIds.has(n.id));assert(added.length>0&&rows.length===before+added.length);assert(added.every(n=>n.periodId==='2026-1'&&n.merged===false&&n.templateId&&n.content));
}

async function partialAndRestore(p,h){
 await seed(p,h,{office:[request([{clientId:'synthetic-a',status:'doing',steps:[]},{clientId:'synthetic-b',status:'pending',steps:[]}])],tasks:[{id:'task-synthetic',clientId:'synthetic-a',name:'合成自訂待辦',status:'pending',createdAt:at,updatedAt:at}],rates:[{id:'2026',rate:17250}]});
 await nav(p,'backup');
 assert.match(await p.innerText('#backupSummary'),/事務所交辦 1/);assert.match(await p.innerText('#backupSummary'),/年度利率 1/);
 await p.selectOption('#partialScope','clients');
 const raw=await h.download(p,()=>p.click('#partialExportBtn')),file=JSON.parse(raw.toString('utf8'));
 assert.equal(file.data.officeRequests[0].memberScope246,'partial');assert.deepEqual(file.data.workTasks.map(t=>t.id).sort(),['synthetic-task','task-synthetic'],'both synthetic-a tasks (fixture and seeded) are exported');assert(file.data.workTasks.every(t=>file.data.clients.some(c=>c.id===t.clientId)),'only tasks of exported clients');
 // Change one member locally, then merge a partial file that only carries synthetic-a.
 file.data.officeRequests[0].members=file.data.officeRequests[0].members.filter(m=>m.clientId==='synthetic-a').map(m=>({...m,status:'done'}));
 await seed(p,h,{office:[request([{clientId:'synthetic-a',status:'doing',steps:[]},{clientId:'synthetic-b',status:'done',steps:[]}],{revision:4})]});
 await nav(p,'backup');
 await p.setInputFiles('#partialImportFile',{name:'synthetic.taxbackup',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
 await p.locator('#confAllOverwrite').click();await save(p);
 // The merge commits after the modal closes; wait for its completion toast before reading.
 await p.waitForFunction(()=>[...document.querySelectorAll('.toast')].some(t=>t.textContent.includes('合併完成')));
 const [row]=await readStore(p,'officeRequests');
 assert.deepEqual(row.members.map(m=>[m.clientId,m.status]),[['synthetic-a','done'],['synthetic-b','done']],'other customer kept');
 assert.equal(row.revision,5);assert.equal('memberScope246' in row,false);
 // Overwrite confirm names every optional store and its counts; cancel leaves data alone.
 const full=await h.backup(p);full.data.officeRequests=[];full.data.leaseRates=[];
 await p.setInputFiles('#restoreFile',{name:'synthetic-full.taxbackup',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(full))});
 await p.click('#restoreOverwriteBtn');
 const text=await p.locator('#modalRoot .modal').innerText();
 assert.match(text,/事務所交辦 1 → 0 筆/);assert.match(text,/年度利率 1 → 0 筆/);
 await p.locator('#modalRoot .modal-foot button').first().click();
 assert.equal((await readStore(p,'officeRequests')).length,1);
}

async function printMany(p,h){
 await nav(p,'pdf');await p.selectOption('#pdfScope','client');await p.selectOption('#pdfPeriod','2026-1');
 await p.check('#pdfClientMulti246');await p.check('#pdfClientsAll246');
 assert.match(await p.innerText('#pdfClientsCount246'),/已選 2 \/ 2 位/);
 await p.evaluate(()=>{window.__syntheticPrintCalls=0;window.print=()=>{window.__syntheticPrintCalls++}});
 await p.click('#exportPdfBtn');await p.waitForFunction(()=>window.__syntheticPrintCalls===1);
 assert.equal(await p.locator('#printRoot .pdf-page').count(),2,'one page per customer');
 const html=await p.locator('#printRoot').innerHTML();assert.match(html,/合成測試客戶甲/);assert.match(html,/合成測試客戶乙/);
 await p.uncheck('#pdfClientMulti246');assert(await p.locator('#pdfClient').isVisible());
 await h.screenshot(p,'vat246-print-many');
}

module.exports={preShipBatch,accountingBatch,officeBatch,noticeRecords,partialAndRestore,printMany};
