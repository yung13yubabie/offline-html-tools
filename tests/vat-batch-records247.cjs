'use strict';
// Synthetic-only checks for VAT 2.47 record batches: pure planners against the real engines,
// the client export round trip through the app's own import mapping, and embed wiring.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'apps/vat-workbench.html'),'utf8');
const {createVATBatchRecords247}=require('../vat/batch-records247-core.js');
const {createCasesEngine219}=require('../vat/cases-core.js');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const ops=createVATBatchRecords247(),cases=createCasesEngine219(),contracts=createContractsEngine220(),leases=createLeaseEngine224();
const copy=x=>JSON.parse(JSON.stringify(x));
let count=0;const check=(name,fn)=>{try{fn();count++;}catch(error){error.message=name+': '+error.message;throw error;}};
let serial=0;const makeId=(prefix='id')=>prefix+'-'+(++serial);

/* ---------- Cases ---------- */
const clients=[{id:'synthetic-a',name:'合成測試客戶甲',code:'TEST-A'},{id:'synthetic-b',name:'合成測試客戶乙',code:'TEST-B'}];
const at='2026-10-01T01:00:00.000Z',later='2026-10-02T01:00:00.000Z',today='2026-10-01';
const base={title:'合成年度申報',status:'inProgress',startDate:'2026-10-01',dueDate:'2026-10-20',dueTime:'',reminderEnabled:true,reminderDate:'2026-10-05',reminderTime:'09:00',note:'合成備註'};
let created;
check('case create: one record per customer, same fields, valid records',()=>{
 created=ops.caseCreate({base,clientIds:['synthetic-a','synthetic-b','synthetic-a'],clients,at,today,makeId:()=>makeId('case')});
 assert.equal(created.length,2);
 assert.deepEqual(created.map(r=>r.clientId),['synthetic-a','synthetic-b']);
 assert.equal(new Set(created.map(r=>r.id)).size,2);
 for(const r of created){assert.equal(r.title,'合成年度申報');assert.equal(r.revision,1);assert.equal(r.version,1);assert.equal(r.createdAt,at);}
 assert.doesNotThrow(()=>cases.validateData({cases:created,clients}));
});
check('case create: errors name the customer; empty, duplicate id and bad dates stop everything',()=>{
 assert.throws(()=>ops.caseCreate({base,clientIds:[],clients,at,today,makeId}),/至少選擇一位客戶/);
 assert.throws(()=>ops.caseCreate({base,clientIds:['ghost'],clients:[...clients,{id:'ghost-x'}],at,today,makeId}),/請選擇客戶庫中的有效客戶/);
 assert.throws(()=>ops.caseCreate({base:{...base,dueDate:'2026-09-01'},clientIds:['synthetic-b'],clients,at,today,makeId}),/合成測試客戶乙：截止日期不可早於開始日期/);
 assert.throws(()=>ops.caseCreate({base,clientIds:['synthetic-a'],clients,existingIds:['case-x'],at,today,makeId:()=>'case-x'}),/案件編號已存在/);
});
check('case status: done records completedAt, unchanged rows are reported, other fields kept',()=>{
 const plan=ops.caseStatus({rows:created,baselines:copy(created),ids:created.map(r=>r.id),status:'done',clients,at:later,today});
 assert.equal(plan.records.length,2);assert.deepEqual(plan.unchanged,[]);
 for(const r of plan.records){assert.equal(r.status,'done');assert.equal(r.completedAt,later);assert.equal(r.revision,2);assert.equal(r.note,'合成備註');}
 const again=ops.caseStatus({rows:plan.records,baselines:copy(plan.records),ids:[plan.records[0].id],status:'done',clients,at:later,today});
 assert.equal(again.records.length,0);assert.equal(again.unchanged.length,1);
 const reopened=ops.caseStatus({rows:plan.records,baselines:copy(plan.records),ids:[plan.records[0].id],status:'inProgress',clients,at:'2026-10-03T00:00:00.000Z',today});
 assert.equal(reopened.records[0].completedAt,'');
 const cancelled=ops.caseStatus({rows:created,baselines:copy(created),ids:[created[1].id],status:'cancelled',clients,at:later,today});
 assert.equal(cancelled.records[0].completedAt,'');assert.equal(cancelled.records[0].status,'cancelled');
});
check('case status: stale baseline, deleted case and invalid status are rejected',()=>{
 const stale=copy(created);stale[0].revision=9;
 assert.throws(()=>ops.caseStatus({rows:created,baselines:stale,ids:[created[0].id],status:'done',clients,at:later,today}),/其他分頁更新/);
 assert.throws(()=>ops.caseStatus({rows:[created[1]],baselines:copy(created),ids:[created[0].id],status:'done',clients,at:later,today}),/已被刪除/);
 assert.throws(()=>ops.caseStatus({rows:created,baselines:copy(created),ids:[created[0].id],status:'closed',clients,at:later,today}),/有效的案件狀態/);
});
check('case reminders: only due reminders are confirmed, and confirmation keeps the schedule',()=>{
 const now=new Date('2026-10-06T00:00:00');
 const records=ops.caseAck({rows:created,baselines:copy(created),ids:created.map(r=>r.id),clients,at:later,now});
 assert.equal(records.length,2);for(const r of records){assert.equal(r.reminderCompletedAt,later);assert.equal(r.reminderDate,'2026-10-05');assert.equal(r.revision,2);}
 assert.throws(()=>ops.caseAck({rows:records,baselines:copy(records),ids:[records[0].id],clients,at:later,now}),/提醒已確認/);
 assert.throws(()=>ops.caseAck({rows:created,baselines:copy(created),ids:[created[0].id],clients,at:later,now:new Date('2026-10-04T00:00:00')}),/尚未到時間/);
});

/* ---------- Clients ---------- */
const customer=(id,extra={})=>({id,code:id.toUpperCase(),name:'合成客戶 '+id,address:'合成地址 '+id,contacts:[{name:'合成聯絡人',title:'',contact:'TEST'}],businessItem:'',businessStatus:'',businessStatusExplicit:false,
 pauseStart:'',pauseEnd:'',bookkeepingFee:1200,stickerCount:5,stickerHistory:[],shippingPreset:{type:'便利帶',addressSource:'自訂',addressText:'合成自訂地址',recipientSource:'',recipientName:'',note:'',sent:false,sentDate:''},shippingSettingHistory:[],courier:'',filingMethod:'',note:'',createdAt:at,updatedAt:at,...extra});
const helpers={at:later,periodId:'2026-5',makeId,addressOf:c=>c.address,recipientOf:c=>c.contacts[0]?.name||''};
check('client patch: validation and nothing-selected',()=>{
 assert.throws(()=>ops.clientPatch({}),/至少選擇一項/);
 assert.throws(()=>ops.clientPatch({courier:'不存在'},{couriers:['合成快遞']}),/快遞方式/);
 assert.throws(()=>ops.clientPatch({bookkeepingFee:'-1'}),/0 以上/);
 assert.throws(()=>ops.clientPatch({bookkeepingFee:'1.234'}),/兩位小數/);
 assert.equal(ops.clientPatch({bookkeepingFee:' 1,500 '}).bookkeepingFee,1500);
 assert.equal(ops.clientPatch({bookkeepingFee:''}).bookkeepingFee,'');
 assert.throws(()=>ops.clientPatch({business:{status:'暫停',pauseStart:'2026-05-01',pauseEnd:'2026-04-01'}}),/迄日不可早於起日/);
 assert.throws(()=>ops.clientPatch({sticker:{mode:'set',value:'-2'}}),/0 以上/);
 assert.throws(()=>ops.clientPatch({sticker:{mode:'add',value:'0'}}),/不可為 0/);
 assert.throws(()=>ops.clientPatch({sticker:{mode:'add',value:'1.5'}}),/整數/);
});
check('client apply: shipping preset follows the client form rule and leaves a history row',()=>{
 const c=customer('c1');
 const {next,changes}=ops.applyClient(c,ops.clientPatch({shipType:'掛號',addressSource:'client',recipientSource:'聯絡人',courier:'合成快遞'},{couriers:['合成快遞']}),helpers);
 assert.deepEqual(changes,['快遞方式','寄送設定']);
 assert.equal(next.shippingPreset.type,'掛號');assert.equal(next.shippingPreset.addressText,'合成地址 c1');assert.equal(next.shippingPreset.recipientName,'合成聯絡人');
 assert.equal(next.shippingSettingHistory.length,1);assert.equal(next.shippingSettingHistory[0].old.addressText,'合成自訂地址');assert.equal(next.updatedAt,later);
 assert.equal(c.shippingPreset.type,'便利帶','input is not mutated');
 // Same source keeps the stored text, like shippingValue229.
 const keep=ops.applyClient({...c,shippingPreset:{...c.shippingPreset,addressSource:'設籍地',addressText:'已存地址'}},{addressSource:'設籍地'},helpers);
 assert.deepEqual(keep.changes,[]);assert.equal(keep.next.updatedAt,at);
});
check('client apply: stickers mirror applyClientStickerCount history; underflow is refused',()=>{
 const c=customer('c2');
 const add=ops.applyClient(c,ops.clientPatch({sticker:{mode:'add',value:'-3',reason:'合成用掉'}}),helpers).next;
 assert.equal(add.stickerCount,2);assert.deepEqual(add.stickerHistory.map(h=>[h.change,h.balance,h.reason,h.periodId]),[[-3,2,'合成用掉','2026-5']]);
 const set=ops.applyClient(c,ops.clientPatch({sticker:{mode:'set',value:'5'}}),helpers);
 assert.deepEqual(set.changes,[]);assert.equal(set.next.stickerHistory.length,0,'no history row when unchanged');
 assert.equal(ops.applyClient(c,ops.clientPatch({sticker:{mode:'set',value:'9'}}),helpers).next.stickerHistory[0].reason,'客戶庫批次調整');
 assert.throws(()=>ops.applyClient(c,ops.clientPatch({sticker:{mode:'add',value:'-6'}}),helpers),/貼紙不足/);
});
check('client apply: status, pause dates, filing method and fee',()=>{
 const c=customer('c3',{pauseStart:'2025-01-01',pauseEnd:'2025-02-28'});
 const paused=ops.applyClient(c,ops.clientPatch({business:{status:'暫停',pauseStart:'2026-07-01',pauseEnd:''}}),helpers).next;
 assert.equal(paused.businessStatus,'暫停');assert.equal(paused.businessStatusExplicit,true);assert.equal(paused.pauseStart,'2026-07-01');assert.equal(paused.pauseEnd,'');
 const normal=ops.applyClient(c,ops.clientPatch({business:{status:''}}),helpers);
 assert.deepEqual(normal.changes,[],'normal status on a normal client is no change');
 const working=ops.applyClient(c,ops.clientPatch({business:{status:'執行業務'}}),helpers).next;
 assert.equal(working.businessStatusExplicit,true);assert.equal(working.pauseStart,'2025-01-01','pause dates kept like the client form');
 const fee=ops.applyClient(c,ops.clientPatch({bookkeepingFee:'',filingMethod:'書審'}),helpers);
 assert.deepEqual(fee.changes,['申報方式','記帳費']);assert.equal(fee.next.bookkeepingFee,'');
});
check('client batch: one result list, stale and deleted rows stop the batch',()=>{
 const rows=[customer('c1'),customer('c2',{bookkeepingFee:2000})];
 const plan=ops.clientBatch({rows,baselines:copy(rows),ids:['c1','c2'],patch:ops.clientPatch({bookkeepingFee:'2000'}),...helpers});
 assert.deepEqual(plan.records.map(r=>r.id),['c1']);assert.deepEqual(plan.unchanged,['c2']);
 const stale=copy(rows);stale[1].note='舊資料';
 assert.throws(()=>ops.clientBatch({rows,baselines:stale,ids:['c1','c2'],patch:ops.clientPatch({bookkeepingFee:'1'}),...helpers}),/合成客戶 c2：資料已由其他視窗更新/);
 assert.throws(()=>ops.clientBatch({rows:[rows[0]],baselines:copy(rows),ids:['c2'],patch:ops.clientPatch({bookkeepingFee:'1'}),...helpers}),/已被刪除/);
});
check('bookkeeping entries for window.vatBulk246: skip not-applicable and unchanged rows',()=>{
 const pcs=[{id:'p::c1',clientId:'c1',fees:[{name:'記帳費',amount:1200}]},{id:'p::c2',clientId:'c2',fees:[{name:'記帳費',amount:2000}]},{id:'p::c3',clientId:'c3',notApplicable:true,fees:[]},{id:'p::c4',clientId:'c4',fees:[]}];
 const plan=ops.bookkeepingEntries(pcs,['c1','c2','c3'],2000);
 assert.deepEqual(plan.entries,[{pcId:'p::c1',value:'2000'}]);
 assert.deepEqual(plan.skipped.map(s=>s.reason),['本期記帳費已相同','本期不適用']);
 assert.deepEqual(ops.bookkeepingEntries(pcs,['c1','c4'],'').entries,[{pcId:'p::c1',value:''}],'blank removes an existing fee only');
});

/* Export: columns match the import template; rows import back through the app's own rowToClient. */
const slice=(from,to)=>{const start=source.indexOf(from);assert(start>=0,from);const end=source.indexOf(to,start);assert(end>start,to);return source.slice(start,end)};
check('client export round-trips through the app import mapping',()=>{
 const template=slice('function xlsxTemplate(){const headers=',';const rows=');
 const templateHeaders=JSON.parse(template.slice(template.indexOf('['),template.lastIndexOf(']')+1).replace(/'/g,'"'));
 const c=customer('x1',{name:'合成 <&> 客戶',code:'007',contacts:[1,2,3,4,5,6].map(i=>({name:'聯絡'+i,title:i===1?'小姐':'',contact:'TEST'+i})),businessStatus:'暫停',businessStatusExplicit:true,pauseStart:'2026-01-01',filingMethod:'簽證',note:'第一行\n第二行'});
 const table=ops.clientTable([c],{status:x=>x.businessStatus});
 assert.deepEqual(table.headers.slice(0,templateHeaders.length),templateHeaders,'same order as 下載 Excel 範本');
 assert.equal(table.headers.length,18+18,'six contacts widen the sheet');
 const ctx={};vm.createContext(ctx);
 vm.runInContext(['function normalizeShip','function normalizeAddressSource','function normalizeRecipientSource','function rowToClient'].map(name=>{const s=source.indexOf(name),e=source.indexOf('\n',s);return source.slice(s,e);}).join('\n')+';this.rowToClient=rowToClient;',ctx);
 const back=ctx.rowToClient(Object.fromEntries(table.headers.map((h,i)=>[h,String(table.rows[0][i])])));
 for(const key of ['name','code','filingMethod','note','businessStatus','pauseStart','address','courier'])assert.equal(back[key],c[key]||'',key);
 assert.equal(back.bookkeepingFee,1200);assert.equal(back.stickerCount,5);assert.equal(back.contacts.length,6);assert.equal(back.contacts[0].title,'小姐');
 assert.deepEqual(JSON.parse(JSON.stringify(back.shippingPreset)),c.shippingPreset);
 const files=ops.xlsxFiles(table),sheet=files.find(f=>f.name==='xl/worksheets/sheet1.xml').data;
 assert.equal(files.length,5);assert(sheet.includes('合成 &lt;&amp;&gt; 客戶'));assert(sheet.includes('<v>1200</v>'),'fee stays numeric');
 assert(sheet.includes('<t xml:space="preserve">007</t>'),'code keeps leading zeros as text');
 assert(!ops.xlsxFiles({headers:['a'],rows:[['x\u0001y']]})[4].data.includes('\u0001'),'control characters are dropped');
});

/* ---------- Contracts ---------- */
const lease0=leases.defaultLease();
const category=contracts.categoryFor('合成辦公室'),categories=[category];
const contract=(id,extra={})=>contracts.save({draft:{id,clientId:'synthetic-a',categoryId:category.id,title:'合成合約 '+id,startDate:'2026-01-01',endDate:'2026-10-31',
 closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',...extra},clients,categories,at:'2026-01-01T00:00:00.000Z'});
check('contract to-dos: complete due ones, reopen completed ones, refuse the rest',()=>{
 const due=contract('k1'),later1=contract('k2',{endDate:'2027-12-31'});
 const rows=[due,later1],data={rows,clients,categories};
 assert.equal(ops.taskEligible(due,'complete',data,'2026-10-01'),'');
 assert.match(ops.taskEligible(later1,'complete',data,'2026-10-01'),/尚未到提醒日/);
 const done=ops.contractTasks({rows,clients,categories,baselines:copy(rows),ids:['k1'],action:'complete',today:'2026-10-01',at:later});
 assert.equal(done[0].taskCompletedAt,later);assert.equal(done[0].revision,2);
 assert.throws(()=>ops.contractTasks({rows,clients,categories,baselines:copy(rows),ids:['k1','k2'],action:'complete',today:'2026-10-01',at:later}),/合成合約 k2：尚未到提醒日/);
 const reopened=ops.contractTasks({rows:done,clients,categories,baselines:copy(done),ids:['k1'],action:'reopen',today:'2026-10-01',at:'2026-10-03T00:00:00.000Z'});
 assert.equal(reopened[0].taskCompletedAt,'');
 const next=contracts.save({draft:{...copy(due),id:'k1-next',startDate:'2026-11-01',endDate:'2027-10-31'},clients,categories,at:'2026-01-01T00:00:00.000Z',previousContractId:'k1'});
 assert.match(ops.taskEligible(due,'complete',{rows:[due,next],clients,categories},'2026-10-01'),/已續約/);
 const stale=copy(rows);stale[0].revision=5;
 assert.throws(()=>ops.contractTasks({rows,clients,categories,baselines:stale,ids:['k1'],action:'complete',today:'2026-10-01',at:later}),/其他分頁更新/);
});
check('contract move: existing or new category, validated as a full save',()=>{
 const rows=[contract('m1'),contract('m2',{categoryId:'other'})];
 const plan=ops.contractMove({rows,clients,categories,baselines:copy(rows),ids:['m1','m2'],categoryId:'other',at:later});
 assert.deepEqual(plan.records.map(r=>r.id),['m1']);assert.deepEqual(plan.unchanged,['m2']);assert.equal(plan.records[0].categoryId,'other');assert.equal(plan.records[0].taskCompletedAt,'','schedule unchanged');
 const fresh=ops.contractMove({rows,clients,categories,baselines:copy(rows),ids:['m2'],categoryName:'合成倉庫',at:later});
 assert.equal(fresh.adds.length,1);assert.equal(fresh.records[0].categoryId,contracts.categoryFor('合成倉庫').id);
 assert.doesNotThrow(()=>contracts.validate({contracts:[rows[0],fresh.records[0]],contractCategories:[...categories,...fresh.adds],clients}));
 assert.throws(()=>ops.contractMove({rows,clients,categories,baselines:copy(rows),ids:['m1'],categoryId:'ct:none',at:later}),/有效的合約類別/);
});
check('category rename and merge: contracts move, old category goes, built-ins stay',()=>{
 const rows=[contract('g1'),contract('g2'),contract('g3',{categoryId:'other'})];
 const renamed=ops.categoryChange({rows,clients,categories,baselines:copy(rows),fromId:category.id,toName:'合成事務所',at:later});
 assert.equal(renamed.moved,2);assert.deepEqual(renamed.removes,[category.id]);assert.equal(renamed.adds[0].name,'合成事務所');
 const after=[...renamed.records,rows[2]],cats=[...renamed.adds];
 assert.doesNotThrow(()=>contracts.validate({contracts:after,contractCategories:cats,clients}));
 const merged=ops.categoryChange({rows,clients,categories,baselines:copy(rows),fromId:category.id,toId:'other',at:later});
 assert.deepEqual(merged.adds,[]);assert(merged.records.every(r=>r.categoryId==='other'));assert.equal(merged.target.name,'其他');
 const display=ops.categoryChange({rows,clients,categories:[{id:contracts.categoryFor('ab').id,name:'ab'}],baselines:copy(rows),fromId:contracts.categoryFor('ab').id,toName:'ＡＢ',at:later});
 assert.equal(display.records.length,0);assert.equal(display.updates[0].name,'ＡＢ');
 assert.throws(()=>ops.categoryChange({rows,clients,categories,baselines:copy(rows),fromId:'lease',toName:'x',at:later}),/內建類別/);
 assert.throws(()=>ops.categoryChange({rows,clients,categories,baselines:copy(rows.slice(1)),fromId:category.id,toName:'x',at:later}),/其他分頁更新/);
 assert.throws(()=>ops.categoryChange({rows,clients,categories,baselines:copy(rows),fromId:category.id,toName:'合成辦公室',at:later}),/相同/);
});
check('rent review: same match / missing / clear rules as the per-contract buttons',()=>{
 const steps=[{from:'2026-01-01',cents:3000000}];
 const leaseRow=contract('r1',{categoryId:'lease',rental:{kind:'company',name:'合成出租方',address:'',contact:''},lease:{...lease0,frequency:2,steps,rentMonths:[{key:'2026-02-01/2026-02-28',status:'issued',actual:2999900,basis:'net'}]}});
 const range={start:'2026-01-01',end:'2026-02-28'};
 const rows=ops.rentRowsInRange(leaseRow,[],range);
 assert.deepEqual(rows.map(r=>r.key),['2026-01-01/2026-01-31','2026-02-01/2026-02-28']);
 assert.deepEqual(ops.rentRowsInRange(leaseRow,[],{start:'2026-11-01',end:'2026-12-31'}),[],'outside the lease term');
 const match=ops.rentReview(leaseRow,rows.map(r=>r.key),'match',{start:range.start,end:range.end});
 assert.equal(match.count,1,'a month with an entered amount keeps it');
 assert.deepEqual(match.lease.rentMonths.map(r=>[r.status,r.actual]),[['issued',3000000],['issued',2999900]]);
 const missing=ops.rentReview(leaseRow,[rows[1].key],'missing',{start:range.start,end:range.end});
 assert.deepEqual(missing.lease.rentMonths,[{key:rows[1].key,status:'missing',actual:null,basis:'net'}]);assert.equal(missing.hadActual,true);
 assert.equal(ops.rentReview(leaseRow,[rows[1].key],'clear',{start:range.start,end:range.end}).lease.rentMonths,undefined);
 const noRent=contract('r2',{categoryId:'lease',lease:{...lease0,steps:[]}});
 assert.throws(()=>ops.rentReview(noRent,['2026-01-01/2026-01-31'],'match',range),/尚未設定租金/);
 assert.deepEqual(ops.rentRowsInRange(contract('r3',{rental:{kind:'individual',name:'',address:'',contact:''},lease:{...lease0,steps}}),[],range),[],'individual landlords use the withholding review');
 const invoice=contract('r4',{categoryId:'lease',lease:{...lease0,steps,rentInvoices:[{from:'2026-01',to:'2026-02',basis:'net',actual:null,number:''}]}});
 assert.equal(ops.rentReview(invoice,['2026-01-01/2026-01-31'],'match',range).count,0,'multi-month invoice rows are edited in the contract');
 const batch=ops.rentBatch({rows:[leaseRow,noRent],clients,categories,baselines:copy([leaseRow,noRent]),selection:[{contractId:'r1',key:rows[0].key}],kind:'match',rates:[],start:range.start,end:range.end,at:later});
 assert.equal(batch.months,1);assert.equal(batch.records[0].revision,2);assert.equal(batch.records[0].lease.rentMonths[0].actual,3000000);
 assert.doesNotThrow(()=>contracts.validate({contracts:batch.records,contractCategories:categories,clients}));
 const stale=copy([leaseRow]);stale[0].note='舊';
 assert.throws(()=>ops.rentBatch({rows:[leaseRow],clients,categories,baselines:stale,selection:[{contractId:'r1',key:rows[0].key}],kind:'match',rates:[],...range,at:later}),/其他分頁更新/);
});

/* ---------- Wiring ---------- */
check('modules are embedded after the engines they call',()=>{
 const embed=fs.readFileSync(path.join(root,'tools/embed-vat.py'),'utf8');
 const order=['cases-core.js','lease-core.js','contracts-core.js','cases-ui.js','contracts-ui.js','lease-ui.js','bulk-work-ui.js','batch-records247-core.js','batch-records247-ui.js'].map(name=>embed.indexOf("'"+name+"'"));
 assert(order.every(i=>i>0));assert.deepEqual(order.slice(-2),[...order.slice(-2)].sort((a,b)=>a-b));assert(order.at(-2)>Math.max(...order.slice(0,-2)));
 assert(embed.includes("'batch-records247.css'"));
 for(const id of ['caseBatchMenu247','clientBatchMenu247','contractBatchMenu247','window.vatBulk246.commitBulk','makeZip(ops.xlsxFiles'])assert(source.includes(id),id);
 assert(!/https?:\/\/(?!schemas\.openxmlformats\.org)[^"'\s]*/.test(fs.readFileSync(path.join(root,'vat/batch-records247-core.js'),'utf8')),'no network address besides the OOXML namespaces');
});

console.log('vat-batch-records247: '+count+' checks passed (synthetic data; not browser UI evidence)');
