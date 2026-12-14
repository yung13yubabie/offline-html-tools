'use strict';
const assert=require('node:assert/strict');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();
async function save(p){
 await p.locator('#modalRoot .modal-foot .primary').click();
 await p.locator('#modalRoot .modal').waitFor({state:'detached'});
}
async function fits(p,selector){
 for(const width of [320,390,1024,1440]){
  await p.setViewportSize({width,height:900});
  await p.waitForTimeout(110);
  const delta=await p.locator(selector).evaluate(n=>Math.max(document.documentElement.scrollWidth-innerWidth,n.scrollWidth-n.clientWidth));
  assert(delta<=1,selector+' overflow '+delta+' at '+width);
 }
}
async function seed(p,h){
 await p.evaluate(async()=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  const at='2026-01-01T00:00:00.000Z';
  const base={version:1,revision:1,clientId:'synthetic-b',categoryId:'lease',title:'合成租約',startDate:'2026-01-01',endDate:'2026-11-15',closed:false,reminderEnabled:true,leadMonths:1,task:'',note:'',taskCompletedAt:'',createdAt:at,updatedAt:at,rental:{kind:'company',address:'合成租賃地址',name:'',contact:''}};
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['contracts','periodClients'],'readwrite'),s=tx.objectStore('contracts');
   s.put({...base,id:'end-b'});
   s.put({...base,id:'owned-a',clientId:'synthetic-a',title:'自有據點測試',rental:{...base.rental,kind:'owned'},startDate:'',endDate:'',reminderEnabled:false});
   const pcs=tx.objectStore('periodClients'),req=pcs.getAll();
   req.onsuccess=()=>{for(const row of req.result)pcs.put({...row,accountingMissingDocs:[]});};
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 });await h.reload(p);
}
async function office(p,h){
 await seed(p,h);await nav(p,'work');await p.click('#officeTab244');await p.click('#newOffice244');
 assert.equal(await p.locator('.choice244:checked').count(),2);
 await p.fill('#officeTitle244','請提供薪資表 {客戶}');
 await p.uncheck('.choice244[value=synthetic-b]');
 assert(await p.locator('#pickAll244').evaluate(n=>n.indeterminate));
 await save(p);
 assert.equal(await p.locator('.member244').count(),1);
 await p.click('.member244 button');await p.selectOption('#stepStatus244','doing');await p.click('#addStep244');
 await p.fill('.step244 [type=text]','僅限內部檢核');await save(p);
 await p.click('[data-office-filter=doing]');assert.equal(await p.locator('.member244').count(),1);
 await fits(p,'#officePane244');await h.screenshot(p,'vat244-office');
 await p.selectOption('#topPeriod','2026-2');await p.click('#officeTab244');assert.equal(await p.locator('.member244 select').inputValue(),'doing');
 await p.selectOption('#topPeriod','2026-3');await nav(p,'templates');
 await p.click('#notificationTypeList [data-select-type=accountingMissing]');
 assert.equal(await p.locator('#noticeClient option').count(),2);
 await p.click('[data-template-tab=export]');await p.check('.txt-template-choice[value=accountingMissingDefault]');
 await p.selectOption('#exportMissing244','office');await p.click('#txtSelectAllBtn');
 const extra=(await h.download(p,()=>p.click('#exportTxtBtn'))).toString();
 assert.match(extra,/合成測試客戶甲/);assert.doesNotMatch(extra,/合成測試客戶乙/);
 await p.selectOption('#exportMissing244','all');await p.click('[data-template-tab=manage]');
 await p.selectOption('#topPeriod','2026-1');await nav(p,'templates');
 await p.click('#notificationTypeList [data-select-type=accountingMissing]');
 await p.selectOption('#noticeClient','2026-1::synthetic-a');
 const preview=()=>p.locator('#templatePreview').inputValue();
 assert.match(await preview(),/請提供薪資表 \{客戶\}（進行中）/);
 assert.doesNotMatch(await preview(),/僅限內部|合成租約|自有據點/);
 await p.selectOption('#noticeClient','2026-1::synthetic-b');
 assert.match(await p.innerText('#scopeHint244'),/合約即將到期 1 份/);assert.match(await preview(),/合成租約｜合成租賃地址/);assert.doesNotMatch(await preview(),/薪資表/);
 await p.click('[data-template-tab=export]');
 await p.check('.txt-template-choice[value=accountingMissingDefault]');
 const ids=()=>p.locator('#exportClients223 input').evaluateAll(nodes=>nodes.map(n=>n.value));
 await p.selectOption('#exportMissing244','any');assert.equal((await ids()).length,2);
 await p.selectOption('#exportMissing244','expiry');assert.deepEqual(await ids(),['2026-1::synthetic-b']);
 await p.selectOption('#exportMissing244','office');assert.deepEqual(await ids(),['2026-1::synthetic-a']);
 await p.click('#txtSelectAllBtn');const file=await h.download(p,()=>p.click('#exportTxtBtn'));
 assert.match(file.toString(),/請提供薪資表/);assert.doesNotMatch(file.toString(),/僅限內部|合成租約|合成測試客戶乙/);
 await nav(p,'work');await p.click('#officeTab244');await p.selectOption('.member244 select','done');
 await p.waitForSelector('.member244',{state:'hidden'});await p.click('[data-office-filter=done]');
 assert.equal(await p.locator('.member244').count(),1);
 const b=await h.backup(p);assert.equal(b.data.officeRequests[0].members[0].status,'done');
 await nav(p,'templates');await p.click('[data-template-tab=export]');assert.deepEqual(await ids(),[]);
}
async function scoped(p,h){
 await nav(p,'templates');await p.click('#addNotificationTypeBtn');
 assert.equal(await p.locator('#scopeMode244').inputValue(),'specific');
 assert.equal(await p.locator('.choice244:checked').count(),0);
 await p.fill('#newTypeName','合成專用通知');await p.click('#modalRoot .modal-foot .primary');
 await p.waitForSelector('#scopeError244:not([hidden])');
 await p.check('.choice244[value=synthetic-b]');await save(p);await p.click('#addTemplateBtn');
 assert.equal(await p.locator('.choice244').count(),1);await p.fill('#newTemplateName','個別專用');await save(p);
 await p.fill('#templateText','{客戶} 合成資料');await p.click('#saveTemplateBtn');
 await p.waitForFunction(()=>!document.querySelector('#saveTemplateBtn').disabled);
 assert.equal(await p.locator('#noticeClient option').count(),1);assert.match(await p.inputValue('#templatePreview'),/客戶乙/);
 await p.selectOption('#noticeMode','merge');assert.equal(await p.locator('.merge-client-choice').count(),1);
 await p.check('.merge-client-choice');assert.doesNotMatch(await p.inputValue('#templatePreview'),/客戶甲/);
 const backup=await h.backup(p),tpl=backup.data.templates.find(t=>t.name==='個別專用');
 assert.deepEqual(tpl.recipientIds,['synthetic-b']);
 await h.reload(p);await nav(p,'templates');await p.click('[data-template-tab=export]');await p.check('.txt-template-choice[value="'+tpl.id+'"]');
 assert.equal(await p.locator('#exportClients223 input').count(),1);
 await p.click('#txtSelectAllBtn');const file=(await h.download(p,()=>p.click('#exportTxtBtn'))).toString();
 assert.match(file,/客戶乙/);assert.doesNotMatch(file,/客戶甲/);
}
async function owned(p,h){
 await seed(p,h);await nav(p,'contracts');
 const open=async()=>{
  const folder=p.locator('#contractsList220 .client-folder222').filter({hasText:'合成測試客戶甲'}).first();
  if(await folder.getAttribute('open')===null)await folder.locator('summary').first().click();
  if(!await folder.locator('[data-open-contract220]').first().isVisible())await folder.locator('[data-record-toggle222]').first().click();
  await folder.locator('[data-open-contract220]').first().click();
 };
 await open();assert(!await p.isChecked('#enableRent244'));await p.check('#enableRent244');
 await p.fill('.due244','1200.25');await p.fill('.paid244','0');assert.match(await p.innerText('.rent-row244 output'),/尚差 1,200.25/);
 await fits(p,'.rent244');await h.screenshot(p,'vat244-rent');
 await p.click('#saveContract220');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const b=await h.backup(p),row=b.data.contracts.find(c=>c.id==='owned-a');
 assert.equal(row.endDate,'');assert.deepEqual(row.ownedRent244.rows,[{month:'2026-10',due:120025,paid:0}]);
 await h.reload(p);await nav(p,'pdf');await p.selectOption('#pdfScope','contractsDetail');
 const control=p.locator('[data-detail-group239=ownedCheck]');
 assert(!await control.isChecked());assert.doesNotMatch(await p.innerText('#pdfPaper217'),/1,200.25/);
 await control.check();assert.match(await p.innerText('#pdfPaper217'),/1,200.25/);
 await nav(p,'contracts');await open();assert.equal(await p.inputValue('.paid244'),'0');
 await p.fill('.due244','135.55');await p.uncheck('#enableRent244');await p.click('#saveContract220');
 await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const saved=(await h.backup(p)).data.contracts.find(c=>c.id==='owned-a').ownedRent244;
 assert.equal(saved.enabled,false);assert.equal(saved.rows[0].due,13555);
}
async function embedded(p,h){
 await nav(p,'work');await p.click('[data-work-focus=accounting]');
 await p.click('#accountHost244 [data-account-focus=missing]');await p.click('#addAccountingMissingBtn');
 await p.fill('#acctItemName','合成測試憑證');await save(p);
 assert.match(await p.innerText('#accountHost244'),/合成測試憑證/);
 await fits(p,'#accountHost244');await h.screenshot(p,'vat244-account');
 await p.click('.client-card[data-pcid="2026-1::synthetic-b"]');
 await p.click('[data-work-focus=accounting]');assert.match(await p.textContent('#accountHost244 .accounting-detail-name'),/合成測試客戶乙/);
 await p.selectOption('#topPeriod','2026-2');await p.click('[data-work-focus=accounting]');
 await p.click('#accountingLocked218 button');await p.waitForSelector('#unlockReason');
 await p.click('#modalRoot [data-close]');assert.equal(await p.locator('.nav-btn[data-view=accounting],#view-accounting').count(),0);assert.equal(await p.locator('#workMainPane #accountingDetail').count(),1);
}
async function draft(p,h){
 await seed(p,h);await nav(p,'work');await p.click('[data-work-focus=accounting]');await p.click('[data-account-focus=complete]');
 await p.click('#markAccountingCompleteBtn');await p.fill('#accountingCompletedAtInput','2026-06-10T11:10');
 await p.click('#officeTab244');await p.click('#workMainTab');
 assert.equal(await p.inputValue('#accountingCompletedAtInput'),'2026-06-10T11:10');
 await p.click('#saveAccountingTimeBtn');await p.waitForSelector('#saveAccountingTimeBtn:enabled');
 await p.click('#officeTab244');await p.click('#newOffice244');await p.fill('#officeTitle244','草稿');
 assert(await p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))));
}
module.exports={office,scoped,owned,embedded,draft};
