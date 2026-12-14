'use strict';
const assert=require('node:assert/strict');
const nav=(page,view)=>page.locator('.nav-btn[data-view="'+view+'"]').click();
const field=(page,name)=>page.locator('#contract-'+name+'220');
const waitToast=(page,content)=>page.locator('.toast').filter({hasText:content}).last().waitFor();
const formatDate=(year,month,day)=>new Date(year,month-1,day,12);
async function createContract(page){
 await nav(page,'contracts');
 await page.locator('#newContract220').click();
 await field(page,'title').fill('合成辦公室租用');
 await field(page,'clientId').selectOption('synthetic-a');
 assert.match(await field(page,'clientId').locator('option:checked').innerText(),/合成/);
 assert.doesNotMatch(await page.locator('#contractForm220').innerText(),/合成聯絡人|合成測試地址/);
 await field(page,'categoryId').selectOption('__new');
 await field(page,'categoryName').fill('合成場地租用');
 await field(page,'startDate').fill('2026-04-01');
 await field(page,'endDate').fill('2026-11-30');
 await field(page,'task').fill('核對合成續租資料');
 await field(page,'note').fill('兩行合成內容\n這是完整備註');
 assert.match(await page.locator('#contractPreviewDate220').innerText(),/2026\/10\/30/);
 await field(page,'reminderEnabled').uncheck();
 assert(!await page.locator('#contractReminderFields222').isVisible());
 assert.equal(await page.locator('#contractPreviewDate220').innerText(),'');
 await field(page,'reminderEnabled').check();
 assert.equal(await field(page,'task').inputValue(),'核對合成續租資料');
 await page.locator('#saveContract220').click();
 await page.locator('#contractForm220').waitFor({state:'detached'});
 await waitToast(page,'合約已儲存');
}

async function lifecycle(page,h){
 await page.clock.setFixedTime(formatDate(2026,10,29));
 await createContract(page);
 const row=page.locator('#contractsList220 [data-contract-id220]');
 const id=await row.getAttribute('data-contract-id220');
 assert.match(await row.innerText(),/合成場地租用[\s\S]*有效/);
 await row.locator('[data-record-toggle222]').click();
 assert.deepEqual(await row.locator('.record-timeline224 li div span').allTextContents(),['開始','提醒','到期']);
 assert.match(await page.locator('#contractsList220 .folder-contact222').innerText(),/合成聯絡人/);
 assert.match(await row.innerText(),/核對合成續租資料[\s\S]*這是完整備註/);
 await h.screenshot(page,'vat-contracts-list-desktop');
 await nav(page,'today');
 const strip=page.locator('#contractReminderStrip220');
 assert.equal(await strip.locator('[data-contract-complete220]').count(),0);
 await page.clock.setFixedTime(formatDate(2026,10,30));
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await strip.locator('[data-contract-complete220]').waitFor();
 assert.match(await strip.innerText(),/合成辦公室租用/);
 await page.locator('#todaySystemTab210').click();
 await page.locator('#todayTodos [data-open-contract220]').waitFor();
 await page.locator('#todayWorkTab210').click();
 await strip.getByRole('button',{name:'完成待辦'}).click();
 await waitToast(page,'合約待辦已完成');
 assert.equal(await strip.locator('[data-contract-complete220]').count(),0);
 await nav(page,'contracts');
 await page.locator('#contractStatusFilter220').selectOption('upcoming');
 assert.equal(await row.count(),1);
 assert.match(await row.innerText(),/即將到期[\s\S]*待辦已完成/);
 const details=row.locator('[data-record-toggle222]');
 if(await details.getAttribute('aria-expanded')!=='true')await row.locator('[data-record-toggle222]').click();
 await row.getByRole('button',{name:'重開待辦'}).click();
 await waitToast(page,'合約待辦已重開');
 await nav(page,'calendar');
 await page.locator('#calendarListTab').click();
 const list=page.locator('#calendarList');
 assert.equal(await list.locator('[data-contract-calendar-item220]').count(),2);
 assert.match(await list.innerText(),/合約提醒.*合成辦公室租用/);
 assert.match(await list.innerText(),/合約到期.*合成辦公室租用/);
 await list.locator('[data-contract-calendar-item220]').first().getByRole('button',{name:'查看合約'}).click();
 assert.equal(await field(page,'title').inputValue(),'合成辦公室租用');
 await page.setViewportSize({width:390,height:844});
 assert(await page.locator('.contract-modal220').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
 await h.screenshot(page,'vat-contracts-edit-mobile');
 await page.setViewportSize({width:1440,height:1000});
 await field(page,'closed').check();
 await page.locator('#saveContract220').click();
 await waitToast(page,'合約已儲存');
 await nav(page,'today');
 assert.equal(await strip.locator('[data-contract-complete220]').count(),0);
 const backup=await h.backup(page);
 assert.equal(backup.backupVersion,12);
 assert.equal(backup.data.contracts[0].id,id);
 assert(backup.data.contracts[0].closed);
 assert.equal(backup.data.contractCategories[0].name,'合成場地租用');
 assert.equal(backup.data.calendarNotes.length,1);
 await page.locator('#partialScope').selectOption('contracts');
 const partial=JSON.parse((await h.download(page,()=>page.locator('#partialExportBtn').click())).toString());
 assert.deepEqual(partial.data.clients.map(row=>row.id),['synthetic-a']);
 assert.equal(partial.data.contracts[0].id,id);
 assert.equal(partial.data.contractCategories[0].id,backup.data.contracts[0].categoryId);
 await page.locator('#partialScope').selectOption('period');
 const period=JSON.parse((await h.download(page,()=>page.locator('#partialExportBtn').click())).toString());
 assert.deepEqual(period.data.contracts,[]);
 await nav(page,'clients');
 await page.locator('[data-delete-client="synthetic-a"]').click();
 await page.locator('#modalRoot.show').getByRole('button',{name:'刪除',exact:true}).click();
 await waitToast(page,'此客戶仍有合約');
 assert.equal(await page.locator('[data-delete-client="synthetic-a"]').count(),1);
 await h.reload(page);
 await nav(page,'contracts');
 assert.match(await row.innerText(),/已結案/);
}

async function lists(page,h){
 const base=await h.backup(page),at='2026-10-01T00:00:00.000Z';
 const clients=Array.from({length:12},(_,i)=>({
  id:'folder-demo-'+i,code:'ZZ-'+String(i+1).padStart(2,'0'),name:'合成分組客戶 '+(i+1),address:'',contacts:[],createdAt:at,updatedAt:at
 }));
 const clientId=i=>i<14?'synthetic-a':clients[i-14].id;
 const contracts=Array.from({length:26},(_,i)=>({id:'demo-contract-'+String(i).padStart(2,'0'),version:1,revision:1,
  clientId:clientId(i),categoryId:'lease',title:'合成租約 '+i,startDate:'2026-01-01',endDate:'2027-12-31',
  closed:i===13,reminderEnabled:true,leadMonths:1,task:'續約確認',note:'第 '+i+' 筆完整合約備註',taskCompletedAt:'',createdAt:at,updatedAt:at}));
 const cases=Array.from({length:26},(_,i)=>({id:'demo-case-'+String(i).padStart(2,'0'),version:1,revision:1,clientId:clientId(i),
  title:'合成案件 '+i,status:'inProgress',startDate:'2026-01-01',dueDate:'2027-12-31',dueTime:'',reminderEnabled:i!==25,
  reminderDate:'2027-12-25',reminderTime:'09:00',note:i===25?'':'客戶內完整內容 '+i+'\n第二行文字',createdAt:at,updatedAt:at,
  completedAt:'',reminderCompletedAt:''}));
 await page.evaluate(async ({contracts,cases,clients})=>{
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('VAT_WORKBENCH_DB');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['contracts','cases','clients'],'readwrite');
   for(const [store,rows] of Object.entries({contracts,cases,clients}))for(const row of rows)tx.objectStore(store).put(row);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 },{contracts,cases,clients});
 await h.reload(page);
 for(const [view,selector] of [['contracts','#contractsList220'],['cases','#casesCards219']]){
  await nav(page,view);
  const list=page.locator(selector),folders=list.locator('[data-client-folder222]');
  const pager=page.locator('#view-'+view+' .record-pager220 select');
  assert.equal(await folders.count(),12,'Paginate clients');
  assert.equal(await list.getByRole('listitem').count(),0,'Collapsed folders render no record rows');
  const first=folders.first(),summary=first.locator(':scope > summary');
  assert.equal(await first.getAttribute('data-client-folder222'),'synthetic-a');
  assert.match(await summary.innerText(),view==='contracts'?/14 合約[\s\S]*14 案件/:/14 案件[\s\S]*14 合約/);
  await summary.press('Enter');
  const child=first.locator('.record-item220');
  await child.first().waitFor();
  assert.equal(await child.count(),12);
  assert.equal(await first.locator('.folder-contact222').count(),1);
  await first.getByRole('button',{name:'再顯示 2 筆'}).click();
  assert.equal(await child.count(),14,'All child records stay in the same folder');
  await child.last().locator('[data-record-toggle222]').click();
  assert.match(await child.last().innerText(),view==='contracts'?/第 13 筆完整合約備註/:/客戶內完整內容 13[\s\S]*第二行文字/);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await summary.evaluate(el=>getComputedStyle(el,'::before').transitionDuration),'0s');
  await pager.selectOption('2');
  assert.equal(await folders.count(),1);
  assert.equal(await folders.first().getAttribute('data-client-folder222'),'folder-demo-11');
  await folders.first().locator(':scope > summary').press('Space');
  const lastChild=folders.first().locator('.record-item220');
  await lastChild.waitFor();
  if(view==='cases'){
   await lastChild.locator('[data-record-toggle222]').click();
   assert.equal(await lastChild.locator('.record-note222').count(),0);
   assert(!/提醒/.test(await lastChild.locator('.record-detail-body222').innerText()));
   assert.equal(await folders.first().locator('.folder-contact222').count(),0);
  }
  await pager.selectOption('1');
  await child.last().waitFor();
  assert.equal(await child.last().locator('[data-record-toggle222]').getAttribute('aria-expanded'),'true','Child expansion survives paging');
  for(const width of [390,320]){
   await page.setViewportSize({width,height:844});
   const active=page.locator('#view-'+view);
   await page.waitForFunction(()=>document.getAnimations().every(animation=>
    animation.playState!=='running'||!Number.isFinite(animation.effect?.getComputedTiming().endTime)));
   assert(await active.evaluate(panel=>panel.scrollWidth<=panel.clientWidth+1),view+' overflows at '+width+'px');
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await first.scrollIntoViewIfNeeded();
  await h.screenshot(page,'vat-'+view+'-folders-mobile');
  await page.setViewportSize({width:1440,height:1000});
 }
 await nav(page,'contracts');
 const closed=page.locator('#contractStats220 [data-record-status227="closed"]');
 await closed.press('Enter');
 assert.equal(await page.locator('#contractStatusFilter220').inputValue(),'closed');
 assert.equal(await closed.getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-contract-id220]').count(),1);
 assert.match(await page.locator('#contractsList220 .folder-count222').innerText(),/1 \/ 14 合約/);
 await closed.click();
 assert.equal(await page.locator('#contractStatusFilter220').inputValue(),'all');
 await page.locator('#contractSearch220').fill('第 13 筆完整合約備註');
 assert.equal(await page.locator('[data-contract-id220]').count(),1);
 // v8 merge preserves the new independent records.
 base.backupVersion=8;
 delete base.data.contracts;
 delete base.data.contractCategories;
 await nav(page,'backup');
 await page.locator('#restoreFile').setInputFiles({name:'synthetic-v8.taxbackup',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(base))});
 await page.locator('#restoreMergeBtn').click();
 await page.locator('#modalRoot.show').getByRole('button',{name:'合併',exact:true}).click();
 await waitToast(page,'合併完成');
 assert.equal((await h.backup(page)).data.contracts.length,26);
}

async function renewal(page,h){
 await page.clock.setFixedTime(formatDate(2026,10,31));
 await createContract(page);
 const all=page.locator('#contractsList220 [data-contract-id220]');
 const source=await all.getAttribute('data-contract-id220');
 const oldRow=()=>page.locator('[data-contract-id220="'+source+'"]');
 const strip=page.locator('#contractReminderStrip220');
 await nav(page,'today');await strip.locator('[data-contract-complete220]').waitFor();await nav(page,'contracts');
 const peer=await page.context().newPage();
 try{
  await peer.clock.setFixedTime(formatDate(2026,10,31));
  await peer.goto(page.url());
  await nav(peer,'contracts');
  await peer.locator('[data-contract-renew221]').click();
  await oldRow().getByRole('button',{name:'續約',exact:true}).click();
  assert.equal(await field(page,'startDate').inputValue(),'2026-12-01');
  assert.equal(await field(page,'endDate').inputValue(),'2027-11-30');
  assert(await field(page,'clientId').isDisabled());
  await page.locator('#contractRenewTerm221').selectOption('2');
  assert.equal(await field(page,'endDate').inputValue(),'2028-11-30');
  await page.locator('#contractRenewTerm221').selectOption('');
  await field(page,'endDate').fill('2027-08-31');
  await field(page,'startDate').fill('2026-11-30');
  await page.locator('#saveContract220').click();
  const error=page.locator('[data-contract-field-error220=startDate]');
  await error.waitFor();
  assert.match(await error.innerText(),/晚於上期/);
  await field(page,'startDate').fill('2026-12-01');
  assert(!await error.isVisible());
  await h.screenshot(page,'vat-contract-renewal');
  await page.locator('#saveContract220').click();
  await waitToast(page,'續約已儲存');
  await peer.locator('#saveContract220').click();
  await peer.locator('#contractError220').waitFor();
  assert.match(await peer.locator('#contractError220').innerText(),/已續約/);
  assert.equal(await field(peer,'startDate').inputValue(),'2026-12-01');
 }finally{await peer.close();}
 assert.equal(await all.count(),2);
 const nextRow=all.filter({hasText:'未生效'});
 assert.equal(await nextRow.count(),1);
 const next=await nextRow.getAttribute('data-contract-id220');
 assert.match(await oldRow().innerText(),/已續約/);
 await page.locator('#contractYearFilter221').selectOption('2027');
 assert.equal(await all.count(),1);
 assert.equal(await all.getAttribute('data-contract-id220'),next);
 await page.locator('#contractClearFilter220').click();
 await page.locator('#contractStatusFilter220').selectOption('renewed');
 assert.equal(await all.count(),1);
 await oldRow().locator('[data-record-toggle222]').click();
 await oldRow().getByRole('button',{name:'查看續約'}).click();
 assert.equal(await field(page,'endDate').inputValue(),'2027-08-31');
 await page.locator('#cancelContract220').click();
 await nav(page,'today');
 assert.equal(await strip.locator(`[data-contract-complete220="${source}"]`).count(),0,'Source reminder is suppressed during renewal');
 assert.match(await strip.innerText(),/目前沒有合約提醒/);
 await nav(page,'calendar');await page.locator('#calendarListTab').click();
 assert.equal(await page.locator('[data-contract-calendar-item220="contract-reminder:'+source+'"]').count(),0);
 assert.equal(await page.locator('[data-contract-calendar-item220="contract-reminder:'+next+'"]').count(),1);
 const backup=await h.backup(page);
 assert.equal(backup.data.contracts.find(row=>row.id===next).previousContractId,source);
 assert.equal(backup.data.contracts.find(row=>row.id===source).endDate,'2026-11-30');
 await page.locator('#partialScope').selectOption('contracts');
 const partial=JSON.parse((await h.download(page,()=>page.locator('#partialExportBtn').click())).toString());
 assert.equal(partial.data.contracts.length,2);
 await h.reload(page);
 await nav(page,'contracts');
 assert.match(await oldRow().innerText(),/已續約/);
 await oldRow().getByRole('button',{name:'管理合約',exact:true}).click();
 assert.equal(await page.locator('#modalRoot .modal-title').innerText(),'管理合約');
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#deleteContract220').click();
 await page.locator('#contractError220').waitFor();
 assert.match(await page.locator('#contractError220').innerText(),/下一期/);
 await page.locator('#cancelContract220').click();
 await page.locator('[data-contract-id220="'+next+'"]').getByRole('button',{name:'管理合約',exact:true}).click();
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#deleteContract220').click();
 await waitToast(page,'已刪除合約');
 assert.equal(await all.count(),1);
 assert.match(await oldRow().innerText(),/即將到期/);
 await oldRow().getByRole('button',{name:'管理合約',exact:true}).click();
 await field(page,'closed').check();
 await page.locator('#saveContract220').click();
 await waitToast(page,'合約已儲存');
 await oldRow().getByRole('button',{name:'續約',exact:true}).click();
 assert.equal(await field(page,'startDate').inputValue(),'2026-12-01');
}

async function batchLeases(page,h){
 await nav(page,'contracts');
 await page.locator('#newLeaseBatch228').click();
 const form=page.locator('#leaseBatchForm228'),save=page.locator('#leaseBatchSave228');
 const common=key=>form.locator(`[name="${key}"]`);
 const rows=form.locator('.lease-batch-row228');
 const cell=(row,key)=>rows.nth(row).locator(`[data-batch-field="${key}"]`);
 await common('clientId').selectOption('synthetic-a');
 await common('categoryId').selectOption('other');
 await common('frequency').selectOption('3');
 await common('rentBasis').selectOption('gross');
 await common('regime').selectOption('assessed');
 await common('leadMonths').fill('0');
 await common('lessorName').fill('合成出租公司');
 for(const [key,value] of [['title','合成北區據點'],['startDate','2026-11-01'],['endDate','2027-10-31'],['rent','12,300.50'],['deposit','0']]){
  await cell(0,key).fill(value);
 }
 await cell(0,'rentalAddress').fill('合成北街 1 號');
 await rows.first().locator('[data-batch-copy]').click();
 assert.equal(await cell(1,'rent').inputValue(),'12,300.50');
 assert.equal(await cell(1,'rentalAddress').inputValue(),'合成北街 1 號');
 await cell(1,'title').fill('合成南區據點');
 await cell(1,'rentalAddress').fill('合成南街 1 號');
 await cell(1,'deposit').fill('24,500');
 await page.locator('#leaseBatchAdd228').click();
 assert.equal(await rows.count(),3);
 await rows.last().locator('[data-batch-remove]').click();
 await page.locator('#leaseBatchApply228').click();
 assert.match(await page.locator('#leaseBatchApplied228').innerText(),/2 列/);
 assert.match(await page.locator('.lease-batch-count228').innerText(),/2 筆/);
 await cell(1,'endDate').fill('2130-10-31');
 await save.click();
 const rowError=rows.nth(1).locator('p');
 await rowError.waitFor();
 assert.match(await rowError.innerText(),/第 2 列.*最多 100 年/);
 const peer=await page.context().newPage();
 try{
  await peer.goto(page.url());
  assert.deepEqual((await h.backup(peer)).data.contracts,[],'Invalid row aborts the entire transaction');
 }finally{await peer.close();}
 assert.equal(await cell(0,'title').inputValue(),'合成北區據點');
 await cell(1,'endDate').fill('2027-04-30');
 for(const width of [390,320]){
  await page.setViewportSize({width,height:800});
  assert(await page.locator('.lease-batch-modal228').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
  assert(await save.evaluate(button=>button.getBoundingClientRect().bottom<=innerHeight));
 }
 await h.screenshot(page,'vat228-lease-batch-mobile');
 await page.setViewportSize({width:1440,height:1000});
 await h.screenshot(page,'vat228-lease-batch-desktop');
 await save.click();
 await waitToast(page,'已建立 2 筆租約');
 const folder=page.locator('#contractsList220 .folder-actions-wrap228');
 const batch=folder.locator('[data-lease-batch228]');
 assert.equal(await folder.locator('[data-contract-id220]').count(),2);
 assert.equal(await page.locator('#contractClientFilter220').inputValue(),'synthetic-a');
 await folder.locator('summary').first().click();
 assert(await batch.isVisible(),'Batch action is available even with the customer group collapsed');
 await batch.click();
 assert.equal(await common('clientId').inputValue(),'synthetic-a');
 await page.locator('.lease-batch-modal228').getByRole('button',{name:'取消',exact:true}).click();
 const backup=await h.backup(page);
 assert.equal(backup.data.contracts.length,2);
 for(const row of backup.data.contracts){
  assert.equal(row.clientId,'synthetic-a');
  assert.equal(row.categoryId,'other');
  assert.equal(row.leadMonths,0);
  assert.equal(row.reminderEnabled,true);
  assert.equal(row.lease.frequency,3);
  assert.equal(row.lease.rentBasis,'gross');
  assert.equal(row.lease.regime,'assessed');
  assert.equal(row.rental.kind,'company');
  assert.equal(row.rental.name,'合成出租公司');
  assert.equal(row.rental.address,row.title.endsWith('北區據點')?'合成北街 1 號':'合成南街 1 號');
  assert.equal(row.lease.steps[0].cents,1230050);
  assert.equal(row.lease.deposit,row.title.endsWith('北區據點')?0:2450000);
 }
}

async function rentReminders(page,h){
 await page.clock.setFixedTime(formatDate(2026,10,30));
 await nav(page,'contracts');
 await page.locator('#newContract220').click();
 await field(page,'title').fill('合成分段調租');
 await field(page,'clientId').selectOption('synthetic-a');
 await field(page,'startDate').fill('2026-10-01');
 await field(page,'endDate').fill('2027-02-28');
 await field(page,'monthlyRent').fill('10,000');
 await field(page,'reminderEnabled').uncheck();
 await page.locator('#saveContract220').click();
 await page.locator('#contractForm220').waitFor({state:'detached'});
 const row=page.locator('#contractsList220 [data-contract-id220]'),steps=page.locator('.lease-step224');
 const saveSteps=async()=>{
  await page.locator('#saveContract220').click();
  await page.locator('#saveContract220:not([disabled])').waitFor();
  assert(await page.locator('#leaseError224').isHidden());
  await page.locator('#cancelContract220').click();
  await page.locator('#contractForm220').waitFor({state:'detached'});
 };
 const editSteps=async()=>{
  await nav(page,'contracts');
  await row.locator('[data-open-contract220]').click();
  await page.locator('#lease-tab-setup').click();
 };
 const add=async(date,amount)=>{
  await page.locator('#leaseAddStep224').click();
  const step=steps.last();
  await step.locator('.lease-step-date').fill(date);
  await step.locator('.lease-step-rent').fill(amount);
  return step;
 };
 await editSteps();
 const rise=await add('2026-11-30','12,000');
 assert.equal(await rise.locator('[data-rent-reminder-days233]').inputValue(),'30');
 const fall=await add('2026-12-20','11,500');
 await fall.locator('[data-rent-reminder-toggle233]').uncheck();
 assert(await fall.locator('[data-rent-reminder-days233]').isHidden());
 await saveSteps();
 await row.locator('[data-record-toggle222]').click();
 const details=row.locator('.lease-changes233');
 assert.deepEqual(await details.locator('time').evaluateAll(nodes=>nodes.map(node=>node.dateTime)),['2026-11-30','2026-12-20']);
 assert.match(await details.innerText(),/10,000 元 → 12,000 元[\s\S]*租金調漲 \+2,000 元/);
 assert.match(await details.innerText(),/租金調降 −500 元[\s\S]*提醒關閉/);
 await page.setViewportSize({width:390,height:844});
 assert(await details.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
 await details.scrollIntoViewIfNeeded();
 await h.screenshot(page,'vat233-rent-change-details-mobile');
 await page.setViewportSize({width:1440,height:1000});

 const strip=page.locator('#contractReminderStrip220'),confirm=strip.locator('[data-confirm-rent-change233]');
 await nav(page,'today');assert.equal(await confirm.count(),0);
 await page.clock.setFixedTime(formatDate(2026,10,31));
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await confirm.waitFor();
 assert.match(await strip.innerText(),/合成分段調租 · 租金調漲/);
 await page.locator('#todaySystemTab210').click();
 const system=page.locator('#todayTodos');
 assert.match(await system.innerText(),/10,000 元 → 12,000 元/);
 await system.locator('[data-open-rent-change233]').click();
 assert.equal(await page.locator('#lease-tab-setup').getAttribute('aria-selected'),'true');
 await page.locator('#cancelContract220').click();
 await system.locator('[data-confirm-rent-change233]').click();
 await waitToast(page,'調租提醒已確認');
 assert.equal(await confirm.count(),0);
 const data=await h.backup(page);
 assert(data.data.contracts[0].lease.steps[1].reminderDoneAt);
 assert.equal(data.data.contracts[0].lease.steps[2].remindDays,null);
 assert.equal(data.data.contracts[0].taskCompletedAt,'');
 await h.reload(page);
 await page.clock.setFixedTime(formatDate(2026,10,31));
 await nav(page,'today');assert.equal(await confirm.count(),0);

 await nav(page,'calendar');
 await page.locator('#calendarListTab').click();
 await page.locator('#calendarSource230').selectOption('contract');
 const list=page.locator('#calendarList'),alerts=list.locator('[data-contract-calendar-item220^="rent-reminder:"]');
 assert.equal(await alerts.count(),1);
 assert.match(await alerts.first().innerText(),/調租提醒已確認/);
 assert.equal(await list.locator('[data-contract-calendar-item220^="rent-effective:"]').count(),2);
 await editSteps();
 await steps.nth(1).locator('.lease-step-date').fill('2026-11-29');
 await steps.nth(1).locator('.lease-step-rent').fill('12,500');
 await saveSteps();
 await nav(page,'today');
 await confirm.waitFor();
 assert.equal(await confirm.getAttribute('data-rent-effective233'),'2026-11-29');
 await editSteps();
 await steps.nth(1).locator('[data-lease-remove-step]').click();
 await saveSteps();
 await nav(page,'today');assert.equal(await confirm.count(),0);
 await nav(page,'calendar');await page.locator('#calendarListTab').click();
 assert.equal(await alerts.count(),0);
 assert.equal(await list.locator('[data-contract-calendar-item220^="rent-effective:"]').count(),1);
}

async function renewalCostsAndReferences(page,h){
 await page.clock.setFixedTime(formatDate(2026,10,31));
 await nav(page,'contracts');
 await page.locator('#newContract220').click();
 await field(page,'title').fill('合成續租據點');
 await field(page,'clientId').selectOption('synthetic-a');
 await field(page,'startDate').fill('2026-04-01');
 await field(page,'endDate').fill('2026-11-30');
 await field(page,'monthlyRent').fill('10000');
 await field(page,'rentBasis').selectOption('gross');
 await field(page,'deposit').fill('30000');
 const form=page.locator('#contractForm220'),save=page.locator('#saveContract220'),steps=page.locator('.lease-step224');
 const close=()=>page.locator('#cancelContract220').click();
 const row=id=>page.locator('[data-contract-id220="'+id+'"]');
 const addStep=async(date,rent)=>{
  await page.locator('#leaseAddStep224').click();
  await steps.last().locator('.lease-step-date').fill(date);
  await steps.last().locator('.lease-step-rent').fill(rent);
 };
 await save.click();
 await waitToast(page,'合約已儲存');
 const source=await page.locator('[data-contract-id220]').getAttribute('data-contract-id220');
 await row(source).locator('[data-open-contract220]').click();
 await page.locator('#leaseFrequency224').selectOption('1');
 await page.locator('#lease-tab-setup').click();
 await page.locator('#leaseRentVatRate234').fill('3');
 await addStep('2026-08-01','12500.25');
 await save.click();
 await waitToast(page,'租約費用已儲存');
 await close();
 const original=(await h.backup(page)).data.contracts[0];
 // Existing filters and a long client folder must not obscure the new term.
 const fillers=Array.from({length:12},(_,i)=>({...original,id:'older-lease-'+i,title:'合成較早租約 '+i,lease:undefined,endDate:'2026-10-30'}));
 const writeRaw=rows=>page.evaluate(async data=>{
  const connection=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('VAT_WORKBENCH_DB');
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  });
  try{
   await new Promise((resolve,reject)=>{
    const transaction=connection.transaction('contracts','readwrite');
    for(const row of data)transaction.objectStore('contracts').put(row);
    transaction.oncomplete=resolve;
    transaction.onabort=()=>reject(transaction.error);
   });
  }finally{connection.close();}
 },rows);
 await writeRaw(fillers);
 await h.reload(page);
 await nav(page,'contracts');
 await page.locator('#contractSearch220').fill(original.title);
 await row(source).getByRole('button',{name:'續約',exact:true}).click();
 assert.equal(await field(page,'monthlyRent').inputValue(),'12500.25');
 assert.equal(await field(page,'deposit').inputValue(),'30000');
 assert.equal(await field(page,'rentBasis').inputValue(),'gross');
 await save.click();
 await waitToast(page,'續約已儲存');
 const renewal=page.locator('[data-contract-id220]').filter({hasText:'未生效'});
 const next=await renewal.getAttribute('data-contract-id220');
 await row(next).getByRole('button',{name:'管理合約',exact:true}).click();
 assert.equal(await page.locator('#leaseFrequency224').inputValue(),'1');
 assert.match(await form.innerText(),/上期合約.*合成續租據點/);
 await page.locator('#lease-tab-setup').click();
 assert.equal(await page.locator('#leaseRentVatRate234').inputValue(),'3');
 assert.equal(await steps.count(),1);
 assert.equal(await steps.first().locator('.lease-step-date').inputValue(),'2026-12-01');
 assert.equal(await steps.first().locator('.lease-step-rent').inputValue(),'12500.25');
 await addStep('2027-02-01','13200');
 await save.click();
 await waitToast(page,'租約費用已儲存');
 await close();
 let data=(await h.backup(page)).data;
 const current=data.contracts.find(contract=>contract.id===next);
 assert.equal(current.previousContractId,source);
 assert.equal(current.lease.deposit,3000000);
 assert.deepEqual(current.lease.steps.map(({from,cents})=>[from,cents]),[['2026-12-01',1250025],['2027-02-01',1320000]]);
 assert.deepEqual(current.lease.checks,[]);
 assert.deepEqual(data.contracts.find(contract=>contract.id===source),original);

 await page.clock.setFixedTime(formatDate(2027,2,1));
 await nav(page,'calendar');
 await page.locator('#calendarTodayBtn').click();
 await page.locator('[data-calendar-date="2027-02-01"]').click();
 await page.locator('#calendarDrawer [data-open-rent-change233="'+next+'"]').click();
 assert.equal(await page.locator('#lease-tab-setup').getAttribute('aria-selected'),'true');
 await close();
 await page.locator('#calendarDrawerClose').click();

 // Reproduce both legacy forms of incomplete linkage without weakening import validation.
 await writeRaw([{...current,lease:undefined},
  {...current,id:'broken-prior',title:'合成缺上期',previousContractId:'absent-prior'},
  {...original,id:'broken-client-a',title:'合成待連回客戶上期',clientId:'absent-client'},
  {...current,id:'broken-client-b',title:'合成待連回客戶本期',clientId:'absent-client',previousContractId:'broken-client-a'}]);
 await h.reload(page);
 await nav(page,'contracts');
 const manage=async(id,title,clientId='synthetic-a')=>{
  await page.locator('#contractSearch220').fill(title);
  const folder=page.locator('#contractsList220 [data-client-folder222="'+clientId+'"]');
  if(await folder.getAttribute('open')===null)await folder.locator(':scope > summary').click();
  await row(id).getByRole('button',{name:'管理合約',exact:true}).click();
 };
 await manage(next,current.title);
 await page.locator('#lease-tab-setup').click();
 assert.equal(await steps.first().locator('.lease-step-rent').inputValue(),'12500.25');
 await addStep('2027-03-01','13500');
 await save.click();
 await waitToast(page,'租約費用已儲存');
 await close();
 await manage('broken-prior','合成缺上期');
 await page.locator('#contractDetachPrevious237').check();
 await save.click();
 await form.waitFor({state:'detached'});
 await manage('broken-client-b','合成待連回客戶本期','absent-client');
 await field(page,'clientId').selectOption('synthetic-b');
 await save.click();
 await form.waitFor({state:'detached'});
 data=(await h.backup(page)).data;
 assert.equal(data.contracts.find(contract=>contract.id===next).lease.steps[1].cents,1350000);
 assert.equal(data.contracts.find(contract=>contract.id==='broken-prior').previousContractId,undefined);
 assert.deepEqual(data.contracts.find(contract=>contract.id==='broken-prior').lease,current.lease);
 assert.equal(data.contracts.find(contract=>contract.id==='broken-client-a').clientId,'synthetic-b');
 const relinked=data.contracts.find(contract=>contract.id==='broken-client-b');
 assert.equal(relinked.clientId,'synthetic-b');
 assert.equal(relinked.previousContractId,'broken-client-a');
}

async function landlordPayments(page,h){
 await page.clock.setFixedTime(formatDate(2026,11,1));
 await nav(page,'contracts');
 const save=page.locator('#saveContract220'),cancel=page.locator('#cancelContract220');
 const manage=title=>page.locator('[data-contract-id220]').filter({hasText:title}).getByRole('button',{name:'管理合約',exact:true}).click();
 const tab=key=>page.locator('#lease-tab-'+key);
 const pay=key=>page.locator('#leasePay'+key+'238');
 const rows=page.locator('[data-lease-pay-row238]'),nhiRows=page.locator('[data-lease-nhi-row240]');
 await page.locator('#newContract220').click();
 assert.equal(await field(page,'lessorKind').inputValue(),'company');
 await field(page,'title').fill('合成個人租約');
 await field(page,'clientId').selectOption('synthetic-a');
 await field(page,'lessorKind').selectOption('individual');
 await field(page,'lessorName').fill('合成房東');
 await field(page,'rentalAddress').fill('合成巷 20 號 3 樓');
 await field(page,'lessorContact').fill('合成聯絡方式');
 await field(page,'startDate').fill('2026-11-01');
 await field(page,'endDate').fill('2027-04-30');
 await field(page,'monthlyRent').fill('20000');
 await field(page,'deposit').fill('40000');
 assert(await field(page,'rentBasis').isHidden());
 assert(await page.locator('#contractDepositPreview232').isHidden());
 await save.click();
 await waitToast(page,'合約已儲存');
 await page.locator('#contractSearch220').fill('合成巷 20 號');
 await manage('合成個人租約');
 assert.equal(await field(page,'lessorName').inputValue(),'合成房東');
 assert.equal(await field(page,'lessorContact').inputValue(),'合成聯絡方式');
 await tab('deposit').click();
 assert.equal(await page.locator('#leaseDeposit224').inputValue(),'40000');
 assert(await page.locator('.lease-interest-preview232').isHidden());
 await tab('review').click();
 assert.equal(await tab('review').innerText(),'逐期扣繳核對');
 await pay('Year').selectOption('');await page.locator('#leasePayPeriod239').selectOption('');
 assert.equal(await page.locator('#leasePayPlan239 .lease-plan-row239').count(),6);
 await pay('Year').selectOption('2026');
 await page.locator('#leasePayPeriod239').selectOption('p6');
 assert.equal(await page.locator('#leasePayPlan239 .lease-plan-row239').count(),2);
 await pay('Year').selectOption('');
 await page.locator('#leasePayPeriod239').selectOption('');
 assert(await page.locator('#leaseReviewLayout228').isHidden());
 await pay('New').click();
 await pay('Import').selectOption('2026-11-01/2026-11-30');
 assert.equal(await pay('Date').inputValue(),'');
 assert.equal(await pay('Amount').inputValue(),'20000');
 assert.match(await page.locator('#leaseCoverageList242').innerText(),/11/);
 assert.match(await pay('TaxDue').innerText(),/0 元/);
 assert.match(await pay('NhiDue').innerText(),/422 元/);
 await pay('Apply').click();
 assert.match(await pay('Error').innerText(),/實際給付日|日期/);
 await pay('Date').fill('2026-11-03');
 await pay('TaxActual').fill('0');
 await pay('NhiActual').fill('420');
 await pay('Apply').click();
 assert.match(await nhiRows.first().innerText(),/422 元[\s\S]+420 元[\s\S]+差 -2 元/);
 await pay('New').click();
 await pay('Date').fill('2027-01-02');
 await pay('Amount').fill('36000');
 await pay('Note').fill('一次支付兩月');
 assert.match(await pay('TaxDue').innerText(),/3,600 元/);
 assert.match(await pay('NhiDue').innerText(),/760 元/);
 await pay('NhiRule').selectOption('exempt');
 assert.match(await pay('NhiDue').innerText(),/0 元/);
 await pay('NhiRule').selectOption('standard');
 await page.setViewportSize({width:320,height:844});
 assert(await pay('Editor').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
 await pay('Amount').scrollIntoViewIfNeeded();
 await h.screenshot(page,'vat238-individual-payment-mobile');
 await page.setViewportSize({width:1440,height:1000});
 await pay('Apply').click();
 await h.screenshot(page,'vat238-individual-review-desktop');
 await save.click();
 await waitToast(page,'租約費用已儲存');
 await cancel.click();
 let contracts=(await h.backup(page)).data.contracts;
 const current=contracts[0];
 assert.equal(current.rental.kind,'individual');
 assert.equal(current.rental.address,'合成巷 20 號 3 樓');
 assert.equal(current.lease.deposit,4_000_000);
 assert.deepEqual(current.leasePayments.map(row=>[row.amount,row.taxActual,row.nhiActual]),[[2_000_000,0,42_000],[3_600_000,null,null]]);
 await h.reload(page);
 await nav(page,'contracts');await manage('合成個人租約');
 await tab('review').click();
 await pay('Year').selectOption('2027');
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/一次支付兩月/);
 await page.locator('#leasePayPeriod239').selectOption('m1');
 assert.equal(await rows.count(),1);
 await page.locator('#leasePaySelect239').check();
 page.once('dialog',dialog=>dialog.accept());await page.locator('#leasePayBatch239').click();
 assert.match(await rows.first().innerText(),/實扣 3,600 元/);
 assert.doesNotMatch(await nhiRows.first().innerText(),/實扣 760 元/);
 await page.locator('#leaseNhiSelect240').check();
 page.once('dialog',dialog=>dialog.accept());await page.locator('#leaseNhiBatch240').click();
 assert.match(await nhiRows.first().innerText(),/實扣 760 元/);
 await rows.first().locator('[data-pay-doc240]').click();
 await page.locator('#leaseDocumentAmount240').fill('3600');
 await page.locator('#leaseDocumentRef240').fill('SYNTHETIC-TAX');
 await page.locator('#leaseDocumentCheck240').click();
 assert.match(await rows.first().innerText(),/單據相符/);
 assert.doesNotMatch(await nhiRows.first().innerText(),/單據相符/);
 await nhiRows.first().locator('[data-pay-doc240]').click();
 await page.locator('#leaseDocumentAmount240').fill('759');
 await page.locator('#leaseDocumentRef240').fill('SYNTHETIC-NHI');
 await page.locator('#leaseDocumentApply240').click();
 await page.locator('#leaseNhiSelect240').check();
 page.once('dialog',dialog=>dialog.accept());await page.locator('[data-review-part240="nhi"] [data-review-action240="check"]').click();
 assert.match(await nhiRows.first().innerText(),/單據差 -1 元/);
 await tab('notice').click();
 assert(await page.locator('#leasePersonalNotice243').isVisible());
 const message=await page.locator('#leasePersonalText243').inputValue();
 assert.match(message,/租賃所得扣繳/);assert.match(message,/二代健保補充保費/);assert.match(message,/單據差 [−-]1 元/);
 await page.locator('#leasePersonalRecord243').click();await waitToast(page,'已存入通知紀錄');
 assert.match(await page.locator('#leaseHistory228').innerText(),/個人租約扣繳核對/);
 await tab('review').click();
 await h.screenshot(page,'vat240-independent-review-desktop');
 await page.setViewportSize({width:320,height:844});
 assert(await page.locator('#leaseIndividualReview238').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
 await h.screenshot(page,'vat240-independent-review-mobile');
 await page.setViewportSize({width:1440,height:1000});
 await save.click();await waitToast(page,'租約費用已儲存');await cancel.click();
 const verified=(await h.backup(page)).data.contracts.find(row=>row.id===current.id).leasePayments;
 assert.deepEqual(verified.map(row=>[row.amount,row.taxActual,row.nhiActual]),[[2_000_000,0,42_000],[3_600_000,360_000,76_000]]);
 assert.equal(verified[1].taxDocument.reference,'SYNTHETIC-TAX');assert.equal(verified[1].nhiDocument.reference,'SYNTHETIC-NHI');assert.equal(verified[1].nhiDocument.amount,75_900);assert.deepEqual(verified[0].coverageMonths,['2026-11']);
 await nav(page,'contracts');await manage('合成個人租約');await tab('review').click();await pay('Year').selectOption('2027');await page.locator('#leasePayPeriod239').selectOption('');
 await tab('basic').click();
 await field(page,'lessorKind').selectOption('company');
 await tab('review').click();
 assert(await page.locator('#leaseReviewLayout228').isVisible());
 assert(await page.locator('#leaseIndividualReview238').isHidden());
 await tab('basic').click();
 await field(page,'lessorKind').selectOption('individual');
 await tab('review').click();
 assert.equal(await rows.count(),1);
 await cancel.click();

 await manage('合成個人租約');await tab('review').click();await pay('Year').selectOption('2027');await page.locator('#leasePayPeriod239').selectOption('p2');
 const plan=page.locator('#leasePlanDetails242');if(await plan.getAttribute('open')===null)await plan.locator('summary').click();
 await page.locator('[data-plan-select242="2027-03"]').check();await page.locator('[data-plan-select242="2027-04"]').check();await page.locator('#leasePlanBatch242').click();
 await page.locator('#leasePlanApply242').click();assert(await page.locator('#leasePlanError242').isVisible());
 await page.locator('[data-plan-entry242="2027-03"] [data-plan-date242]').fill('2027-03-03');await page.locator('[data-plan-entry242="2027-04"] [data-plan-date242]').fill('2027-04-03');
 page.once('dialog',dialog=>dialog.accept());await page.locator('#leasePlanApply242').click();assert(await page.locator('#leasePlanEditor242').isHidden());
 await save.click();await waitToast(page,'租約費用已儲存');await cancel.click();
 const newPayments=(await h.backup(page)).data.contracts.find(row=>row.id===current.id).leasePayments;
 assert.equal(newPayments.length,4);assert.deepEqual(newPayments.slice(2).map(row=>[row.coverageMonths,row.taxActual,row.nhiActual]),[[['2027-03'],null,null],[['2027-04'],null,null]]);

 await nav(page,"contracts");
 const detail=page.locator("[data-contract-id220] [data-record-toggle222]");
 if(await detail.getAttribute("aria-expanded")!=="true")await detail.click();
 await page.locator('[data-contract-renew221]').click();
 assert.equal(await field(page,'lessorKind').inputValue(),'individual');
 assert.equal(await field(page,'rentalAddress').inputValue(),'合成巷 20 號 3 樓');
 await save.click();
 await waitToast(page,'續約已儲存');
 contracts=(await h.backup(page)).data.contracts;
 const next=contracts.find(row=>row.previousContractId===current.id);
 assert.deepEqual(next.rental,current.rental);
 assert.equal(next.leasePayments,undefined);
}

module.exports={lifecycle,lists,renewal,batchLeases,rentReminders,renewalCostsAndReferences,landlordPayments};

module.exports.paymentOverview=async function paymentOverview(page,h){
 const at='2026-01-01T00:00:00.000Z';
 const lease={...require('../vat/lease-core.js').createLeaseEngine224().defaultLease(),steps:[{from:'2026-01-01',cents:3_600_000}]};
 const base={id:'rent-a',version:1,revision:1,clientId:'synthetic-a',categoryId:'lease',title:'北區辦公室',startDate:'2026-01-01',endDate:'2026-12-31',
  closed:false,reminderEnabled:false,leadMonths:1,task:'',note:'',taskCompletedAt:'',createdAt:at,updatedAt:at,lease};
 const document=(status,amount)=>({status,amount,date:'',reference:''});
 const leasePayments=['01','02','04'].map((month,i)=>({id:'rent-pay-'+i,date:'2026-'+month+'-05',amount:3_600_000,residency:'resident',nhiRule:'standard',
  taxActual:360_000,nhiActual:76_000,note:'',coverageMonths:['2026-'+month],taxDocument:document('checked',360_000),
  nhiDocument:i===2?document('missing',null):document('checked',76_000)}));
 const company={...base,id:'rent-b',title:'南區倉庫',rental:{kind:'company',name:'',address:'',contact:''},rentPaidThrough:'2026-09'};
 const individual={...base,rental:{...company.rental,kind:'individual'},leasePayments};
 await page.evaluate(async rows=>{
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('VAT_WORKBENCH_DB');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('contracts','readwrite');
   for(const row of rows)tx.objectStore('contracts').put(row);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 },[individual,company,{...individual,id:'rent-c',clientId:'synthetic-b',leasePayments:leasePayments.slice(0,2)}]);
 await h.reload(page);await nav(page,'contracts');
 const folders=page.locator('#contractsList220 .client-folder222'),summary=folders.first().locator('summary').first();
 const lines=summary.locator('.lease-line240');
 assert.equal(await lines.count(),2);
 assert.match(await lines.first().innerText(),/個人房東[\s\S]*租金已付至 2026\/02[\s\S]*03 待確認/);
 assert.match(await lines.first().innerText(),/扣繳單\s*3\/3[\s\S]*健保單\s*2\/3[\s\S]*缺 1/);
 assert.match(await lines.last().innerText(),/公司[\s\S]*租金已付至 2026\/09/);
 assert.equal(await lines.last().locator('.lease-docs240').count(),0);
 for(const width of [1440,1280,1024,768,390,320]){
  await page.setViewportSize({width,height:900});
  await h.screenshot(page,'vat-rent-overview-'+width);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Document overflow '+width);
  assert(await summary.evaluate(node=>{
   const button=node.closest('.folder-actions-wrap228').querySelector('button').getBoundingClientRect();
   return [...node.querySelectorAll('.lease-line240,.folder-title222,.folder-counts222,.lease-docs240')].every(el=>{
    const rect=el.getBoundingClientRect();
    return el.scrollWidth<=el.clientWidth+1&&(rect.right<=button.left||rect.top>=button.bottom||rect.bottom<=button.top);
   });
  }),'Payment overview overlaps batch control at '+width);
 }
 await page.setViewportSize({width:1440,height:900});
 await page.locator('#contractSearch220').fill('個人房東');
 assert.equal(await lines.count(),1);
 await page.locator('#contractClearFilter220').click();
 await summary.click();
 const edit=page.locator('[data-contract-id220="rent-b"] [data-open-contract220]').first();
 await edit.click();
 const paid=field(page,'rentPaidThrough');
 assert.equal(await paid.inputValue(),'2026-09');
 await paid.fill('2027-01');await page.locator('#saveContract220').click();
 await page.locator('[data-contract-field-error220="rentPaidThrough"]').waitFor();
 await paid.fill('2026-10');await page.locator('#saveContract220').click();
 await page.locator('#contractForm220').waitFor({state:'detached'});
 assert.equal((await h.backup(page)).data.contracts.find(c=>c.id==='rent-b').rentPaidThrough,'2026-10');
 await h.reload(page);await nav(page,'contracts');
 assert.match(await lines.last().innerText(),/租金已付至 2026\/10/);
 await summary.click();
 await page.locator('[data-contract-renew221="rent-b"]').click();
 assert.equal(await paid.inputValue(),'','Renewals start with no rent confirmation');
 await page.locator('#cancelContract220').click();
};

module.exports.leaseTerms=async function leaseTerms(page,h){
 await nav(page,'contracts');
 const f=name=>field(page,name),save=page.locator('#saveContract220');
 const open=title=>page.locator('[data-contract-id220]').filter({hasText:title}).locator('[data-open-contract220]').first().click();
 const create=async(title,kind)=>{
  await page.locator('#newContract220').click();
  await f('title').fill(title);await f('clientId').selectOption('synthetic-a');
  await f('startDate').fill('2026-11-01');await f('endDate').fill('2027-04-30');
  await f('lessorKind').selectOption(kind);await f('monthlyRent').fill('36000');
 };
 const saved=async()=>{await save.click();await page.locator('#contractForm220').waitFor({state:'detached'});};
 const layout=async(id,name)=>{
  for(const width of [1280,768,390,320]){
   await page.setViewportSize({width,height:920});
   const card=page.locator(id);
   await card.evaluate(node=>node.scrollIntoView({block:'center'}));
   assert(await card.evaluate(node=>[node,...node.querySelectorAll('.lease-invoice241,.lease-interval241,.lease-amounts241,.lease-estimate241')].every(n=>n.scrollWidth<=n.clientWidth+1)),'Lease terms overflow '+width);
   if(width===1280||width===390)await h.screenshot(page,'vat241-'+name+'-'+width);
  }
  await page.setViewportSize({width:1280,height:920});
 };
 await create('商辦租約','company');
 assert(await f('rentInstallments').isHidden());
 await f('invoiceMode').selectOption('grouped');
 const invoice=page.locator('.lease-invoice241').first();
 await invoice.locator('[data-invoice-to]').fill('2027-01');
 await invoice.locator('[data-invoice-actual]').fill('108000');
 await invoice.locator('[data-invoice-number]').fill('DEMO-001');
 assert.match(await invoice.innerText(),/3 個月.*108,000 元.*相符/);
 await invoice.locator('[data-invoice-all]').click();
 assert.match(await invoice.innerText(),/6 個月.*216,000 元.*差額/);
 await invoice.locator('[data-invoice-to]').fill('2027-01');
 await page.locator('#leaseInvoiceAdd241').click();
 const second=page.locator('.lease-invoice241').last();
 await second.locator('[data-invoice-all]').click();
 await save.click();await page.locator('[data-contract-field-error220=invoiceMode]').waitFor();
 await second.locator('[data-invoice-remove]').click();
 await saved();await open('商辦租約');
 await layout('#leaseCompanyTerms241','company');
 await page.locator('#lease-tab-review').click();
 await page.locator('#leaseYear224').selectOption('2026');
 assert.match(await page.locator('.lease-group-summary241').innerText(),/DEMO-001[\s\S]*108,000 元[\s\S]*金額相符/);
 assert.equal(await page.locator('[data-rent-group241]').count(),2);
 assert.equal(await page.locator('[data-rent-actual234]').count(),0);
 await page.locator('#leaseYear224').selectOption('2027');
 assert.equal(await page.locator('[data-rent-group241]').count(),1);
 assert.equal(await page.locator('[data-rent-actual234]').count(),1);
 await page.locator('#cancelContract220').click();
 await create('工作室租約','individual');
 assert(await f('invoiceMode').isHidden());
 await f('rentInstallments').fill('0');await save.click();
 await page.locator('[data-contract-field-error220=rentInstallments]').waitFor();
 await f('rentInstallments').fill('2');
 assert.match(await page.locator('#leaseSplitPreview241').innerText(),/18,000 元 × 2[\s\S]*0 元[\s\S]*未達一般門檻/);
 await f('monthlyRent').fill('40000');
 assert.match(await page.locator('#leaseSplitPreview241').innerText(),/844 元/);
 await f('monthlyRent').fill('36000');await saved();
 const backup=await h.backup(page);
 const [a,b]=['商辦租約','工作室租約'].map(t=>backup.data.contracts.find(c=>c.title===t));
 assert.equal(a.lease.rentInvoices.length,1);
 assert.equal(a.lease.rentInvoices[0].actual,10800000);
 assert(!a.lease.rentMonths&&!a.rentPaidThrough);
 assert.equal(b.rentInstallments,2);assert(!b.leasePayments&&!b.rentPaidThrough);
 await h.reload(page);await nav(page,'contracts');
 await open('工作室租約');assert.equal(await f('rentInstallments').inputValue(),'2');
 await layout('#leaseIndividualTerms241','individual');
 await page.locator('#lease-tab-review').click();
 const plan=page.locator('#leasePlanDetails242');
 if(await plan.getAttribute('open')===null)await plan.locator('summary').click();
 assert.match(await page.locator('#leasePayPlan239').innerText(),/18,000 元 × 2[\s\S]*未達一般門檻/);
 assert(await page.locator('#leasePlanBatch242').isHidden());
 await page.locator('[data-plan-open242]').first().click();
 assert.equal(await page.locator('#leasePayAmount238').inputValue(),'');
 await page.locator('#leasePayAmount238').fill('36000');
 assert.match(await page.locator('#leasePayNhiDue238').innerText(),/760 元/);
};

module.exports.expiryNotices=async function expiryNotices(page,h){
 const at='2026-01-01T00:00:00.000Z';
 const base={id:'notice-a',version:1,revision:1,clientId:'synthetic-a',categoryId:'lease',title:'中區辦公室',startDate:'2026-01-01',endDate:'2026-11-15',
  closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',taskCompletedAt:'',createdAt:at,updatedAt:at,
  rental:{kind:'company',address:'合成一街 10 號',name:'',contact:''}};
 const other={...base,id:'notice-b',title:'北區倉庫',startDate:'',endDate:'2026-11-20',rental:{...base.rental,kind:'individual',address:'合成二街 22 號'}};
 await page.evaluate(async rows=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('contracts','readwrite');
   for(const row of rows)tx.objectStore('contracts').put(row);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 },[base,other,{...base,id:'notice-c',clientId:'synthetic-b',title:'其他客戶據點'},
  {...base,id:'notice-d',title:'已結案',closed:true},{...base,id:'notice-e',title:'較遠到期',endDate:'2026-12-20'}]);
 await h.reload(page);await nav(page,'contracts');
 const f=name=>field(page,name);
 await page.locator('#newContract220').click();
 await f('title').fill('自有店面');await f('clientId').selectOption('synthetic-a');await f('lessorKind').selectOption('owned');
 assert(await f('reminderEnabled').isHidden());assert(await f('monthlyRent').isHidden());
 assert.equal(await f('endDate').getAttribute('required'),null);
 await f('rentalAddress').fill('合成三街 8 號');
 await h.screenshot(page,'vat-owned');
 await page.locator('#saveContract220').click();await waitToast(page,'合約已儲存');
 await page.locator('#contractStats220').getByText('自有').first().waitFor();
 await page.locator('#newLeaseBatch228').click();
 const form=page.locator('#leaseBatchForm228');
 await form.locator('[name=clientId]').selectOption('synthetic-a');
 await form.locator('[name=lessorKind]').selectOption('owned');
 await form.locator('[data-batch-field=title]').fill('自有分店');
 assert(await form.locator('[data-batch-field=rent]').isHidden());
 await page.locator('#leaseBatchSave228').click();
 await waitToast(page,'已建立 1 筆租約');
 await nav(page,'templates');await page.locator('[data-template-tab=expiry]').click();
 const root=page.locator('#expiryComposer242'),message=root.locator('textarea');
 assert.match(await message.inputValue(),/合成聯絡人[\s\S]*合成測試地址[\s\S]*中區辦公室[\s\S]*合成一街[\s\S]*2026\/01\/01 至 2026\/11\/15[\s\S]*北區倉庫[\s\S]*2026\/11\/20/);
 assert.doesNotMatch(await message.inputValue(),/其他客戶|自有店面|已結案|較遠/);
 await page.locator('#expiryClient242').selectOption('synthetic-b');
 assert.doesNotMatch(await message.inputValue(),/中區|北區/);
 await page.locator('#expiryClient242').selectOption('synthetic-a');
 await page.locator('#expiryRange242').selectOption('60');
 assert.match(await message.inputValue(),/較遠到期/);
 await page.locator('#expiryRange242').selectOption('0');
 for(const width of [1440,1024,390,320]){
  await page.setViewportSize({width,height:960});await h.screenshot(page,'vat-expiry-'+width);
  assert(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),'Expiry overflow '+width);
 }
 await page.setViewportSize({width:1440,height:960});
 await root.locator('[data-item]').last().uncheck();assert.doesNotMatch(await message.inputValue(),/北區倉庫/);
 assert(await root.locator('[data-all]').evaluate(n=>n.indeterminate));
 await root.locator('[data-all]').check();
 await message.fill(await message.inputValue()+'\n合成編輯');
 await root.locator('[data-record]').click();await waitToast(page,'已存入 2 份合約');
 assert.match(await message.inputValue(),/合成編輯/);
 await nav(page,'contracts');
 const folder=page.locator('#contractsList220 .client-folder222').filter({hasText:'合成測試客戶甲'}).first();
 if(await folder.getAttribute('open')===null)await folder.locator('summary').first().click();
 await folder.locator('[data-open-contract220="notice-a"]').first().click();
 await page.locator('#lease-tab-notice').click();await page.locator('#leaseExpiryMode242').click();
 const single=page.locator('#leaseExpiry242');
 assert.doesNotMatch(await single.locator('textarea').inputValue(),/北區倉庫/);
 await h.screenshot(page,'vat-expiry-single');
 await single.locator('[data-record]').click();await waitToast(page,'已存入通知紀錄');
 assert.equal(await page.locator('#leaseHistory228 details').count(),2);
 await page.locator('#cancelContract220').click();
 await page.keyboard.press('Control+k');await page.locator('#jumpClients242').press('ArrowRight');
 await page.locator('#globalSearch').fill('到期');await page.locator('#globalSearch').press('Enter');
 await message.waitFor();
 const contracts=(await h.backup(page)).data.contracts;
 assert.equal(contracts.filter(row=>row.rental.kind==='owned').length,2);
 const owned=contracts.find(row=>row.rental.kind==='owned');
 assert(!owned.startDate&&!owned.endDate&&!owned.reminderEnabled);
 for(const row of contracts){
  assert.equal(row.leaseNotices?.length||0,row.id===base.id?2:row.id===other.id?1:0);
  if(row.leaseNotices)assert.match(row.leaseNotices[0].content,/合成編輯/);
 }
};
