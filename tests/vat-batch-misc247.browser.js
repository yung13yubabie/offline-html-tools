'use strict';
// VAT 2.47 batch gaps and orphan references, synthetic data only. Registered in tests/browser-smoke.cjs
// (vatRevisionContext: synthetic-a/-b, 2026-1 進行中, 2026-2 已結束, clock 2026-10-31). Not run in the authoring
// environment (no Chromium there).
const assert=require('node:assert/strict');
const nav=(p,id)=>p.locator('.nav-btn[data-view="'+id+'"]').click();
const toast=(p,text)=>p.locator('.toast').filter({hasText:text}).last().waitFor();
const save=p=>p.locator('#modalRoot .modal-foot button:last-child').click();
const closed=p=>p.locator('#modalRoot .modal').waitFor({state:'detached'});
function readStore(p,name){
 return p.evaluate(store=>new Promise((resolve,reject)=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)}}),name);
}
// rows: {store:[records]} are put; patch: {store:{id:fields}} are merged into existing rows; drop: {store:[ids]}.
async function seed(p,h,{rows={},patch={},drop={}}={}){
 await p.evaluate(async({rows,patch,drop})=>{
  const db=await new Promise(resolve=>{const r=indexedDB.open('VAT_WORKBENCH_DB');r.onsuccess=()=>resolve(r.result);});
  const stores=[...new Set([...Object.keys(rows),...Object.keys(patch),...Object.keys(drop)])];
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(stores,'readwrite');
   for(const [name,list] of Object.entries(rows))for(const row of list)tx.objectStore(name).put(row);
   for(const [name,ids] of Object.entries(drop))for(const id of ids)tx.objectStore(name).delete(id);
   for(const [name,changes] of Object.entries(patch)){const s=tx.objectStore(name),q=s.getAll();q.onsuccess=()=>{for(const row of q.result)if(changes[row.id])s.put({...row,...changes[row.id]})}}
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });db.close();
 },{rows,patch,drop});await h.reload(p);await p.locator('#topPeriod').selectOption('2026-1');
}
const at='2026-01-01T00:00:00.000Z';
const contract=(id,clientId,title)=>({id,version:1,revision:1,clientId,categoryId:'lease',title,startDate:'2026-01-01',endDate:'2026-11-15',
 closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',taskCompletedAt:'',createdAt:at,updatedAt:at,rental:{kind:'company',address:'合成一街 10 號',name:'',contact:''}});

async function expiryAcrossClients(p,h){
 await seed(p,h,{rows:{contracts:[contract('batch-a','synthetic-a','合成甲辦公室'),contract('batch-b','synthetic-b','合成乙倉庫')]}});
 await nav(p,'templates');await p.locator('[data-template-tab=expiry]').click();
 await p.locator('#expiryBatch247').click();
 const modal=p.locator('#modalRoot .modal');
 assert.equal(await modal.locator('.choice247').count(),2);
 await modal.locator('.preview247 summary').click();
 const preview=await p.locator('#expiryBatchPreview247').inputValue();
 assert.match(preview,/合成測試客戶甲 合成聯絡人 您好[\s\S]*合成甲辦公室[\s\S]*合成測試客戶乙 合成聯絡人 您好[\s\S]*合成乙倉庫/);
 await h.screenshot(p,'vat247-expiry-batch');
 await save(p);await closed(p);await toast(p,'已為 2 位客戶存入 2 份合約');
 const rows=await readStore(p,'contracts');
 for(const [id,name] of [['batch-a','合成測試客戶甲'],['batch-b','合成測試客戶乙']]){
  const row=rows.find(r=>r.id===id);
  assert.equal(row.revision,2);assert.equal(row.leaseNotices.length,1);assert.equal(row.leaseNotices[0].mode,'expiry');
  assert(row.leaseNotices[0].content.startsWith(name+' 合成聯絡人 您好'));
 }
}

async function todayAcknowledge(p,h){
 await seed(p,h,{rows:{contracts:[contract('ack-a','synthetic-a','合成到期合約')],calendarNotes:[{id:'ack-note',clientId:'synthetic-b',date:'2026-10-30',time:'09:00',content:'合成提醒記事',
  reminderEnabled:true,reminderDate:'2026-10-30',reminderTime:'09:00',reminderCompletedAt:'',createdAt:at,updatedAt:at}]}});
 await nav(p,'today');await p.locator('#todaySystemTab210').click();
 assert.match(await p.innerText('#ackBatchCount247'),/可確認 \d+ 筆/);
 await p.locator('#ackBatch247').click();
 const modal=p.locator('#modalRoot .modal');
 assert(await modal.locator('.choice247').count()>=2);
 assert.match(await modal.innerText(),/日曆記事提醒[\s\S]*合約到期待辦/);
 await save(p);await closed(p);await toast(p,'已確認提醒');
 const note=(await readStore(p,'calendarNotes')).find(n=>n.id==='ack-note');assert(note.reminderCompletedAt);
 const row=(await readStore(p,'contracts')).find(r=>r.id==='ack-a');assert(row.taskCompletedAt);assert.equal(row.revision,2);
 const done=(await readStore(p,'completed')).filter(x=>x.type==='記事提醒');
 assert.equal(done.length,1);assert.equal(done[0].clientName,'合成測試客戶乙');assert.equal(done[0].result,'合成提醒記事');
 assert.equal(await p.locator('#ackBatch247').isDisabled(),true,'nothing left to acknowledge');
}

async function calendarAndTaskDelete(p,h){
 const note=(id,date)=>({id,clientId:'synthetic-a',date,time:'11:00',content:'合成待刪記事 '+id,reminderEnabled:false,createdAt:at,updatedAt:at});
 const task=(id,name)=>({id,periodId:'2026-1',clientId:'synthetic-b',name,note:'SYNTHETIC',status:'pending',taskPlan:{date:'',time:''},createdAt:at,updatedAt:at});
 await seed(p,h,{rows:{calendarNotes:[note('del-1','2026-10-05'),note('del-2','2026-10-06'),note('keep-1','2026-10-07')],workTasks:[task('del-task-1','合成刪除待辦一'),task('del-task-2','合成刪除待辦二')]}});
 await nav(p,'calendar');await p.locator('#calendarMoreBtn').click();await p.locator('#calMoreDelete247').click();
 const modal=p.locator('#modalRoot .modal');
 assert.equal(await modal.locator('.choice247').count(),3,'manual notes of the shown month only');
 await modal.locator('.choice247[value="del-1"]').check();await modal.locator('.choice247[value="del-2"]').check();
 p.once('dialog',dialog=>dialog.accept());
 await save(p);await closed(p);await toast(p,'已刪除 2 筆記事');
 const notes=(await readStore(p,'calendarNotes')).map(n=>n.id);
 assert(!notes.includes('del-1')&&!notes.includes('del-2')&&notes.includes('keep-1')&&notes.includes('synthetic-calendar'));
 const history=(await readStore(p,'calendarHistory')).filter(x=>x.action==='刪除');
 assert.deepEqual(history.map(x=>x.noteId).sort(),['del-1','del-2']);assert(history.every(x=>x.before&&x.after===null));

 await nav(p,'today');await p.locator('#todayWorkTab210').click();
 const row=name=>p.locator('#taskTableBody210 tr').filter({hasText:name}).locator('input.task-check210');
 // Clicks, not check(): each change re-renders the table.
 await row('合成刪除待辦一').click();await row('合成刪除待辦二').click();await row('合成欠缺文件').first().click();
 assert.match(await p.innerText('#taskSelectedCount210'),/已選 3 筆/);
 assert.match(await p.innerText('#taskBulkDelete247'),/（2）/);
 let message='';p.once('dialog',dialog=>{message=dialog.message();dialog.accept();});
 await p.locator('#taskBulkDelete247').click();await toast(p,'已刪除 2 筆其他待辦');
 assert.match(message,/2 筆其他待辦[\s\S]*1 筆欠缺文件或待歸資料不會刪除/);
 const tasks=(await readStore(p,'workTasks')).map(t=>t.id);
 assert(!tasks.includes('del-task-1')&&!tasks.includes('del-task-2')&&tasks.includes('synthetic-task'));
 const pc=(await readStore(p,'periodClients')).find(x=>x.id==='2026-1::synthetic-a');
 assert.equal(pc.accountingMissingDocs.length,1,'source items are never deleted from 今日');
}

async function receiptStatusMove(p,h){
 await nav(p,'settings');
 const settings=(await readStore(p,'settings'))[0],first=settings.receiptStatuses[0],target=settings.receiptStatuses.find(s=>s.complete);
 assert(target&&target.id!==first.id);
 await p.locator('#receiptStatusSettings [data-remove243]').first().click();
 const modal=p.locator('#modalRoot .modal');
 assert.match(await modal.innerText(),/目前有 4 筆期別紀錄使用/);
 assert.notEqual(await p.locator('#rsMoveTo247').inputValue(),'','defaults to an open status');
 await p.locator('#rsMoveTo247').selectOption(target.id);
 await modal.locator('.modal-foot .danger').click();
 await p.locator('#saveSettingsBtn').click();await toast(p,'設定已儲存');
 const pcs=await readStore(p,'periodClients');
 assert.equal(pcs.length,4);
 for(const pc of pcs){
  assert.equal(pc.receiptStatusId,target.id);
  assert.deepEqual([pc.receiptStatusHistory.at(-1).oldStatus,pc.receiptStatusHistory.at(-1).newStatus],[first.name,target.name]);
 }
 assert(!(await readStore(p,'settings'))[0].receiptStatuses.some(s=>s.id===first.id));
}

async function lawYears(p,h){
 const law=(year,interest)=>({id:String(year),year,interest,lateEveryDays:3,latePct:1,lateMaxPct:10,latePeriodDays:30,createdAt:at,updatedAt:at});
 await seed(p,h,{rows:{laws:[law(2025,1.6),law(2026,1.7)]}});
 await nav(p,'settings');await p.locator('.vat-settings-nav217').getByRole('button',{name:'法規參數',exact:true}).click();
 assert.equal(await p.locator('#lawYear').inputValue(),'2026');assert.equal(await p.locator('#lawInterest').inputValue(),'1.7');
 assert.equal(await p.locator('#lawYears247 li').count(),2);
 await p.locator('#lawYear').fill('2025');await p.locator('#lawYear').dispatchEvent('change');
 assert.equal(await p.locator('#lawInterest').inputValue(),'1.6');
 assert.equal(await p.locator('[data-law-delete247]').count(),0,'neither the newest nor the edited year can be deleted');
 await p.locator('#lawYear').fill('2024');await p.locator('#lawYear').dispatchEvent('change');
 assert.match(await p.innerText('#lawYearHint247'),/2024 年度尚未儲存/);assert.equal(await p.locator('#lawInterest').inputValue(),'1.6','unsaved year keeps the fields');
 await p.locator('[data-law-load247="2026"]').click();assert.equal(await p.locator('#lawInterest').inputValue(),'1.7');
 await p.locator('[data-law-delete247="2025"]').click();
 await p.locator('#modalRoot .modal-foot .danger').click();await toast(p,'已刪除 2025 年度');
 assert.deepEqual((await readStore(p,'laws')).map(l=>l.year),[2026]);
 assert.equal(await p.locator('#lawYears247 li').count(),1);
 await h.screenshot(p,'vat247-law-years');
}

async function clientDeleteAndImport(p,h){
 const client={id:'synthetic-c',code:'TEST-C',name:'合成測試客戶丙',address:'合成測試地址（非真實）',contacts:[],bookkeepingFee:'',createdAt:at,updatedAt:at};
 const office={id:'office-247',title:'合成交辦：名冊',createdAt:at,updatedAt:at,revision:1,members:[{clientId:'synthetic-a',status:'pending',steps:[]},{clientId:'synthetic-c',status:'doing',steps:[]}]};
 const templates=await readStore(p,'templates'),template=templates[0];
 await seed(p,h,{rows:{clients:[client],officeRequests:[office],workTasks:[{id:'task-c',clientId:'synthetic-c',name:'合成丙待辦',note:'保留的備註',status:'pending',createdAt:at,updatedAt:at}]},
  patch:{templates:{[template.id]:{recipientIds:['synthetic-a','synthetic-c']}}}});
 await nav(p,'clients');
 const remove=async()=>{await p.locator('[data-delete-client="synthetic-c"]').click();await p.locator('#modalRoot.show').getByRole('button',{name:'刪除',exact:true}).click();};
 await remove();await toast(p,'1 筆其他待辦');
 assert((await readStore(p,'clients')).some(c=>c.id==='synthetic-c'),'blocked while a task holds notes');
 assert.equal((await readStore(p,'officeRequests'))[0].revision,1,'nothing pruned when blocked');
 await seed(p,h,{drop:{workTasks:['task-c']}});
 await nav(p,'clients');await remove();await toast(p,'已刪除客戶');await toast(p,'已一併從事務所交辦 1 筆');
 assert(!(await readStore(p,'clients')).some(c=>c.id==='synthetic-c'));
 const [row]=await readStore(p,'officeRequests');
 assert.deepEqual(row.members.map(m=>m.clientId),['synthetic-a']);assert.equal(row.revision,2);
 assert.deepEqual((await readStore(p,'templates')).find(t=>t.id===template.id).recipientIds,['synthetic-a']);

 // Import: dangling references are reported but do not reject; a bad workTasks shape does.
 await nav(p,'backup');
 const file={backupVersion:1,kind:'partial',meta:{section:'receipt'},data:{officeRequests:[{...office,id:'office-ghost',members:[{clientId:'ghost-client',status:'pending',steps:[]}]}]}};
 const backup=await h.backup(p);file.backupVersion=backup.backupVersion;
 await p.setInputFiles('#partialImportFile',{name:'synthetic.taxbackup',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
 const modal=p.locator('#modalRoot .modal');
 assert.match(await modal.locator('[data-backup-dangling247]').innerText(),/事務所交辦 1 筆[\s\S]*仍可匯入/);
 assert.match(await modal.locator('[data-backup-section247]').innerText(),/收發票追蹤/);
 await modal.locator('.modal-foot button').first().click();
 const bad={...file,meta:{},data:{workTasks:[{id:'bad-task',status:'open'}]}};
 await p.setInputFiles('#partialImportFile',{name:'bad.taxbackup',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
 await toast(p,'狀態格式錯誤');
 assert.equal(await p.locator('#modalRoot.show').count(),0);
 assert.equal((await readStore(p,'workTasks')).some(t=>t.id==='bad-task'),false);
}

async function partialSectionLabel(p,h){
 await nav(p,'backup');
 assert.equal(await p.locator('#partialScope option[value="section"]').textContent(),'某功能區塊（含整期工作紀錄）');
 await p.selectOption('#partialScope','section');assert(await p.locator('#partialSectionHint247').isVisible());
 await p.selectOption('#partialSection','late');
 const file=JSON.parse((await h.download(p,()=>p.click('#partialExportBtn'))).toString('utf8'));
 assert.equal(file.meta.section,'late');assert(file.data.periodClients.filter(pc=>pc.periodId==='2026-1').length===2,'still the whole period');
 // Dead v2.4 preferences: the live work detail renders no draggable/collapsible section cards.
 await nav(p,'work');assert.equal(await p.locator('#workDetail .section-card').count(),0);
}

module.exports={expiryAcrossClients,todayAcknowledge,calendarAndTaskDelete,receiptStatusMove,lawYears,clientDeleteAndImport,partialSectionLabel};
