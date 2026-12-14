'use strict';
const assert=require('node:assert/strict');
const nav=(p,view)=>p.locator('.sidebar [data-view="'+view+'"]').click();
async function settings(p,h){
 await nav(p,'settings');
 const root=p.locator('#view-settings'),tabs=root.locator('.vat-settings-nav217 button');
 assert.equal(await tabs.count(),6);
 const row=root.locator('#receiptStatusSettings .rs-name').first();
 await row.fill('保留狀態草稿');
 await p.locator('#setDispatchDays').fill('8');
 await tabs.nth(3).click();await p.locator('#lawInterest').fill('1.25');
 await tabs.nth(0).click();
 const original=await row.elementHandle();
 await p.locator('#addReceiptStatusBtn').click();
 assert(await original.evaluate(el=>el.isConnected&&el.value==='保留狀態草稿'));
 await root.locator('.rs-name').last().fill('暫存收件');
 await tabs.nth(0).press('ArrowRight');assert(await p.locator('#billingCompleteMode').isVisible());
 await p.locator('#addReminderDayBtn').click();
 await root.locator('.rd-val').last().fill('7');
 await tabs.nth(2).click();await p.locator('#addCourierBtn').click();
 await root.locator('.courier-val').last().fill('合成配送');
 await p.locator('#addCourierBtn').click();await root.locator('#courierSettings [data-remove243]').last().click();
 assert.equal(await root.locator('.courier-val').last().inputValue(),'合成配送');
 await tabs.nth(4).click();await root.locator('.pri-val').first().selectOption('tracking');
 await tabs.nth(5).click();await p.locator('#rememberTheme').uncheck();
 await p.locator('#vatDensitySettings239').selectOption('comfortable');
 assert.equal(await p.locator('#vatDensity239').inputValue(),'comfortable');
 await root.locator('[data-k=code]').uncheck();
 assert.equal(await root.locator('[data-edited]').count(),6);
 for(const [width,theme] of [[1440,'light'],[1024,'dark'],[768,'light'],[390,'dark'],[320,'light']]){
  await p.setViewportSize({width,height:820});
  await p.evaluate(value=>document.documentElement.dataset.theme=value,theme);
  for(let i=0;i<6;i++){
   await tabs.nth(i).click();
   const panel=p.locator('#settingPanel217-'+i);
   assert(await panel.isVisible());
   await root.locator('.vat-help217').evaluateAll(els=>els.forEach(el=>el.open=true));
   await p.locator('#saveBottom243').scrollIntoViewIfNeeded();
   if(width<760)assert(await p.locator('#saveBottom243').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight-60),'Bottom save stays above the annotation dock');
   const invalid=await panel.evaluate(el=>{
    const bounds=el.getBoundingClientRect();
    return [...el.querySelectorAll('button,select,input,summary,label,.field')].filter(node=>{
     const rect=node.getBoundingClientRect();
     return rect.width&&(rect.right>bounds.right+1||rect.left<bounds.left-1||node.matches('.rs-name,.courier-val')&&rect.width<110);
    }).map(node=>[node.tagName,node.className,node.offsetWidth]);
   });
   assert.deepEqual(invalid,[],width+' panel '+i);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.main').scrollWidth<=document.querySelector('.main').clientWidth+1));
   if([1440,320].includes(width))await h.screenshot(p,'vat243-settings-'+i+'-'+width);
  }
 }
 await p.locator('#saveBottom243').click();
 await p.locator('.toast').filter({hasText:'設定已儲存'}).last().waitFor();
 await p.setViewportSize({width:1440,height:900});
 await p.locator('#themeBtn').click();
 assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
 await h.reload(p);await nav(p,'settings');
 assert.equal(await p.locator('html').getAttribute('data-theme'),'light');
 assert.equal(await p.locator('#rememberTheme').isChecked(),false);
 assert.equal(await row.inputValue(),'保留狀態草稿');
 assert.equal(await root.locator('.rs-name').last().inputValue(),'暫存收件');
 assert.equal(await p.locator('#lawInterest').inputValue(),'1.25');
 assert.equal(await p.locator('#setDispatchDays').inputValue(),'8');
 assert.equal(await root.locator('.pri-val').first().inputValue(),'tracking');
 assert.equal(await root.locator('[data-k=code]').isChecked(),false);
 assert((await root.locator('.rd-val').evaluateAll(els=>els.map(el=>el.value))).includes('7'));
 assert.equal(await root.locator('.courier-val').last().inputValue(),'合成配送');
 await root.locator('#receiptStatusSettings [data-remove243]').last().click();
 await p.locator('#modalRoot .modal-foot .danger').click();
 await p.locator('#saveSettingsBtn').click();
 await p.locator('.toast').filter({hasText:'設定已儲存'}).last().waitFor();
 await h.reload(p);
 assert(!await root.locator('.rs-name').evaluateAll(els=>els.some(el=>el.value==='暫存收件')));
}
async function selfOwned(p,h){
 const lease=require('../vat/lease-core.js').createLeaseEngine224().defaultLease();
 const at='2026-01-01T00:00:00.000Z';
 const base={id:'self-a',version:1,revision:1,clientId:'synthetic-a',categoryId:'lease',title:'合成自有中心',startDate:'2026-01-01',endDate:'2026-11-15',
  closed:false,reminderEnabled:false,leadMonths:1,task:'',note:'',taskCompletedAt:'',createdAt:at,updatedAt:at,
  rental:{kind:'owned',address:'合成自有地址',name:'過去業主',contact:'舊聯絡方式'},rentPaidThrough:'2026-06',
  lease:{...lease,steps:[{from:'2026-01-01',cents:2367800}],deposit:4567800}};
 const rented={...base,id:'other-b',title:'合成辦公室',clientId:'synthetic-b',rental:{kind:'company',name:'',address:'',contact:''},
  lease:{...lease,steps:[{from:'2026-01-01',cents:3200000}]}};
 await p.evaluate(async records=>{
  const db=await new Promise(resolve=>{const req=indexedDB.open('VAT_WORKBENCH_DB');req.onsuccess=()=>resolve(req.result);});
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('contracts','readwrite');
   records.forEach(r=>tx.objectStore('contracts').put(r));
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 },[base,rented,{...base,id:'self-b',clientId:'synthetic-b'}]);
 await h.reload(p);await nav(p,'contracts');
 const folder=p.locator('#contractsList220 .client-folder222').filter({hasText:'合成測試客戶甲'}).first();
 if(await folder.getAttribute('open')===null)await folder.locator('summary').first().click();
 await folder.locator('[data-record-toggle222]').first().click();
 const money=/租金|月租|押金|扣繳|給付|發票|23,678|45,678|過去業主/;
 assert.doesNotMatch(await folder.innerText(),money);
 await folder.locator('[data-open-contract220="self-a"]').first().click();
 const modal=p.locator('#modalRoot .modal');
 for(const width of [1440,390,320]){
  await p.setViewportSize({width,height:900});
  assert.doesNotMatch((await modal.innerText()).replace('啟用租金核對（選填）',''),money);
  assert(await modal.locator('.lease-tabs224').isHidden());
  assert(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(width===1440)await h.screenshot(p,'vat243-owned');
 }
 await p.setViewportSize({width:1440,height:900});
 await p.locator('#contract-lessorKind220').selectOption('company');assert(await modal.locator('.lease-tabs224').isVisible());
 await p.locator('#contract-lessorKind220').selectOption('owned');assert.doesNotMatch((await modal.innerText()).replace('啟用租金核對（選填）',''),money);
 await p.locator('#saveContract220').click();await modal.waitFor({state:'detached'});
 await nav(p,'pdf');
 const paper=p.locator('#pdfPaper217'),scope=p.locator('#pdfScope'),client=p.locator('#pdfRecordClient232');
 for(const type of ['contracts','contractsDetail']){
  await scope.selectOption(type);await client.selectOption('synthetic-a');
  assert.match(await paper.innerText(),/合成自有地址/);
  assert.doesNotMatch(await paper.innerText(),money);
  assert(await p.locator('[data-detail-group239=money]').isHidden());
  await client.selectOption('synthetic-b');
  assert.match(await paper.innerText(),/32,000/);
  assert.doesNotMatch(await paper.innerText(),/23,678|45,678|過去業主/);
 }
 const stored=(await h.backup(p)).data.contracts.find(row=>row.id===base.id);
 assert.equal(stored.lease.steps[0].cents,2367800);
 assert.equal(stored.lease.deposit,4567800);
 assert.equal(stored.rentPaidThrough,'2026-06');
}
module.exports={settings,selfOwned};
