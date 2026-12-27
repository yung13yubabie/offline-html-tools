const assert=require('node:assert/strict');
const row=(p,id)=>p.locator('#bulkRows215 tr[data-pcid="'+id+'"]');
const a='2026-1::synthetic-a',b='2026-1::synthetic-b';
async function records(p,store='periodClients'){return p.evaluate(async store=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});try{return await new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{db.close()}},store)}
async function patch(p,store,changes){await p.evaluate(async({store,changes})=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite'),s=tx.objectStore(store);for(const change of changes){const r=s.get(change.id);r.onsuccess=()=>s.put({...r.result,...change})}tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});db.close()},{store,changes})}
async function extras(p,specs){await p.evaluate(async specs=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});await new Promise((resolve,reject)=>{const tx=db.transaction('periodClients','readwrite'),s=tx.objectStore('periodClients'),r=s.get('2026-1::synthetic-b');r.onsuccess=()=>{for(const spec of specs)s.put({...r.result,id:spec.id,clientId:spec.id,periodId:'2026-1',snapshot:{...r.result.snapshot,code:spec.id,name:'合成批次 '+spec.id},payments:[],fees:[],openingSnapshot210:[],taxAmount:'',appointmentDate:'',...spec})};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()},specs)}
async function open(p,action){await p.locator('.nav-btn[data-view="work"]').click();await p.locator('#bulkWork215 > summary').click();await p.locator('#bulkWork215 [data-bulk-work215="'+action+'"]').click();await p.locator('#bulkWorkForm215').waitFor()}
async function save(p){await p.locator('.bulk-work-modal215 .modal-foot button').last().click()}
async function saved(p){await p.locator('#bulkWorkForm215').waitFor({state:'hidden'})}
async function close(p,dirty=false){if(dirty)p.once('dialog',d=>d.accept());await p.locator('.bulk-work-modal215 [data-close]').click();await p.locator('#bulkWorkForm215').waitFor({state:'hidden'})}
async function exportFilters(p,h){
 await patch(p,'periodClients',[{id:a,appointmentDate:'',taxAmount:''},{id:b,appointmentDate:'2026-11-17',taxAmount:0}]);await extras(p,[{id:'negative',appointmentDate:'2026-11-17',taxAmount:-100},{id:'positive',plannedTaxPayDate:'2026-11-20',taxAmount:200},{id:'na',notApplicable:true,taxAmount:300}]);await h.reload(p);
 await p.locator('.nav-btn[data-view="templates"]').click();await p.locator('[data-template-tab="export"]').click();await p.locator('#exportTemplateClearBtn').click();await p.locator('.txt-template-choice[value="firstBilling"]').check();
 const ids=()=>p.locator('#txtClients option').evaluateAll(es=>es.map(e=>e.value).sort());assert.deepEqual(await ids(),[a,b,'negative','positive'].sort());
 await p.locator('#exportDateStatus215').selectOption('missing');assert.deepEqual(await ids(),[a,'positive'].sort());await p.locator('#exportTaxStatus215').selectOption('missing');assert.deepEqual(await ids(),[a]);await p.locator('#txtSelectAllBtn').click();assert.match(await p.locator('#exportFilterCount215').innerText(),/已選 1 家/);let txt=await h.download(p,()=>p.locator('#exportTxtBtn').click());assert.match(txt.toString(),/合成測試客戶甲/);assert(!txt.toString().includes('合成測試客戶乙'));
 await p.locator('#exportDateStatus215').selectOption('set');assert.deepEqual(await ids(),[]);assert.equal(await p.locator('#txtClients option:checked').count(),0,'Filter removes stale selections');await p.locator('#exportTaxStatus215').selectOption('set');assert.deepEqual(await ids(),[b,'negative'].sort(),'Zero and negative taxes are registered');
 await p.locator('#exportDateStatus215').selectOption('all');await p.locator('#exportDateField215').selectOption('plannedTaxPayDate');await p.locator('#exportDateStatus215').selectOption('set');assert.deepEqual(await ids(),['positive']);
 await p.locator('#txtSelectAllBtn').click();await p.locator('#txtClientSearch').fill('no-synthetic-match');assert.deepEqual(await ids(),[]);assert.equal(await p.locator('#txtClients option:checked').count(),0);await p.locator('#txtClientSearch').fill('');
 const payment=p.locator('#exportTaxPayment229');
 await payment.selectOption('unpaid');assert.deepEqual(await ids(),['positive']);
 await payment.selectOption('paid');assert.deepEqual(await ids(),[]);
 await p.locator('#exportDateStatus215').selectOption('all');
 await payment.selectOption('none');assert.deepEqual(await ids(),[b,'negative'].sort());
 await p.locator('#txtSelectAllBtn').click();assert.equal(await p.locator('#txtClients option:checked').count(),2);
 await payment.selectOption('all');
 await p.locator('#exportDateStatus215').selectOption('all');await p.locator('#exportDateField215').selectOption('appointmentDate');await p.locator('#exportTaxStatus215').selectOption('all');await p.locator('#exportTemplateClearBtn').click();await p.locator('.txt-template-choice[value="collectionTomorrow211_default"]').check();assert.deepEqual(await ids(),[],'Existing target-date guard still applies to collection reminders');
 await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await h.screenshot(p,'vat215-export-filters-mobile');
}
async function datesAndPaid(p,h){
 const original=await records(p),paymentJSON=JSON.stringify(original.map(x=>[x.id,x.payments]));
 await open(p,'date');assert.equal(await p.locator('#bulkDateField215').inputValue(),'appointmentDate');assert.match(await row(p,a).innerText(),/TEST-A/);assert.match(await row(p,b).innerText(),/合成聯絡人/);await row(p,a).locator('.bulk-value215').fill('2026-11-17');await row(p,b).locator('.bulk-value215').fill('');await save(p);assert.match(await p.locator('#bulkError215').innerText(),/有效日期/);assert.equal((await records(p)).find(x=>x.id===a).appointmentDate,'2026-03-01','Invalid later row causes no earlier save');
 await row(p,b).locator('.bulk-value215').fill('2026-11-18');await p.locator('#bulkSearch215').fill('TEST-A');assert.match(await p.locator('#bulkCount215').innerText(),/已勾選 2 家.*搜尋外/);p.once('dialog',d=>d.dismiss());await p.locator('.bulk-work-modal215 [data-close]').click();assert(await p.locator('#bulkWorkForm215').isVisible());assert.equal(await row(p,a).locator('.bulk-value215').inputValue(),'2026-11-17');await save(p);await saved(p);
 let rows=await records(p);for(const [id,date]of [[a,'2026-11-17'],[b,'2026-11-18']]){const pc=rows.find(x=>x.id===id);assert.equal(pc.appointmentDate,date);assert.equal(pc.scheduleHistory.at(-1).newDate,date);assert.equal(pc.notes,original.find(x=>x.id===id).notes)}assert.equal(rows.find(x=>x.id==='2026-2::synthetic-a').appointmentDate,'2026-03-01');
 await p.locator('.client-card[data-pcid="'+a+'"]').click();await p.locator('[data-work-focus="receipt"]').click();assert.equal(await p.locator('#wAppointment').inputValue(),'2026-11-17','Individual form immediately receives batch date');
 await open(p,'date');await p.locator('#bulkDateField215').selectOption('plannedTaxPayDate');await p.locator('#bulkDate215').fill('2026-11-20');await p.locator('#bulkSearch215').fill('TEST-A');await p.locator('#bulkSelectVisible215').click();assert(await row(p,a).locator('.bulk-choice215').isChecked());assert.equal(await row(p,b).locator('.bulk-choice215').isChecked(),false,'Select matching clients leaves hidden clients unchanged');await p.locator('#bulkApplyDate215').click();await save(p);await saved(p);rows=await records(p);assert.equal(rows.find(x=>x.id===a).plannedTaxPayDate,'2026-11-20');assert.equal(rows.find(x=>x.id===a).appointmentDate,'2026-11-17');assert.equal(rows.find(x=>x.id===b).plannedTaxPayDate||'','');
 await extras(p,[{id:'zero',taxAmount:0},{id:'credit',taxAmount:-100},{id:'na',taxAmount:100,notApplicable:true}]);await h.reload(p);await open(p,'paid');for(const id of ['zero','credit','na'])assert(await row(p,id).locator('.bulk-choice215').isDisabled());await p.locator('#bulkDate215').fill('2026-11-16');await row(p,a).locator('.bulk-choice215').check();await row(p,b).locator('.bulk-choice215').check();await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const saveBox=await p.locator('.bulk-work-modal215 .modal-foot button').last().boundingBox(),toggleBox=await p.locator('#offline-review-host').getByRole('button',{name:'修改標註',exact:true}).boundingBox();assert(saveBox.y+saveBox.height<=toggleBox.y||saveBox.x+saveBox.width<=toggleBox.x,'Feedback dock cannot obscure Save');await p.locator('.bulk-work-modal215 .modal-body').evaluate(el=>el.scrollTop=0);await h.screenshot(p,'vat215-batch-paid-mobile');await p.setViewportSize({width:1440,height:1000});
 await p.evaluate(()=>{window.originalBulkGetAll215=IDBObjectStore.prototype.getAll;IDBObjectStore.prototype.getAll=function(...args){if(this.name==='settings')throw new Error('SYNTHETIC refresh failure after commit');return window.originalBulkGetAll215.call(this,...args)}});
 let lateMessage='',lateDialogs=0;p.on('dialog',function late(d){lateDialogs++;lateMessage=d.message();p.off('dialog',late);d.accept()});await p.locator('.bulk-work-modal215 .modal-foot button').last().evaluate(el=>{el.click();el.click()});await saved(p);assert.equal(lateDialogs,1,'2026/11/16 is after the 2026/03/15 due date: one late-payment confirmation, then the second click is ignored');assert.match(lateMessage,/2 家.*晚於繳款期限/);assert.match(await p.locator('.toast').last().innerText(),/已儲存.*畫面更新失敗/);await p.evaluate(()=>{IDBObjectStore.prototype.getAll=window.originalBulkGetAll215});rows=await records(p);for(const id of [a,b]){const pc=rows.find(x=>x.id===id);assert.equal(pc.taxPaid,true);assert.equal(pc.taxPaidDate,'2026-11-16');assert.equal(pc.taxPaidAmount,500)}assert.equal(JSON.stringify(rows.filter(x=>original.some(y=>y.id===x.id)).map(x=>[x.id,x.payments])),paymentJSON,'Tax payment does not create customer remittances');const completions=(await records(p,'completed')).filter(x=>x.type==='稅款已繳');assert.equal(completions.length,2,'Double click makes one record per company, even when refresh fails');
 await h.reload(p);await open(p,'paid');assert(await row(p,a).locator('.bulk-choice215').isDisabled());assert(await row(p,b).locator('.bulk-choice215').isDisabled());await close(p);await p.locator('.client-card[data-pcid="'+a+'"]').click();await p.locator('[data-work-focus="taxpay"]').click();assert(await p.locator('#wTaxPaid').isChecked());assert.equal(await p.locator('#wTaxPaidDate').inputValue(),'2026-11-16');
}
async function taxAndGuards(p,h){
 await open(p,'tax');const before=JSON.stringify(await records(p));await row(p,a).locator('.bulk-value215').fill('600');await row(p,b).locator('.bulk-value215').fill('700');await save(p);await p.locator('#bulkError215').waitFor({state:'visible'});assert.match(await p.locator('#bulkError215').innerText(),/已結束後期/);assert.equal(JSON.stringify(await records(p)),before,'Locked later opening aborts the entire batch');assert.equal(await row(p,b).locator('.bulk-value215').inputValue(),'700');
 await row(p,a).locator('.bulk-value215').fill('0');await save(p);await p.locator('#bulkError215').filter({hasText:'沖銷來源'}).waitFor();assert.equal(JSON.stringify(await records(p)),before,'Saved allocations cannot be reassigned');await row(p,a).locator('.bulk-value215').fill('600');
 await patch(p,'periods',[{id:'2026-2',unlocked:true}]);await save(p);await saved(p);let rows=await records(p);assert.equal(rows.find(x=>x.id===a).taxAmount,600);assert.equal(rows.find(x=>x.id===b).taxAmount,700);assert.equal((await records(p,'periods')).find(x=>x.id==='2026-2').unlocked,false,'Affected closed period relocks');
 await extras(p,[{id:'zero'},{id:'credit'}]);await h.reload(p);await open(p,'tax');await row(p,'zero').locator('.bulk-value215').fill('0');await row(p,'credit').locator('.bulk-value215').fill('-123.45');await h.screenshot(p,'vat215-batch-tax-desktop');
 await p.evaluate(()=>{window.originalBulkPut215=IDBObjectStore.prototype.put;let calls=0;IDBObjectStore.prototype.put=function(value,...args){if(this.name==='periodClients'&&['zero','credit'].includes(value.id)&&++calls===2)throw new DOMException('SYNTHETIC storage failure','QuotaExceededError');return window.originalBulkPut215.call(this,value,...args)}});await save(p);await p.locator('#bulkError215').filter({hasText:'SYNTHETIC storage failure'}).waitFor();await p.evaluate(()=>{IDBObjectStore.prototype.put=window.originalBulkPut215});rows=await records(p);assert.equal(rows.find(x=>x.id==='zero').taxAmount,'');assert.equal(rows.find(x=>x.id==='credit').taxAmount,'','Failure of the second write rolls back the first');assert.equal(await row(p,'credit').locator('.bulk-value215').inputValue(),'-123.45');await save(p);await saved(p);rows=await records(p);assert.equal(rows.find(x=>x.id==='zero').taxAmount,0);assert.equal(rows.find(x=>x.id==='credit').taxAmount,-123.45);
 await open(p,'tax');await row(p,'zero').locator('.bulk-value215').fill('123');await patch(p,'periodClients',[{id:'zero',notes:'SYNTHETIC concurrent change'}]);await save(p);await p.locator('#bulkError215').waitFor({state:'visible'});assert.match(await p.locator('#bulkError215').innerText(),/資料已更新/);rows=await records(p);assert.equal(rows.find(x=>x.id==='zero').taxAmount,0);assert.equal(rows.find(x=>x.id==='zero').notes,'SYNTHETIC concurrent change');assert.equal(await row(p,'zero').locator('.bulk-value215').inputValue(),'123');await close(p,true);
 await p.locator('#wNotes').evaluate(el=>{el.value='SYNTHETIC unsaved work draft';el.dispatchEvent(new Event('input',{bubbles:true}))});p.once('dialog',d=>d.dismiss());await p.locator('#bulkWork215 > summary').click();await p.locator('#bulkWork215 [data-bulk-work215="tax"]').click();assert.equal(await p.locator('#bulkWorkForm215').count(),0);assert.equal(await p.locator('#wNotes').inputValue(),'SYNTHETIC unsaved work draft');assert.notEqual((await records(p)).find(x=>x.id===a).notes,'SYNTHETIC unsaved work draft','Opening batch respects unsaved work');
 await patch(p,'periods',[{id:'2026-1',status:'已結束',unlocked:false}]);await h.reload(p);await p.locator('.nav-btn[data-view="work"]').click();await p.locator('#bulkWork215 > summary').click();await p.locator('#bulkWork215 [data-bulk-work215="paid"]').click();assert.equal(await p.locator('#bulkWorkForm215').count(),0);assert.match(await p.locator('.toast').last().innerText(),/解鎖/);
}
async function workAndClients(p,h){
 const nav=view=>p.locator(`.nav-btn[data-view="${view}"]`).click();
 const docs=[{id:'synthetic-file-1',name:'・合成憑證',note:'（本期）',status:'pending'},
  {id:'synthetic-file-2',name:'合成憑證',note:'本期',status:'pending'}];
 await patch(p,'periodClients',[{id:a,appointmentDate:'2026-03-01',carryInvoiceForward:true,accountingMissingDocs:docs},{id:b,carryInvoiceForward:false}]);
 await patch(p,'clients',[{id:'synthetic-a',shippingPreset:{type:'郵寄',addressSource:'client',recipientSource:'client'}}]);
 await h.reload(p);
 await nav('work');
 const quick=p.locator('#workQuickFilters229 [data-work-quick229="carry"]');
 assert(await quick.isVisible());
 await quick.click();
 assert.equal(await quick.getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('#workClientList [data-pcid]').count(),1);
 await quick.click();
 assert.equal(await p.locator('#workClientList [data-pcid]').count(),2);
 await p.locator(`#workClientList [data-pcid="${a}"]`).click();
 await p.locator('[data-work-focus="receipt"]').click();
 assert.equal(await p.locator('#workModuleGrid [role="tab"]').count(),5);
 assert.deepEqual(await p.locator('#bulkWork215 [data-bulk-work215]').evaluateAll(es=>es.map(e=>e.dataset.bulkWork215)),['receipt','date','tax','billing','carry','paid','schedule','payment','notes'],'2.46 adds 本期款項 and 期限／不適用 to the batch menu');
 await p.locator('#wNotes').fill('SYNTHETIC preserved after date mode');
 await p.locator('#dateModeBtn').click();
 await p.waitForFunction(()=>document.querySelector('#dateModeBtn').textContent==='民國');
 const roc=p.locator('#wAppointment + .work-roc-input229');
 await roc.waitFor();
 assert.equal(await roc.inputValue(),'115/03/01');
 assert.equal(await p.locator('#wNotes').inputValue(),'SYNTHETIC preserved after date mode');
 assert.match(await p.locator('#workCommonSettings').innerText(),/115\/03\/10/);
 await roc.fill('115/02/30');
 await p.locator('#saveWorkBtn').click();
 assert.equal(await roc.getAttribute('aria-invalid'),'true');
 assert.equal((await records(p)).find(row=>row.id===a).appointmentDate,'2026-03-01');
 await roc.fill('115/11/24');
 await p.locator('#saveWorkBtn').click();
 await p.locator('.toast').filter({hasText:'已儲存'}).last().waitFor();
 assert.equal((await records(p)).find(row=>row.id===a).appointmentDate,'2026-11-24');
 await p.locator('#editCurrentPeriodSettings').click();
 assert.equal(await p.locator('#epRemit + .work-roc-input229').inputValue(),'115/03/10');
 await p.locator('#modalRoot [data-close]').click();
 await p.locator('#dateModeBtn').click();
 await p.waitForFunction(()=>document.querySelector('#dateModeBtn').textContent==='西元');
 assert(await p.locator('#wAppointment').isVisible());

 await nav('clients');
 assert.match(await p.locator('#clientTable thead').innerText(),/客戶資料/);
 assert.doesNotMatch(await p.locator('#clientTable').innerText(),/\bclient\b/);
 const edit=p.locator('[data-edit-client="synthetic-a"]');
 await edit.click();
 assert.equal(await p.locator('#mShipType').inputValue(),'郵寄');
 assert(await p.locator('#mShipAddress').isHidden()&&await p.locator('#mShipRecipient').isHidden());
 await p.locator('#mShipAddressSource').selectOption('自訂');
 await p.locator('#mShipRecipientSource').selectOption('自訂');
 await p.locator('#mShipAddress').fill('SYNTHETIC SHIPMENT ADDRESS');
 await p.locator('#mShipRecipient').fill('SYNTHETIC RECIPIENT');
 await p.locator('#modalRoot .modal-foot button').last().click();
 await p.locator('#modalRoot.show').waitFor({state:'hidden'});
 await edit.click();
 assert.equal(await p.locator('#mShipType').inputValue(),'郵寄');
 assert.equal(await p.locator('#mShipAddress').inputValue(),'SYNTHETIC SHIPMENT ADDRESS');
 assert.equal(await p.locator('#mShipRecipient').inputValue(),'SYNTHETIC RECIPIENT');
 await p.locator('#mShipAddressSource').selectOption('client');
 assert(await p.locator('#mShipAddress').isHidden());
 await p.locator('#mShipAddressSource').selectOption('自訂');
 await h.screenshot(p,'vat229-client-editor');
 await p.locator('#modalRoot [data-close]').click();
 await nav('templates');
 await p.locator('#notificationTypeList [data-select-type="accountingMissing"]').click();
 await p.locator('#noticeClient').selectOption(a);
 await p.locator('#templateText').fill('{欠缺文件明細}');
 assert.equal(await p.locator('#templatePreview').inputValue(),'• 合成憑證（本期）');
}
module.exports={exportFilters,datesAndPaid,taxAndGuards,workAndClients};
