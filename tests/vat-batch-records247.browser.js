'use strict';
// VAT 2.47 record batches, synthetic data only. Registered in tests/browser-smoke.cjs (vatRevisionContext seeds
// synthetic-a/-b, 2026-1 進行中, clock 2026-10-31). Not run in the authoring environment (no Chromium there).
const assert=require('node:assert/strict');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();
async function save(p){
 await p.locator('#modalRoot .modal-foot button:last-child').click();
 // Surface the modal's own error text instead of a bare timeout.
 await p.waitForFunction(()=>!document.querySelector('#modalRoot .modal')||[...document.querySelectorAll('#modalRoot .notice.warn[role=alert]')].some(n=>!n.hidden&&n.textContent.trim()));
 const error=await p.evaluate(()=>[...document.querySelectorAll('#modalRoot .notice.warn[role=alert]')].find(n=>!n.hidden&&n.textContent.trim())?.textContent||'');
 assert.equal(error,'','batch modal error');
 await p.locator('#modalRoot .modal').waitFor({state:'detached'});
}
async function menu(p,id,item){
 await p.locator('#'+id+' > summary').click();
 await p.locator('#'+id+' [data-batch247="'+item+'"]').click();
 await p.locator('#modalRoot .modal').waitFor();
}
function readStore(p,name){
 return p.evaluate(store=>new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)}}),name);
}
const toast=(p,text)=>p.waitForFunction(t=>[...document.querySelectorAll('.toast')].some(x=>x.textContent.includes(t)),text);

async function casesBatch(p,h){
 await nav(p,'cases');
 await menu(p,'caseBatchMenu247','caseMulti');
 await p.fill('#cm247Title','合成批次案件');
 await p.check('#cm247Reminder');await p.fill('#cm247ReminderDate','2026-10-30');await p.fill('#cm247ReminderTime','09:00');
 await p.check('#pick247All');
 assert.match(await p.innerText('#pick247Count'),/已選 2 \/ 2 位/);
 await save(p);
 let mine=(await readStore(p,'cases')).filter(r=>r.title==='合成批次案件');
 assert.deepEqual(mine.map(r=>r.clientId).sort(),['synthetic-a','synthetic-b']);
 assert(mine.every(r=>r.status==='inProgress'&&r.revision===1&&r.reminderEnabled));
 await h.screenshot(p,'vat247-cases-created');
 // Both reminders are due on the fixed clock; confirm them together.
 await p.locator('#caseBatchMenu247 > summary').click();
 assert.match(await p.innerText('#caseBatchMenu247 [data-batch247="caseAck"]'),/（2）|（\d+）/);
 await p.locator('#caseBatchMenu247 [data-batch247="caseAck"]').click();
 await p.locator('#modalRoot .modal').waitFor();
 for(const r of mine)assert(await p.locator(`.pick247-choice[value="${r.id}"]`).isChecked());
 await p.evaluate(ids=>{for(const box of document.querySelectorAll('.pick247-choice'))box.checked=ids.includes(box.value);},mine.map(r=>r.id));
 await save(p);
 mine=(await readStore(p,'cases')).filter(r=>r.title==='合成批次案件');
 assert(mine.every(r=>r.reminderCompletedAt&&r.revision===2));
 // Close both as done in one transaction.
 await menu(p,'caseBatchMenu247','caseStatus');
 await p.selectOption('#cs247Status','done');
 for(const r of mine)await p.check(`.pick247-choice[value="${r.id}"]`);
 await save(p);
 mine=(await readStore(p,'cases')).filter(r=>r.title==='合成批次案件');
 assert(mine.every(r=>r.status==='done'&&r.completedAt&&r.revision===3));
}

async function clientsBatch(p,h){
 const fee=async id=>(await readStore(p,'periodClients')).find(pc=>pc.id===id).fees.filter(f=>f.name==='記帳費').map(f=>f.amount);
 const client=async id=>(await readStore(p,'clients')).find(c=>c.id===id);
 await nav(p,'clients');
 await menu(p,'clientBatchMenu247','clientEdit');
 await p.selectOption('#cb247ShipType','掛號');
 await p.check('#cb247FeeOn');await p.fill('#cb247Fee','3000');await p.check('#cb247FeePeriod');
 await p.selectOption('#cb247StickerMode','add');await p.fill('#cb247StickerValue','4');await p.fill('#cb247StickerReason','合成補貼紙');
 await p.check('.pick247-choice[value="synthetic-b"]');
 await h.screenshot(p,'vat247-client-batch');
 // 2026-2 is closed after 2026-1: the bulk 記帳費 ledger rule refuses, and nothing is written.
 await p.locator('#modalRoot .modal-foot button:last-child').click();
 await p.locator('#clientBatchError247').filter({hasText:'請先解鎖該期'}).waitFor();
 assert.equal((await client('synthetic-b')).bookkeepingFee,2400,'customer master untouched when the period step is refused');
 assert.deepEqual(await fee('2026-1::synthetic-b'),[2400]);
 // Customer master only.
 await p.uncheck('#cb247FeePeriod');await save(p);
 await toast(p,'已更新 1 位客戶資料');
 const a=await client('synthetic-a'),b=await client('synthetic-b');
 assert.equal(b.shippingPreset.type,'掛號');assert.equal(b.bookkeepingFee,3000);assert.equal(b.stickerCount,4);
 assert.equal(b.stickerHistory.at(-1).reason,'合成補貼紙');assert.equal(b.shippingSettingHistory.length,1);
 assert.equal(a.bookkeepingFee,1200);assert.notEqual(a.shippingPreset?.type,'掛號');
 assert.deepEqual(await fee('2026-1::synthetic-b'),[2400],'period fee only changes when asked');
 // With the later period unlocked, the current period follows through window.vatBulk246 and the later period is relocked.
 await p.evaluate(async()=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  await new Promise((resolve,reject)=>{const tx=db.transaction('periods','readwrite'),s=tx.objectStore('periods'),q=s.get('2026-2');q.onsuccess=()=>s.put({...q.result,unlocked:true});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  db.close();
 });
 await h.reload(p);await p.locator('#topPeriod').selectOption('2026-1');await nav(p,'clients');
 await menu(p,'clientBatchMenu247','clientEdit');
 await p.check('#cb247FeeOn');await p.fill('#cb247Fee','3500');await p.check('#cb247FeePeriod');
 await p.check('.pick247-choice[value="synthetic-b"]');await save(p);
 await toast(p,'本期記帳費更新 1 位');
 assert.equal((await client('synthetic-b')).bookkeepingFee,3500);
 assert.deepEqual(await fee('2026-1::synthetic-b'),[3500],'current period follows the bulk 記帳費 rule');
 assert.deepEqual(await fee('2026-2::synthetic-b'),[2400],'later period fee itself untouched');
 assert.deepEqual(await fee('2026-1::synthetic-a'),[1200]);
 assert.equal((await readStore(p,'periods')).find(x=>x.id==='2026-2').unlocked,false,'later period relocked like the bulk path');
 // Export: a stored (uncompressed) xlsx whose sheet lists both customers.
 const raw=await h.download(p,async()=>{await p.locator('#clientBatchMenu247 > summary').click();await p.locator('#clientBatchMenu247 [data-batch247="clientExport"]').click();});
 assert.equal(raw.slice(0,2).toString('latin1'),'PK');
 const text=raw.toString('utf8');assert(text.includes('合成測試客戶甲')&&text.includes('合成測試客戶乙')&&text.includes('<v>3500</v>'));
}

async function contractsBatch(p,h){
 const engine=createContractsEngine220(),lease=createLeaseEngine224().defaultLease(),clients=[{id:'synthetic-a'},{id:'synthetic-b'}];
 const office=engine.categoryFor('合成辦公室'),at='2026-01-01T00:00:00.000Z';
 const make=(id,clientId,extra)=>engine.save({draft:{id,clientId,categoryId:'lease',title:'合成租約 '+id,startDate:'2026-01-01',endDate:'2026-11-15',closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',
  rental:{kind:'company',name:'合成出租方',address:'合成地址（非真實）',contact:''},lease:{...lease,frequency:2,steps:[{from:'2026-01-01',cents:2000000}]},...extra},clients,categories:[office],at});
 const rows=[make('lease247-a','synthetic-a'),make('lease247-b','synthetic-b',{endDate:'2027-12-31',categoryId:office.id})];
 await p.evaluate(async({rows,office})=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  await new Promise((resolve,reject)=>{const tx=db.transaction(['contracts','contractCategories'],'readwrite');for(const r of rows)tx.objectStore('contracts').put(r);tx.objectStore('contractCategories').put(office);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  db.close();
 },{rows,office});
 await h.reload(p);await nav(p,'contracts');
 // To-dos: only the contract past its reminder date is offered.
 await menu(p,'contractBatchMenu247','contractTasks');
 assert.equal(await p.locator('.pick247-choice').count(),1);
 await p.check('#pick247All');await save(p);
 let stored=await readStore(p,'contracts');
 assert(stored.find(r=>r.id==='lease247-a').taskCompletedAt);assert.equal(stored.find(r=>r.id==='lease247-b').taskCompletedAt,'');
 // Rent review for 2026-1 (Jan–Feb): both leases, two months each.
 await menu(p,'contractBatchMenu247','rentReview');
 assert.equal(await p.locator('.rr247-choice').count(),4);
 await p.check('#rr247All');await p.click('[data-rr247-action="match"]');
 await toast(p,'已核對 4 月');
 stored=await readStore(p,'contracts');
 for(const id of ['lease247-a','lease247-b'])assert.deepEqual(stored.find(r=>r.id===id).lease.rentMonths.map(m=>[m.status,m.actual]),[['issued',2000000],['issued',2000000]]);
 assert.match(await p.innerText('#rr247Body'),/相符/);
 await p.locator('#modalRoot .modal-foot button').first().click();
 // Move one contract into a new category, then rename that category.
 await menu(p,'contractBatchMenu247','contractMove');
 await p.selectOption('#cm247Target','__new');await p.fill('#cm247Name','合成倉庫');
 await p.check('.pick247-choice[value="lease247-a"]');await save(p);
 const store=engine.categoryFor('合成倉庫');
 stored=await readStore(p,'contracts');assert.equal(stored.find(r=>r.id==='lease247-a').categoryId,store.id);
 await menu(p,'contractBatchMenu247','contractCategories');
 await p.selectOption('#cc247From',store.id);await p.fill('#cc247Name','合成倉儲');await save(p);
 const renamed=engine.categoryFor('合成倉儲'),cats=await readStore(p,'contractCategories');
 assert(cats.some(c=>c.id===renamed.id&&c.name==='合成倉儲'));assert(!cats.some(c=>c.id===store.id));
 stored=await readStore(p,'contracts');assert.equal(stored.find(r=>r.id==='lease247-a').categoryId,renamed.id);
 assert.equal(stored.find(r=>r.id==='lease247-b').categoryId,office.id);
}

module.exports={casesBatch,clientsBatch,contractsBatch};
