'use strict';
// Browser flows for v2.46.0: batch billing fields, per-row paid amounts and 「從墨記匯入變更」. Synthetic data from vatRevisionContext only.
const assert=require('node:assert/strict');
const a='2026-1::synthetic-a',b='2026-1::synthetic-b';
async function records(p,store='periodClients'){return p.evaluate(async store=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});try{return await new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{db.close()}},store)}
async function patch(p,store,changes){await p.evaluate(async({store,changes})=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite'),s=tx.objectStore(store);for(const change of changes){const r=s.get(change.id);r.onsuccess=()=>s.put({...r.result,...change})}tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});db.close()},{store,changes})}
// The fixture's 2026-2 is 已結束 and receives 2026-1 balances, so a money change in 2026-1 needs 2026-2 unlocked first (commitBulk relocks it).
const unlockLater=p=>patch(p,'periods',[{id:'2026-2',unlocked:true}]);
const record=async(p,id,store='periodClients')=>(await records(p,store)).find(x=>x.id===id);
async function openBatch(p,action,form){await p.locator('.nav-btn[data-view="work"]').click();await p.locator('#bulkWork215 > summary').click();await p.locator('#bulkWork215 [data-bulk-work215="'+action+'"]').click();await p.locator(form).waitFor()}
const billingRow=(p,id)=>p.locator('#bulkBillingRows246 tr[data-pcid="'+id+'"]');
async function saveBilling(p){await p.locator('.bulk-module-modal216 .modal-foot button').last().click();await p.locator('#bulkBillingForm246').waitFor({state:'hidden'})}
async function billing(p){
 await openBatch(p,'billing','#bulkBillingForm246');
 assert.equal(await p.locator('#bulkBillingField246').inputValue(),'salesRevenue214');
 await billingRow(p,a).locator('[data-billing246="value"]').fill('120,000');
 await billingRow(p,b).locator('[data-billing246="value"]').fill('0');
 await saveBilling(p);
 assert.equal((await record(p,a)).salesRevenue214,120000);assert.equal((await record(p,b)).salesRevenue214,0,'zero is stored, not blank');
 await openBatch(p,'billing','#bulkBillingForm246');await p.locator('#bulkBillingField246').selectOption('bookkeepingFee');
 await billingRow(p,b).locator('[data-billing246="value"]').fill('2500');await unlockLater(p);await saveBilling(p);assert.equal((await record(p,'2026-2','periods')).unlocked,false,'later closed period relocked after the ledger refresh');
 const book=(await record(p,b)).fees.filter(f=>f.name==='記帳費');assert.equal(book.length,1);assert.equal(book[0].amount,2500);assert.equal(book[0].id,'2026-1-fee-synthetic-b','existing fee id kept');
 await openBatch(p,'billing','#bulkBillingForm246');await p.locator('#bulkBillingField246').selectOption('feeAdd');
 await p.locator('#bulkBillingFeeName246').fill('暫繳稅款');await p.locator('#bulkBillingCommonValue246').fill('2000');
 await p.locator('#bulkBillingSelect246').click();await unlockLater(p);await saveBilling(p);
 for(const id of [a,b]){const pc=await record(p,id),fee=pc.fees.at(-1);assert.equal(fee.name,'暫繳稅款');assert.equal(fee.amount,2000);assert.equal(fee.payableLinkType,'暫繳稅款');assert((pc.payableItems||[]).some(x=>x.linkedFeeId===fee.id),'linked payable created like the single editor')}
 await openBatch(p,'schedule','#bulkBillingForm246');assert.equal(await p.locator('#bulkBillingField246').inputValue(),'dueDateOverride');
 await billingRow(p,a).locator('[data-billing246="value"]').fill('2026-03-20');await saveBilling(p);assert.equal((await record(p,a)).dueDateOverride,'2026-03-20');
 await openBatch(p,'schedule','#bulkBillingForm246');await p.locator('#bulkBillingField246').selectOption('lawSnapshot');
 await billingRow(p,a).locator('.billing-choice246').check();await saveBilling(p);assert((await record(p,a)).lawSnapshot?.capturedAt,'law snapshot refreshed');
 await openBatch(p,'schedule','#bulkBillingForm246');await p.locator('#bulkBillingField246').selectOption('notApplicable');
 await billingRow(p,b).locator('[data-billing246="value"]').selectOption('true');await billingRow(p,b).locator('[data-billing246="reason"]').fill('合成停業');await saveBilling(p);
 const na=await record(p,b);assert.equal(na.notApplicable,true);assert.equal(na.notApplicableReason,'合成停業');
 await openBatch(p,'billing','#bulkBillingForm246');assert(await billingRow(p,b).locator('.billing-choice246').isDisabled(),'not-applicable rows are excluded from other batch fields');
 await p.locator('.bulk-module-modal216 [data-close]').click();
}
async function paidAmounts(p){
 await openBatch(p,'paid','#bulkWorkForm215');
 await p.locator('#bulkDate215').fill('2026-03-20');
 const row=p.locator('#bulkRows215 tr[data-pcid="'+a+'"]');await row.locator('.bulk-paid-amount246').fill('520');
 assert(await row.locator('.bulk-paid-late246').isVisible(),'paid date after the due date is flagged');
 p.once('dialog',dialog=>dialog.accept());
 await p.locator('.bulk-work-modal215 .modal-foot button').last().click();await p.locator('#bulkWorkForm215').waitFor({state:'hidden'});
 const pc=await record(p,a);assert.equal(pc.taxPaid,true);assert.equal(pc.taxPaidDate,'2026-03-20');assert.equal(pc.taxPaidAmount,520);
 assert((await records(p,'completed')).some(x=>x.periodClientId===a&&x.type==='稅款已繳'));
}
async function sumiImport(p,h){
 const before=await record(p,a),client=await record(p,'synthetic-a','clients');
 // An earlier, still-locked period for the 「不可套用」 row; 2026-2 is unlocked so the 2026-1 tax change can refresh its carried balance.
 await p.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});await new Promise((resolve,reject)=>{const tx=db.transaction(['periods','periodClients'],'readwrite'),pcs=tx.objectStore('periodClients'),r=pcs.get('2026-1::synthetic-a');r.onsuccess=()=>{tx.objectStore('periods').put({id:'2025-6',year:2025,slot:6,status:'已結束',unlocked:false,latestRemitDate:'2026-01-10',latestDispatchDate:'',dueDate:'2026-01-15'});pcs.put({...r.result,id:'2025-6::synthetic-a',periodId:'2025-6',taxAmount:0,fees:[],payments:[],payableItems:[],accountingMissingDocs:[],accountingReturnItems:[],carryInvoiceForward:false,openingSnapshot210:[]})};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});db.close()});
 await unlockLater(p);await h.reload(p);
 const changes=[
  {store:'periodClients',id:a,field:'taxAmount',old:500,new:650,label:'稅額'},
  {store:'periodClients',id:a,field:'notes',old:before.notes,new:'合成：墨記補充',label:'本期補充事項'},
  {store:'periodClients',id:b,field:'taxAmount',old:999,new:1,label:'稅額'},
  {store:'periodClients',id:'2025-6::synthetic-a',field:'notes',old:before.notes,new:'鎖定期別',label:'本期補充事項'},
  {store:'clients',id:'synthetic-a',field:'note',old:client.note||'',new:'合成客戶備註',label:'客戶備註'},
  {store:'calendarNotes',id:'synthetic-calendar',field:'content',old:'合成日曆記事',new:'合成日曆記事（墨記）',label:'記事內容'}
 ];
 const file={format:'sumi-vat-changes',version:1,createdAt:'2026-10-31T12:00:00.000Z',app:'墨記 SumiNotes 0.3.0',base:{sha256:'b'.repeat(64),exportedAt:'2026-10-31T11:00:00.000Z',appVersion:'2.45.0',backupVersion:12},changes};
 await p.locator('.nav-btn[data-view="backup"]').click();await p.locator('#sumiImportCard246').waitFor();
 await p.locator('#sumiImportFile246').setInputFiles({name:'合成.sumichanges.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
 await p.locator('#sumiImportPreview246').waitFor();
 const status=i=>p.locator('#sumiImportPreview246 tr[data-sumi-row246="'+i+'"] .badge').textContent();
 assert.equal(await status(0),'可套用');assert.equal(await status(2),'原值已變');assert.equal(await status(3),'不可套用');
 assert(await p.locator('#sumiImportPreview246 tr[data-sumi-row246="2"] .sumi-choice246').isDisabled());
 await h.download(p,()=>p.locator('#modalRoot .modal-foot button').last().click());
 await p.locator('#modalRoot .modal-foot button').filter({hasText:'確認已保存並套用'}).click();
 await p.locator('#modalRoot .modal-title').filter({hasText:'墨記變更匯入結果'}).waitFor();
 const after=await record(p,a);assert.equal(after.taxAmount,650);assert.equal(after.notes,'合成：墨記補充');assert.equal((await record(p,b)).taxAmount,500,'stale row not applied');
 assert.equal((await record(p,'synthetic-a','clients')).note,'合成客戶備註');assert.equal((await record(p,'synthetic-calendar','calendarNotes')).content,'合成日曆記事（墨記）');
 assert((await records(p,'calendarHistory')).some(x=>x.noteId==='synthetic-calendar'&&x.action==='編輯'));
 assert.deepEqual(after.openingSnapshot210!==undefined,true,'ledger snapshot refreshed through commitBulk');assert.equal((await record(p,'2025-6::synthetic-a')).notes,before.notes,'locked period untouched');assert.equal((await record(p,'2026-2','periods')).unlocked,false,'later period relocked');
 await p.locator('#modalRoot [data-close]').click();
}
module.exports={billing,paidAmounts,sumiImport};
