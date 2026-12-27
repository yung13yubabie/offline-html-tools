'use strict';
// Synthetic-only checks for VAT 2.47 batch gaps and orphan references: pure planners against the real case/contract engines.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'apps/vat-workbench.html'),'utf8');
const {createVATBatchMisc247}=require('../vat/batch-misc247-core.js');
const {createCasesEngine219}=require('../vat/cases-core.js');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const core=createVATBatchMisc247(),cases=createCasesEngine219(),contracts=createContractsEngine220(),leases=createLeaseEngine224();
const copy=x=>JSON.parse(JSON.stringify(x));
let count=0,serial=0;const check=(name,fn)=>{fn();count++;};
const makeId=prefix=>prefix+'-'+(++serial);
const at='2026-05-02T00:00:00.000Z',clients=[{id:'synthetic-a',name:'合成測試客戶甲'},{id:'synthetic-b',name:'合成測試客戶乙'}];

check('expiry groups keep list order per customer and reject stale lists',()=>{
 const rows=[{id:'c1',clientId:'synthetic-a'},{id:'c2',clientId:'synthetic-b'},{id:'c3',clientId:'synthetic-a'}];
 assert.deepEqual(core.groupExpiry(rows,['c3','c2','c1']).map(g=>[g.clientId,g.records.map(r=>r.id)]),[['synthetic-a',['c1','c3']],['synthetic-b',['c2']]]);
 assert.throws(()=>core.groupExpiry(rows,[]),/至少勾選/);
 assert.throws(()=>core.groupExpiry(rows,['c1','gone']),/已變更/);
});

// Reminder fixtures built with the real engines, exactly as the single paths would store them.
const category=contracts.categoryFor('合成場地'),contractCategories=[category];
const contract=contracts.save({draft:{id:'contract-1',clientId:'synthetic-a',categoryId:category.id,title:'合成合約',startDate:'2026-01-01',endDate:'2026-05-31',
 closed:false,reminderEnabled:true,leadMonths:'1',task:'合成續約',note:'',lease:{...leases.defaultLease(),steps:[{from:'2026-01-01',cents:1000000},{from:'2026-05-20',cents:1100000}]}},
 clients,categories:contractCategories,at:'2026-01-01T00:00:00.000Z'});
const caseRow=cases.planSave({draft:{id:'case-1',clientId:'synthetic-b',title:'合成案件',startDate:'2026-05-01',reminderEnabled:true,reminderDate:'2026-05-01',reminderTime:'09:00'},clients,at:'2026-05-01T00:00:00.000Z'});
const note={id:'note-1',clientId:'synthetic-a',date:'2026-05-01',time:'09:00',content:'合成記事',reminderEnabled:true,reminderDate:'2026-05-01',reminderTime:'09:00',reminderCompletedAt:'',createdAt:at,updatedAt:at};
const data=()=>copy({calendarNotes:[note],cases:[caseRow],clients,contracts:[contract],contractCategories});
const rise=leases.rentChanges(contract.lease)[0];
const plan=(items,d=data())=>core.planReminderAcks({items,data:d,caseEngine:cases,contractEngine:contracts,at,today:'2026-05-02',makeId});

check('acknowledge calendar, case, contract and rent reminders together',()=>{
 assert(contracts.isDue(contract,'2026-05-02'));assert(contracts.rentReminderDue(contract,rise,'2026-05-02'));
 const result=plan([{kind:'calendar',id:'note-1',baseline:note},{kind:'case',id:'case-1',baseline:caseRow},
  {kind:'contract',id:'contract-1',baseline:contract},{kind:'rent',id:'contract-1',date:rise.date,baseline:contract}]);
 assert.deepEqual(result.counts,{calendar:1,case:1,contract:1,rent:1});
 const by=store=>result.puts.filter(p=>p.store===store).map(p=>p.value);
 assert.equal(by('calendarNotes')[0].reminderCompletedAt,at);
 const [done]=by('completed');assert.equal(done.type,'記事提醒');assert.equal(done.clientName,'合成測試客戶甲');assert.equal(done.periodLabel,'日曆記事');assert.equal(done.result,'合成記事');
 assert.equal(by('cases')[0].reminderCompletedAt,at);assert.equal(by('cases')[0].revision,caseRow.revision+1);
 const [saved]=by('contracts');assert.equal(by('contracts').length,1,'one write per contract');
 assert.equal(saved.taskCompletedAt,at);assert.equal(saved.revision,contract.revision+2,'two actions on one contract chain like two saves');
 assert.equal(saved.lease.steps.find(s=>s.from===rise.date).reminderDoneAt,at);
 contracts.validate({contracts:[saved],clients,contractCategories});
});
check('a stale or repeated reminder aborts the whole plan',()=>{
 assert.throws(()=>plan([{kind:'calendar',id:'note-1',baseline:{...note,content:'舊'}}]),/其他分頁/);
 assert.throws(()=>plan([{kind:'calendar',id:'note-1',baseline:note},{kind:'calendar',id:'note-1',baseline:note}]),/重複/);
 assert.throws(()=>plan([{kind:'case',id:'case-1',baseline:{...caseRow,title:'舊'}}]),/其他分頁/);
 assert.throws(()=>plan([{kind:'contract',id:'contract-1',baseline:{...contract,revision:9}}]),/其他分頁/);
 const renewed=data();renewed.contracts.push({...contract,id:'contract-2',previousContractId:'contract-1',startDate:'2026-06-01',endDate:'2027-05-31'});
 assert.throws(()=>plan([{kind:'contract',id:'contract-1',baseline:contract}],renewed),/已續約/);
 assert.throws(()=>plan([]),/至少勾選/);assert.throws(()=>plan([{kind:'template',id:'x'}]),/類型無效/);
 const finished={...note,reminderCompletedAt:at},d=data();d.calendarNotes=[finished];
 assert.throws(()=>plan([{kind:'calendar',id:'note-1',baseline:finished}],d),/已完成/);
});

check('calendar note delete writes one history entry per note',()=>{
 const other={...note,id:'note-2',content:'第二筆'};
 const ops=core.planNoteDelete([note,other],['note-1','note-2','note-1'],new Map([[note.id,note],[other.id,other]]),at,makeId);
 assert.equal(ops.length,4);
 assert.deepEqual(ops.filter(o=>o.action==='delete').map(o=>o.id),['note-1','note-2']);
 const history=ops.filter(o=>o.store==='calendarHistory').map(o=>o.value);
 assert(history.every(h=>h.action==='刪除'&&h.after===null&&h.at===at));assert.equal(history[1].before.content,'第二筆');
 assert.throws(()=>core.planNoteDelete([note],['note-1'],new Map([[note.id,{...note,content:'改'}]]),at,makeId),/其他分頁/);
 assert.throws(()=>core.planNoteDelete([note],['gone'],null,at,makeId),/其他分頁/);
});
check('task delete keeps accounting source items',()=>{
 assert.deepEqual(core.planTaskDelete([{kind:'manual',itemId:'t1'},{kind:'missing',itemId:'m1'},null,{kind:'manual',itemId:'t1'}]),{ids:['t1'],skipped:2});
});

check('receipt status removal moves records to the chosen or 未收到-type status',()=>{
 const old=[{id:'s1',name:'未收到'},{id:'s2',name:'部分收到'},{id:'s3',name:'已收到',complete:true},{id:'s4',name:'退件'}];
 const kept=old.filter(s=>s.id!=='s4'&&s.id!=='s1');
 assert.equal(core.defaultReceiptTarget(old).id,'s1');
 assert.equal(core.defaultReceiptTarget(kept).id,'s2','first open status when 未收到 is gone');
 assert.equal(core.defaultReceiptTarget([{id:'x',name:'已收到',complete:true}]).id,'x');
 assert.equal(core.defaultReceiptTarget([]),null);
 const moves=core.receiptMoves(['s4','s1'],new Map([['s4','s3'],['s1','s4']]),kept,old);
 assert.deepEqual(moves.get('s4'),{from:'s4',fromName:'退件',to:'s3',toName:'已收到'});
 assert.equal(moves.get('s1').to,'s2','a target that was also removed falls back');
 assert.equal(core.receiptMoves(['s4'],new Map([['s4','']]),kept,old).get('s4').to,'','explicit clear');
 const pc={id:'2026-1::synthetic-a',receiptStatusId:'s4',receiptStatusText:'',receiptStatusHistory:[{id:'h0'}]};
 const next=core.applyReceiptMove(pc,moves.get('s4'),at,'h1');
 assert.equal(next.receiptStatusId,'s3');assert.equal(next.updatedAt,at);
 assert.deepEqual(next.receiptStatusHistory.at(-1),{id:'h1',oldStatus:'退件',newStatus:'已收到',changedAt:at});
 assert.equal(pc.receiptStatusHistory.length,1,'input untouched');
 assert.equal(core.applyReceiptMove({receiptStatusId:'s4'},{from:'s4',fromName:'退件',to:'',toName:''},at,'h2').receiptStatusHistory[0].newStatus,'未設定');
});

check('law years list newest first and protect the newest and edited year',()=>{
 const rows=core.lawYears([{id:'2024',year:2024,interest:1.5},{id:'2026',year:2026,interest:1.7},{id:'2025',year:'2025',interest:1.6},{id:'bad',year:'x'}],2025);
 assert.deepEqual(rows.map(r=>[r.year,r.latest,r.current,r.deletable]),[[2026,true,false,false],[2025,false,true,false],[2024,false,false,true]]);
 assert.deepEqual(core.lawYears([],2026),[]);
});

check('client delete prunes office members and recipients, blocks on tasks and sole members',()=>{
 const office=[{id:'o1',title:'合成交辦',revision:3,members:[{clientId:'synthetic-a',status:'pending',steps:[]},{clientId:'synthetic-c',status:'done',steps:[]}],updatedAt:'x'},
  {id:'o2',title:'只有甲',revision:1,members:[{clientId:'synthetic-a',status:'pending',steps:[]}]}];
 const templates=[{id:'t1',recipientIds:['synthetic-c','synthetic-a']},{id:'t2',recipientIds:null},{id:'t3'}],types=[{id:'n1',recipientIds:['synthetic-c']}];
 const base={deleted:new Set(['synthetic-c']),survivors:new Set(['synthetic-a']),officeRequests:office,templates,notificationTypes:types,workTasks:[],at};
 const plan=core.planClientDelete(base);
 assert.deepEqual(plan.blocked,[]);assert.equal(plan.office,1);assert.equal(plan.recipients,2);
 const o1=plan.puts.find(p=>p.value.id==='o1').value;assert.equal(o1.revision,4);assert.deepEqual(o1.members.map(m=>m.clientId),['synthetic-a']);assert.equal(o1.updatedAt,at);
 assert.deepEqual(plan.puts.find(p=>p.value.id==='t1').value.recipientIds,['synthetic-a']);
 assert.deepEqual(plan.puts.find(p=>p.store==='notificationTypes').value.recipientIds,[],'an emptied list still means nobody, as before');
 assert.equal(office[0].members.length,2,'input untouched');
 assert.match(core.planClientDelete({...base,workTasks:[{id:'w1',clientId:'synthetic-c',note:'合成備註'}]}).blocked[0],/1 筆其他待辦/);
 assert.match(core.planClientDelete({...base,deleted:new Set(['synthetic-a']),survivors:new Set(['synthetic-c'])}).blocked.join(),/只有甲/);
 assert.equal(core.planClientDelete({...base,survivors:new Set(['synthetic-c'])}).puts.length,0,'a client written back in the same batch is not gone');
});
check('import report names dangling client references without rejecting',()=>{
 const report=core.danglingRefs({officeRequests:[{id:'o1',title:'交辦',members:[{clientId:'synthetic-a'},{clientId:'ghost'}]}],templates:[{id:'t1',recipientIds:['ghost']}],
  notificationTypes:[{id:'n1',recipientIds:null}],workTasks:[{id:'w1',clientId:'ghost'},{id:'w2',clientId:''},{id:'w3',clientId:'synthetic-a'}]},new Set(['synthetic-a']));
 assert.deepEqual(report.office,[{id:'o1',title:'交辦',clientIds:['ghost']}]);assert.equal(report.recipients.length,1);assert.deepEqual(report.workTasks.map(t=>t.id),['w1']);
 assert.match(core.danglingText(report),/事務所交辦 1 筆.*通知類型或模板 1 個.*其他待辦 1 筆.*仍可匯入/);
 assert.equal(core.danglingText(core.danglingRefs({},new Set())),'');
});
check('workTasks backup shape: strict types, tolerant of missing fields',()=>{
 core.validateWorkTasks(undefined);core.validateWorkTasks([]);
 core.validateWorkTasks([{id:'old'},{id:'w',status:'done',periodId:'',clientId:'synthetic-a',taskPlan:{date:'2026-01-01',reminderEnabled:false},note:null}]);
 for(const [bad,pattern] of [[{status:1},/狀態/],[{status:'open'},/狀態/],[{periodId:5},/期別/],[{clientId:{}},/客戶/],[{taskPlan:null},/日曆安排/],
  [{taskPlan:[]},/日曆安排/],[{taskPlan:{date:20260101}},/日曆安排/],[{taskPlan:{reminderEnabled:'yes'}},/提醒/],[{name:3},/名稱/]])
  assert.throws(()=>core.validateWorkTasks([{id:'w',...bad}]),pattern);
 assert.throws(()=>core.validateWorkTasks({}),/格式錯誤/);
});

check('standalone HTML embeds the 2.47 modules and the shared expiry text',()=>{
 assert(html.includes('function createVATBatchMisc247()'));assert(html.includes('function expiryNoticeText242('));
 assert(html.includes('某功能區塊（含整期工作紀錄）'));assert(html.includes('.picker247'));
 assert(html.indexOf('function createVATBatchMisc247()')>html.indexOf('function createVATBatchOps246()'),'loaded after the 2.46 batch modules');
 assert(!/<script[^>]+src=/i.test(html)&&!/<link[^>]+href=["']https?:/i.test(html),'still offline single-file');
});

console.log(`PASS VAT 2.47 batch gaps and orphan references (${count} checks)`);
