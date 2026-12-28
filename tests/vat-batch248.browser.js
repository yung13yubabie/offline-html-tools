'use strict';
// VAT 2.48: one slip allocated to several payments; batch contract renewal. Synthetic data only.
// Registered in tests/browser-smoke.cjs (vatRevisionContext seeds synthetic-a/-b, clock 2026-10-31).
// Not run in the authoring environment (no Chromium there).
const assert=require('node:assert/strict');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();
function readStore(p,name){
 return p.evaluate(store=>new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)}}),name);
}
async function seed(p,rows){
 await p.evaluate(async rows=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  await new Promise((resolve,reject)=>{const tx=db.transaction(['contracts'],'readwrite');for(const r of rows)tx.objectStore('contracts').put(r);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  db.close();
 },rows);
}
const toast=(p,text)=>p.waitForFunction(t=>[...document.querySelectorAll('.toast')].some(x=>x.textContent.includes(t)),text);
const engine=createContractsEngine220(),leases=createLeaseEngine224(),clients=[{id:'synthetic-a'},{id:'synthetic-b'}],at='2026-01-01T00:00:00.000Z';
const base=(id,clientId,extra)=>engine.save({draft:{id,clientId,categoryId:'lease',title:'合成248 '+id,startDate:'2025-12-01',endDate:'2026-11-30',closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'合成備註',
 rental:{kind:'company',name:'合成出租方',address:'合成地址（非真實）',contact:''},lease:{...leases.defaultLease(),frequency:2,deposit:6_000_000,steps:[{from:'2025-12-01',cents:3_000_000}]},...extra},clients,categories:[],at});
async function openManage(p,id,clientId){
 await nav(p,'contracts');
 const folder=p.locator('#contractsList220 [data-client-folder222="'+clientId+'"]');
 if(await folder.getAttribute('open')===null)await folder.locator(':scope > summary').click();
 await p.locator('#contractsList220 [data-contract-id220="'+id+'"]').getByRole('button',{name:'管理合約',exact:true}).click();
 await p.locator('#saveContract220').waitFor();
}

async function slipAllocation(p,h){
 const pay=(id,date,extra={})=>({id,date,amount:3_000_000,residency:'resident',nhiRule:'standard',taxActual:null,nhiActual:null,note:'',...extra});
 const record=base('alloc','synthetic-a',{startDate:'2026-01-01',endDate:'2026-12-31',rental:{kind:'individual',name:'合成房東',address:'合成路 1 號',contact:''},
  lease:{...leases.defaultLease(),frequency:2,deposit:null,steps:[{from:'2026-01-01',cents:3_000_000}]},
  leasePayments:[pay('p1','2026-01-05'),pay('p2','2026-02-05'),pay('p3','2026-03-05',{taxDocument:{status:'missing',amount:null,date:'',reference:''}})]});
 await seed(p,[record]);await h.reload(p);
 await openManage(p,record.id,'synthetic-a');
 await p.locator('#lease-tab-review').click();
 await p.locator('#leasePayYear238').selectOption('');await p.locator('#leasePayPeriod239').selectOption('');
 const box=p.locator('#leaseAlloc248'),rowsOf=()=>box.locator('[data-alloc-row248]');
 await p.locator('[data-review-part240="tax"] [data-alloc248="tax"]').click();
 await box.waitFor({state:'visible'});
 assert.equal(await rowsOf().count(),3);
 assert(await box.locator('[data-alloc-pick248="p3"]').isDisabled(),'a payment with a tax document is locked until replace');
 assert(await p.locator('#leasePayNew238').evaluate(n=>!!n.closest('[inert]')),'other editors are inert while allocating');
 await p.fill('#leaseAllocTotal248','6000');await p.fill('#leaseAllocDate248','2026-04-10');await p.fill('#leaseAllocRef248','SYNTHETIC-SLIP-Q1');
 await box.locator('[data-alloc-pick248="p1"]').check();await box.locator('[data-alloc-pick248="p2"]').check();
 assert.equal(await box.locator('[data-alloc-amount248="p1"]').inputValue(),'3000','default = expected withholding');
 assert.match(await p.innerText('#leaseAllocSummary248'),/合計相符/);
 await box.locator('[data-alloc-amount248="p2"]').fill('2999.99');
 assert.match(await p.innerText('#leaseAllocSummary248'),/差額 0\.01 元/);
 assert(await p.locator('#leaseAllocCheck248').isDisabled(),'save refused while the sum differs');
 // The contract save refuses an unapplied allocation.
 await p.locator('#saveContract220').click();
 await p.locator('#leaseError224').filter({hasText:'單據分配尚未套用'}).waitFor();
 await p.click('#leaseAllocSettle248');
 assert.equal(await box.locator('[data-alloc-amount248="p2"]').inputValue(),'3000');
 await p.setViewportSize({width:320,height:844});
 assert(await box.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'allocation fits at 320 px');
 await h.screenshot(p,'vat248-slip-allocation-mobile');
 await p.setViewportSize({width:1440,height:1000});
 await h.screenshot(p,'vat248-slip-allocation-desktop');
 await p.click('#leaseAllocCheck248');
 await box.waitFor({state:'hidden'});
 assert.equal(await p.locator('[data-lease-pay-row238]').filter({hasText:'單據相符'}).count(),2);
 // Second slip: 二代健保 for all three at the default, kept pending.
 await p.locator('[data-review-part240="nhi"] [data-alloc248="nhi"]').click();
 assert.equal(await p.locator('#leaseAllocPart248').inputValue(),'nhi');
 await p.check('#leaseAllocAll248');
 await p.fill('#leaseAllocTotal248','1899');
 assert.match(await p.innerText('#leaseAllocSummary248'),/已選 3 筆[\s\S]*合計相符/);
 await p.click('#leaseAllocPending248');await box.waitFor({state:'hidden'});
 await p.locator('#saveContract220').click();await toast(p,'租約費用已儲存');
 const saved=(await readStore(p,'contracts')).find(r=>r.id===record.id);
 assert.equal(saved.revision,record.revision+1,'one contract save');
 const [p1,p2,p3]=saved.leasePayments;
 assert.deepEqual(p1.taxDocument,{status:'checked',amount:300_000,date:'2026-04-10',reference:'SYNTHETIC-SLIP-Q1'});
 assert.deepEqual(p2.taxDocument,{status:'checked',amount:300_000,date:'2026-04-10',reference:'SYNTHETIC-SLIP-Q1'});
 assert.deepEqual(p3.taxDocument,{status:'missing',amount:null,date:'',reference:''},'existing document kept');
 assert.deepEqual(saved.leasePayments.map(r=>[r.nhiDocument.status,r.nhiDocument.amount]),[['pending',63_300],['pending',63_300],['pending',63_300]]);
 // Replace: the third payment's 缺單 can be replaced only when asked.
 await p.locator('[data-review-part240="tax"] [data-alloc248="tax"]').click();
 await p.check('#leaseAllocReplace248');
 assert(await box.locator('[data-alloc-pick248="p3"]').isEnabled());
 await p.fill('#leaseAllocTotal248','9000');await p.check('#leaseAllocAll248');
 p.once('dialog',dialog=>dialog.accept());
 await p.click('#leaseAllocCheck248');await box.waitFor({state:'hidden'});
 p.once('dialog',dialog=>dialog.accept());
 await p.locator('#cancelContract220').click();
 const unchanged=(await readStore(p,'contracts')).find(r=>r.id===record.id);
 assert.equal(unchanged.leasePayments[2].taxDocument.status,'missing','nothing written until the contract is saved');
}

async function batchRenew(p,h){
 const rows=[base('ra','synthetic-a'),base('rsteps','synthetic-a',{lease:{...leases.defaultLease(),frequency:2,steps:[{from:'2025-12-01',cents:3_000_000},{from:'2026-06-01',cents:3_200_000}]}}),
  base('rb','synthetic-b',{categoryId:'other',startDate:'2026-01-01',endDate:'2026-12-31',lease:undefined,rental:undefined})];
 await seed(p,rows);await h.reload(p);await nav(p,'contracts');
 await p.locator('#contractBatchMenu247 > summary').click();
 await p.click('#contractRenewBatch248');
 await p.locator('#modalRoot .renew248-modal').waitFor();
 assert.equal(await p.locator('[data-renew-row248]').count(),2);
 assert.match(await p.locator('.renew248-skipped').textContent(),/合成248 rsteps[\s\S]*調租/,'closed <details> still lists the skipped contract');
 const row=id=>p.locator('[data-renew-row248="'+id+'"]');
 assert(await row('ra').isVisible());assert(await row('rb').isHidden(),'not-yet-due hidden by the default filter');
 await p.selectOption('#renew248Filter','all');
 assert.equal(await row('ra').locator('[data-renew-end248]').inputValue(),'2027-11-30','same length as the previous term');
 assert.equal(await row('ra').locator('[data-renew-rent248]').inputValue(),'30000');
 assert.equal(await row('rb').locator('[data-renew-end248]').inputValue(),'2027-12-31');
 await p.check('#renew248All');
 assert.match(await p.innerText('#renew248Count'),/已選 2 \/ 2/);
 // One bad row refuses the whole batch.
 await row('rb').locator('[data-renew-end248]').fill('2026-12-15');
 await p.locator('#modalRoot .modal-foot button:last-child').click();
 await p.locator('#renewBatchError248').filter({hasText:'合成248 rb'}).waitFor();
 assert.equal((await readStore(p,'contracts')).length,3,'nothing written');
 await row('rb').locator('[data-renew-end248]').fill('2027-06-30');
 await row('rb').locator('[data-renew-rent248]').fill('15000');
 await h.screenshot(p,'vat248-batch-renew');
 await p.locator('#modalRoot .modal-foot button:last-child').click();
 await toast(p,'已續約 2 筆合約');
 const stored=await readStore(p,'contracts');
 const na=stored.find(r=>r.previousContractId==='ra'),nb=stored.find(r=>r.previousContractId==='rb');
 assert(na&&nb);assert.equal(stored.length,5);
 assert.deepEqual([na.startDate,na.endDate,na.lease.steps,na.lease.deposit,na.note,na.revision],['2026-12-01','2027-11-30',[{from:'2026-12-01',cents:3_000_000}],6_000_000,'',1]);
 assert.deepEqual([nb.startDate,nb.endDate,nb.lease.steps,nb.categoryId],['2027-01-01','2027-06-30',[{from:'2027-01-01',cents:1_500_000}],'other']);
 assert.equal(stored.find(r=>r.id==='rsteps').revision,1,'skipped contract untouched');
 // The previous terms now read 已續約 and lose their 續約 button, as after a single renewal.
 for(const [id,clientId] of [['ra','synthetic-a'],['rb','synthetic-b']]){
  const folder=p.locator('#contractsList220 [data-client-folder222="'+clientId+'"]');
  if(await folder.getAttribute('open')===null)await folder.locator(':scope > summary').click();
  const item=p.locator('#contractsList220 [data-contract-id220="'+id+'"]');
  assert.match(await item.innerText(),/已續約/);
  assert.equal(await item.locator('[data-contract-renew221]').count(),0);
 }
}

module.exports={slipAllocation,batchRenew};
