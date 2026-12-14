'use strict';
const assert=require('node:assert/strict');
const nav=(p,view)=>p.locator('.nav-btn[data-view="'+view+'"]').click();
async function fits(p,selector){
 for(const width of [320,390,1024,1440]){
  await p.setViewportSize({width,height:920});await p.waitForTimeout(120);
  const overflow=await p.locator(selector).evaluate(el=>Math.max(document.documentElement.scrollWidth-innerWidth,el.scrollWidth-el.clientWidth));
  assert(overflow<=1,selector+' overflow '+overflow+' at '+width);
 }
}
async function accountingFilters(p,h){
 await nav(p,'work');
 assert.equal(await p.locator('[data-view=accounting],#view-accounting').count(),0);
 assert.match(await p.innerText('[data-work-focus=accounting]'),/待補 1 件/);
 assert.equal(await p.locator('#workClientList .missing245').count(),2);
 await p.fill('#workSearch','NO_CLIENT_FOUND');
 await p.click('[data-work-focus=accounting]');
 assert.equal(await p.locator('#accountHost244').count(),0);
 assert.equal(await p.locator('#workModuleGrid [role=tab]').count(),5);
 await p.click('[data-work-focus=receipt]');assert(await p.isHidden('#accountTools245'));
 await p.fill('#workSearch','');
 await p.click('[data-work-quick229=missing]');await p.click('[data-work-focus=accounting]');
 await p.fill('#workSearch','no_such_test_customer');assert.equal(await p.locator('#accountHost244').count(),0);
 await p.fill('#workSearch','');await p.click('#accountingFocusBackBtn');
 assert.match(await p.innerText('.pending-list245'),/合成欠缺文件/);await p.click('.pending-list245');
 assert(await p.isVisible('[data-acct-panel=missing]'));
 await p.click('#accountingBatchMissingBtn');
 await p.selectOption('#acctDoc245','合成欠缺文件');assert(await p.isVisible('.batch-docs245'));await p.selectOption('#acctDoc245','');
 await p.selectOption('#acctFilter245','missing');await p.fill('#acctSearch245','TEST-A');
 await p.check('#acctAll245');await p.fill('#acctSearch245','TEST-B');
 assert.match(await p.innerText('#acctCount245'),/篩選外 1 家/);
 await p.fill('#acctSearch245','');await p.selectOption('#acctFilter245','selected');
 assert.equal(await p.locator('.acct-batch-client:visible').count(),1);
 await p.fill('#acctBatchName','合成薪資清冊');await fits(p,'#modalRoot .modal');await h.screenshot(p,'vat245-batch');
 await p.click('#modalRoot .modal-foot .primary');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 assert.equal(await p.inputValue('#accountDoc245'),'合成薪資清冊');
 assert.equal(await p.locator('#workClientList .client-card').count(),1);
 assert.match(await p.innerText('#workClientList'),/待補 2 件/);
 await fits(p,'#accountTools245');await h.screenshot(p,'vat245-work');
 await p.locator('.accounting-doc-table tr').filter({hasText:'合成薪資清冊'}).locator('[data-acct-quick229]').click();
 await p.waitForSelector('#workClientList .empty');
 await p.click('#accountClear245');await p.click('[data-account-focus=missing]');
 assert.equal(await p.locator('#workClientList .client-card').count(),2);
 assert.match(await p.innerText('[data-work-focus=accounting]'),/待補 1 件/);
 await p.click('[data-record-status227=return]:visible');await p.click('#accountingBatchReturnBtn');
 await p.check('#acctAll245');await p.fill('#acctBatchName','歸還合成資料');
 await p.click('#modalRoot .modal-foot .primary');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const b=await h.backup(p),pcs=b.data.periodClients.filter(pc=>pc.periodId==='2026-1');
 assert(pcs.every(pc=>pc.accountingReturnItems.some(d=>d.name==='歸還合成資料')));
 assert(!pcs[1].accountingMissingDocs.some(d=>d.name==='合成薪資清冊'));
}
async function ownedPayments(p,h){
 await nav(p,'contracts');await p.click('#newContract220');
 const f=id=>p.locator('#contract-'+id+'220');
 await f('title').fill('合成自有據點');await f('clientId').selectOption('synthetic-a');
 await f('lessorKind').selectOption('owned');await p.check('#enableRent244');
 assert.equal(await f('startDate').inputValue(),'');assert.equal(await f('endDate').inputValue(),'');
 await p.fill('.due244','36000');await f('rentInstallments').fill('2');
 assert.match(await p.innerText('#leaseSplitPreview241'),/18,000 元 × 2/);
 await p.click('.rent-row244 button');assert.doesNotMatch(await p.innerText('#leaseSplitPreview241'),/18,000/);
 await p.click('#addRent244');await p.fill('.rent-row244 input[type=month]','2026-10');await p.fill('.due244','36000');
 assert(await p.locator('#lease-tab-setup').isHidden());await p.click('#ownedReview245');
 assert.match(await p.innerText('#leasePayTitle238'),/自有/);
 assert.match(await p.innerText('#leasePayPlan239'),/18,000 元 × 2/);
 const pay=key=>p.locator('#leasePay'+key+'238');
 await p.click('[data-plan-open242="2026-10"]');await pay('Date').fill('2026-10-02');await pay('Amount').fill('18000');
 assert.match(await pay('NhiDue').innerText(),/0 元/);await pay('Apply').click();
 await pay('New').click();await pay('Date').fill('2026-10-15');await pay('Amount').fill('18000');
 await p.selectOption('#leaseCoverageAdd242','2026-10');await pay('Apply').click();
 await pay('New').click();await pay('Date').fill('2026-10-28');await pay('Amount').fill('36000');
 assert.match(await pay('NhiDue').innerText(),/760 元/);await pay('Apply').click();
 for(const [selector,amount] of [['[data-lease-pay-row238]','3600'],['[data-lease-nhi-row240]','760']]){
  await p.locator(selector).first().locator('[data-pay-doc240]').click();
  await p.fill('#leaseDocumentAmount240',amount);await p.fill('#leaseDocumentRef240','TEST-'+amount);
  await p.click('#leaseDocumentCheck240');
 }
 await fits(p,'#modalRoot .modal');await h.screenshot(p,'vat245-owned');
 await p.click('#lease-tab-basic');assert.match(await p.innerText('.rent-row244 output'),/36,000 元 · 已核對/);
 await p.click('#lease-tab-notice');assert(await p.locator('#leaseExpiryMode242').isHidden());
 assert.match(await p.inputValue('#leasePersonalText243'),/二代健保/);
 await p.click('#saveContract220');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const backup=await h.backup(p),contract=backup.data.contracts[0];
 assert.equal(contract.rental.kind,'owned');assert.equal(contract.rentInstallments,2);assert.equal(contract.endDate,'');assert.equal(contract.startDate,'');
 assert.equal(contract.reminderEnabled,false);assert.equal(contract.leasePayments.length,3);
 const paid=contract.leasePayments.find(r=>r.amount===3600000);
 assert.equal(paid.taxDocument.reference,'TEST-3600');assert.equal(paid.nhiDocument.reference,'TEST-760');
 await p.locator('#restoreFile').setInputFiles({name:'test.taxbackup',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await p.click('#restoreOverwriteBtn');await h.download(p,()=>p.locator('#modalRoot.show').getByRole('button',{name:'繼續',exact:true}).click());
 await p.locator('#modalRoot.show').getByRole('button',{name:'確認已保存並覆蓋'}).click();
 await p.locator('.toast').filter({hasText:'完整還原完成'}).last().waitFor();
 await h.reload(p);await nav(p,'contracts');
 const folder=p.locator('#contractsList220 .client-folder222').first();
 if(await folder.getAttribute('open')===null)await folder.locator('summary').first().click();
 if(!await folder.locator('[data-open-contract220]').first().isVisible())await folder.locator('[data-record-toggle222]').first().click();
 await folder.locator('[data-open-contract220]').first().click();
 await p.click('#lease-tab-review');assert.equal(await p.locator('[data-lease-pay-row238]').count(),3);
 await p.click('#lease-tab-basic');await f('rentInstallments').fill('3');await p.uncheck('#enableRent244');assert(await p.locator('.lease-tabs224').isHidden());
 await p.click('#saveContract220');await p.locator('#modalRoot .modal').waitFor({state:'detached'});
 const after=(await h.backup(p)).data.contracts[0];
 assert.equal(after.ownedRent244.enabled,false);assert.equal(after.rentInstallments,3);assert.deepEqual(after.leasePayments,contract.leasePayments);
}
module.exports={accountingFilters,ownedPayments};
