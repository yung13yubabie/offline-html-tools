'use strict';
// VAT 2.48 inner-level batches: 租金收付勾選（依月份）, plan date fill, owned 實付 fill, office step ticks,
// accounting select-all. Synthetic data only. Registered in tests/browser-smoke.cjs (vatRevisionContext
// seeds synthetic-a/-b, clock 2026-10-31). Not run in the authoring environment (no Chromium there).
const assert=require('node:assert/strict');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();
function readStore(p,name){
 return p.evaluate(store=>new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)}}),name);
}
async function seed(p,store,rows){
 await p.evaluate(async({store,rows})=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  await new Promise((resolve,reject)=>{const tx=db.transaction([store],'readwrite');for(const r of rows)tx.objectStore(store).put(r);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  db.close();
 },{store,rows});
}
const toast=(p,text)=>p.waitForFunction(t=>[...document.querySelectorAll('.toast')].some(x=>x.textContent.includes(t)),text);
const saveModal=p=>p.locator('#modalRoot .modal-foot button:last-child').click();
const engine=createContractsEngine220(),leases=createLeaseEngine224(),clients=[{id:'synthetic-a'},{id:'synthetic-b'}],at='2026-01-01T00:00:00.000Z';
const pay=(id,date,amount,extra={})=>({id,date,amount,residency:'resident',nhiRule:'standard',taxActual:null,nhiActual:null,note:'',...extra});
const contract=(id,clientId,extra)=>engine.save({draft:{id,clientId,categoryId:'lease',title:'合成內層 '+id,startDate:'2026-01-01',endDate:'2026-12-31',closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',
 rental:{kind:'company',name:'合成出租方',address:'合成地址（非真實）',contact:''},lease:{...leases.defaultLease(),frequency:2,steps:[{from:'2026-01-01',cents:3_000_000}]},...extra},clients,categories:[],at});
const owned=(id,clientId,rows)=>contract(id,clientId,{rental:{kind:'owned',name:'',contact:'',address:'合成自有據點'},reminderEnabled:false,lease:undefined,ownedRent244:{enabled:true,rows}});
async function openManage(p,id,clientId){
 await nav(p,'contracts');
 const folder=p.locator('#contractsList220 [data-client-folder222="'+clientId+'"]');
 if(await folder.getAttribute('open')===null)await folder.locator(':scope > summary').click();
 await p.locator('#contractsList220 [data-contract-id220="'+id+'"]').getByRole('button',{name:'管理合約',exact:true}).click();
 await p.locator('#saveContract220').waitFor();
}

async function rentTicks(p,h){
 const company=contract('tc','synthetic-a'),person=contract('ti','synthetic-b',{rental:{kind:'individual',name:'合成房東',address:'合成路 1 號',contact:''},
  leasePayments:[pay('p9','2026-09-05',3_000_000,{residency:'nonresident',coverageMonths:['2026-09']})]});
 const self=owned('to','synthetic-a',[{month:'2026-10',due:2_000_000,paid:null}]),split=contract('ts','synthetic-b',{rental:{kind:'individual',name:'合成房東乙',address:'',contact:''},rentInstallments:2});
 await seed(p,'contracts',[company,person,self,split]);await h.reload(p);await nav(p,'contracts');
 await p.locator('#contractBatchMenu247 > summary').click();
 await p.click('#contractRentTicks248');
 await p.locator('#modalRoot .ticks248-modal').waitFor();
 assert.equal(await p.inputValue('#ticks248Month'),'2026-10','defaults to this month');
 const rows=kind=>p.locator(`[data-ticks248="${kind}"] [data-ticks-row248]`);
 assert.deepEqual([await rows('individual').count(),await rows('paid').count(),await rows('owned').count()],[1,1,1]);
 assert.match(await rows('individual').innerText(),/非居住者[\s\S]*沿用最近一筆/);
 assert.equal(await rows('individual').locator('[data-ticks-amount248]').inputValue(),'30000');
 assert.match(await rows('paid').innerText(),/含 2026\/01 起 10 個月/);
 assert.match(await p.locator('.ticks248-more').first().textContent(),/合成內層 ts[\s\S]*多次給付/,'skipped contract listed with its reason');
 await p.check('[data-ticks-all248="individual"]');await p.check('[data-ticks-all248="paid"]');await p.check('[data-ticks-all248="owned"]');
 assert.match(await p.innerText('#ticks248Count'),/已勾選 3 \/ 3/);
 await saveModal(p);
 await p.locator('#ticks248Error').filter({hasText:'實際給付日'}).waitFor();
 assert.deepEqual((await readStore(p,'contracts')).map(r=>r.revision),[1,1,1,1],'nothing written');
 await p.fill('#ticks248Date','2026-10-05');
 await p.setViewportSize({width:320,height:844});
 assert(await p.locator('#modalRoot .modal-body').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'fits at 320 px');
 await h.screenshot(p,'vat248-rent-ticks-mobile');
 await p.setViewportSize({width:1440,height:1000});
 await h.screenshot(p,'vat248-rent-ticks-desktop');
 p.once('dialog',d=>d.accept());
 await saveModal(p);
 await toast(p,'已儲存 2026/10 租金勾選 3 筆合約');
 const stored=Object.fromEntries((await readStore(p,'contracts')).map(r=>[r.id,r]));
 assert.equal(stored.tc.rentPaidThrough,'2026-10');assert.equal(stored.tc.revision,2);
 const added=stored.ti.leasePayments.find(r=>r.coverageMonths?.[0]==='2026-10');
 assert.deepEqual([added.date,added.amount,added.residency,added.nhiRule,added.taxActual,added.nhiActual,added.note],['2026-10-05',3_000_000,'nonresident','standard',null,null,'']);
 assert.equal(stored.ti.leasePayments.length,2);assert.equal(stored.ti.revision,2);
 assert.equal(stored.to.ownedRent244.rows[0].paid,2_000_000);
 assert.equal(stored.ts.revision,1,'skipped contract untouched');
 // Same month again: everything is done.
 await p.locator('#contractBatchMenu247 > summary').click();await p.click('#contractRentTicks248');
 await p.locator('#modalRoot .ticks248-modal').waitFor();
 assert.equal(await p.locator('[data-ticks-row248]').count(),0);
 assert.match(await p.locator('.ticks248-more').last().textContent(),/此月已完成 3 筆/);
 await p.locator('#modalRoot .modal-foot button').first().click();
}

async function insideContract(p,h){
 const person=contract('tp','synthetic-a',{rental:{kind:'individual',name:'合成房東丙',address:'合成路 2 號',contact:''}});
 const self=owned('tw','synthetic-b',[{month:'2026-09',due:2_000_000,paid:null},{month:'2026-10',due:2_000_000,paid:1_500_000}]);
 await seed(p,'contracts',[person,self]);await h.reload(p);
 await openManage(p,'tp','synthetic-a');
 await p.locator('#lease-tab-review').click();
 await p.locator('#leasePayYear238').selectOption('');await p.locator('#leasePayPeriod239').selectOption('');
 await p.locator('#leasePlanDetails242').evaluate(n=>{n.open=true;});
 await p.check('#leasePlanAll242');await p.click('#leasePlanBatch242');
 await p.locator('#leasePlanEditor242').waitFor({state:'visible'});
 await p.fill('#leasePlanDay248','31');await p.click('#leasePlanFill248');
 const date=month=>p.locator(`[data-plan-entry242="${month}"] [data-plan-date242]`).inputValue();
 assert.deepEqual([await date('2026-01'),await date('2026-02'),await date('2026-04')],['2026-01-31','2026-02-28','2026-04-30']);
 p.once('dialog',d=>d.accept());await p.click('#leasePlanApply242');
 await p.locator('#leasePlanEditor242').waitFor({state:'hidden'});
 await p.click('#saveContract220');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const saved=(await readStore(p,'contracts')).find(r=>r.id==='tp');
 assert.equal(saved.leasePayments.length,12);assert(saved.leasePayments.some(r=>r.date==='2026-02-28'&&r.coverageMonths[0]==='2026-02'));
 // 自有租金核對: select all, only the blank 實付 row is filled.
 await openManage(p,'tw','synthetic-b');
 await p.locator('#ownedBatch248').waitFor();
 assert(await p.locator('#ownedFill248').isDisabled());
 await p.check('#ownedAll248');
 await p.click('#ownedFill248');
 const paid=p.locator('.rent-row244 .paid244');
 assert.deepEqual([await paid.nth(0).inputValue(),await paid.nth(1).inputValue()],['20000','15000']);
 await h.screenshot(p,'vat248-owned-fill');
 await p.click('#saveContract220');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const ownedSaved=(await readStore(p,'contracts')).find(r=>r.id==='tw');
 assert.deepEqual(ownedSaved.ownedRent244.rows.map(r=>r.paid),[2_000_000,1_500_000]);
}

async function officeTicks(p,h){
 const row={id:'office-inner248',title:'合成交辦：步驟勾選',createdAt:at,updatedAt:at,revision:1,members:[
  {clientId:'synthetic-a',status:'pending',steps:[{done:false,text:'已電話提醒'},{done:false,text:'收到資料'}]},
  {clientId:'synthetic-b',status:'doing',steps:[{done:true,text:'已電話提醒'}]}]};
 await seed(p,'officeRequests',[row]);await h.reload(p);
 await nav(p,'work');await p.click('#officeTab244');
 await p.click('#officeTicks248');
 assert.equal(await p.inputValue('#officeTickText248'),'已電話提醒');
 const choice=id=>p.locator(`.choice244[value="${id}"]`);
 assert(await choice('synthetic-a').isChecked(),'not-yet-done member preselected');
 assert(!(await choice('synthetic-b').isChecked()),'already done member not preselected');
 await saveModal(p);await toast(p,'已更新 1 位客戶的步驟');
 const [saved]=await readStore(p,'officeRequests');
 assert.equal(saved.revision,2);
 assert.deepEqual(saved.members[0].steps,[{done:true,text:'已電話提醒'},{done:false,text:'收到資料'}]);
 assert.equal(saved.members[0].status,'pending');
 // Inside one member: 全部勾選完成.
 await p.locator('.member244[data-index="0"] button').click();
 await p.click('#stepsAll248');
 assert.equal(await p.locator('#steps244 .step244 > input[type=checkbox]:checked').count(),2);
 await saveModal(p);await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const [after]=await readStore(p,'officeRequests');
 assert(after.members[0].steps.every(s=>s.done));
}

async function accountingSelectAll(p,h){
 await nav(p,'work');await p.locator('[data-work-focus=accounting]').click();
 await p.locator('[data-pcid="2026-1::synthetic-a"]').click();await p.locator('[data-account-focus="missing"]').click();
 const panel=p.locator('[data-acct-panel="missing"]'),all=panel.locator('.acct-all248');
 assert.equal(await all.count(),1);
 await all.check();
 const rows=panel.locator('.acct-row-check:not([data-origin-pc])');
 assert.equal(await rows.count(),await panel.locator('.acct-row-check:not([data-origin-pc]):checked').count());
 assert(await panel.locator('[data-acct-batch-action="done"]').isEnabled(),'existing batch buttons follow the select-all');
 await rows.first().uncheck();
 assert(await all.evaluate(n=>n.indeterminate||!n.checked));
}

module.exports={rentTicks,insideContract,officeTicks,accountingSelectAll};
