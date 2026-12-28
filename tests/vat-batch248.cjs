'use strict';
// Synthetic-only checks for VAT 2.48: one withholding / 二代健保 slip allocated to several payments
// of one contract, and batch contract renewal mirroring the single 續約 path. Not browser UI evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'apps/vat-workbench.html'),'utf8');
const {createWithholdingAlloc248}=require('../vat/withholding-alloc248-core.js');
const {createContractRenew248}=require('../vat/contract-renew248-core.js');
const {createLeaseWithholding238}=require('../vat/lease-withholding-core.js');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const alloc=createWithholdingAlloc248(),renew=createContractRenew248(),withholding=createLeaseWithholding238();
const contracts=createContractsEngine220(),leases=createLeaseEngine224();
const copy=x=>JSON.parse(JSON.stringify(x));
let count=0;const check=(name,fn)=>{try{fn();count++;}catch(error){error.message=name+': '+error.message;throw error;}};

/* ---------- 1. One slip → several payments ---------- */
const pay=(id,date,amount,extra={})=>({id,date,amount,residency:'resident',nhiRule:'standard',taxActual:null,nhiActual:null,note:'',...extra});
// 3 months of rent at 30,000 (above both thresholds) and one at 15,000 (below both).
const rows=withholding.normalize([pay('p1','2026-01-05',3_000_000),pay('p2','2026-02-05',3_000_000),pay('p3','2026-03-05',3_000_000),pay('p4','2026-04-05',1_500_000)]);
// The per-row editor's write, copied from applyDoc: {...row,[docKey(part)]:{status,amount,date,reference}} then normalize.
const applyDoc=(list,id,part,proof)=>withholding.normalize(list.map(row=>row.id===id?{...row,[part==='tax'?'taxDocument':'nhiDocument']:proof}:row));

check('default allocation = each payment\'s expected amount for that slip type',()=>{
 assert.deepEqual(alloc.defaults(rows,['p1','p2','p3'],'tax'),[{id:'p1',amount:300_000},{id:'p2',amount:300_000},{id:'p3',amount:300_000}]);
 assert.deepEqual(alloc.defaults(rows,['p1','p4'],'nhi'),[{id:'p1',amount:63_300},{id:'p4',amount:0}]);
 for(const row of rows)for(const part of ['tax','nhi'])assert.equal(alloc.expected(row,part),withholding.calculate(row)[part]);
 assert.throws(()=>alloc.defaults(rows,['ghost'],'tax'),/不存在/);
 assert.throws(()=>alloc.expected(rows[0],'vat'),/單據種類/);
});
check('exact cent sum saves the same fields the single editor writes, one call for all rows',()=>{
 const result=alloc.plan({rows,part:'tax',total:900_000,date:'2026-04-10',reference:'SYNTHETIC-SLIP-Q1',
  allocations:alloc.defaults(rows,['p1','p2','p3'],'tax'),status:'checked'});
 let manual=rows;
 for(const id of ['p1','p2','p3'])manual=applyDoc(manual,id,'tax',{status:'checked',amount:300_000,date:'2026-04-10',reference:'SYNTHETIC-SLIP-Q1'});
 assert.deepEqual(result.rows,manual);
 assert.equal(result.count,3);assert.equal(result.replaced,0);
 assert.equal(result.rows[3].taxDocument,undefined,'unselected payment untouched');
 assert(result.rows.every(r=>!r.nhiDocument),'the other slip type is untouched');
 const record=contracts.save({draft:{id:'c-alloc',clientId:'synthetic-a',categoryId:'lease',title:'合成個人租約',startDate:'2026-01-01',endDate:'2026-12-31',closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',
  rental:{kind:'individual',name:'合成房東',address:'合成路 1 號',contact:''},leasePayments:result.rows},clients:[{id:'synthetic-a'}],categories:[],at:'2026-04-10T00:00:00.000Z'});
 assert.deepEqual(record.leasePayments,result.rows,'contract engine keeps the allocation as is');
 // Pending status, uneven split, both written exactly.
 const pending=alloc.plan({rows,part:'nhi',total:126_701,allocations:[{id:'p1',amount:63_400},{id:'p2',amount:63_301}],status:'pending'});
 assert.deepEqual([pending.rows[0].nhiDocument,pending.rows[1].nhiDocument],[{status:'pending',amount:63_400,date:'',reference:''},{status:'pending',amount:63_301,date:'',reference:''}]);
});
check('refusals: not exactly the slip total (one cent), zero rows, single row, duplicates, bad totals',()=>{
 const base={rows,part:'tax',total:900_000};
 assert.throws(()=>alloc.plan({...base,allocations:[{id:'p1',amount:300_000},{id:'p2',amount:300_000},{id:'p3',amount:299_999}]}),/不符，差 0\.01 元/);
 assert.throws(()=>alloc.plan({...base,total:900_001,allocations:alloc.defaults(rows,['p1','p2','p3'],'tax')}),/不符/);
 assert.throws(()=>alloc.plan({...base,allocations:[{id:'p1',amount:900_000},{id:'p4',amount:0}]}),/為 0/);
 assert.throws(()=>alloc.plan({...base,allocations:[{id:'p1',amount:900_000}]}),/至少需要兩筆/);
 assert.throws(()=>alloc.plan({...base,allocations:[{id:'p1',amount:450_000},{id:'p1',amount:450_000}]}),/重複/);
 assert.throws(()=>alloc.plan({...base,allocations:[{id:'p1',amount:450_000},{id:'ghost',amount:450_000}]}),/不存在/);
 assert.throws(()=>alloc.plan({...base,allocations:[{id:'p1',amount:450_000.5},{id:'p2',amount:449_999.5}]}),/金額無效/);
 for(const total of [0,-1,1.5,null])assert.throws(()=>alloc.plan({...base,total,allocations:alloc.defaults(rows,['p1','p2','p3'],'tax')}),/單據總額/);
 assert.throws(()=>alloc.plan({...base,status:'missing',allocations:alloc.defaults(rows,['p1','p2','p3'],'tax')}),/狀態/);
 assert.throws(()=>alloc.plan({...base,date:'2026-02-30',allocations:alloc.defaults(rows,['p1','p2','p3'],'tax')}),/單據格式無效/);
 assert.throws(()=>alloc.plan({...base,reference:'x'.repeat(121),allocations:alloc.defaults(rows,['p1','p2','p3'],'tax')}),/單據格式無效/);
});
check('rows that already have that slip type are refused unless replace is chosen',()=>{
 const documented=applyDoc(rows,'p2','tax',{status:'missing',amount:null,date:'',reference:''});
 const allocations=alloc.defaults(documented,['p1','p2','p3'],'tax');
 assert.throws(()=>alloc.plan({rows:documented,part:'tax',total:900_000,allocations}),/已有租賃所得扣繳單據紀錄/);
 const result=alloc.plan({rows:documented,part:'tax',total:900_000,allocations,replace:true});
 assert.equal(result.replaced,1);assert.equal(result.rows[1].taxDocument.status,'checked');assert.equal(result.rows[1].taxDocument.amount,300_000);
 // A document of the OTHER type does not block.
 const nhiOnly=applyDoc(rows,'p2','nhi',{status:'checked',amount:63_300,date:'',reference:'SYNTHETIC-NHI'});
 assert.doesNotThrow(()=>alloc.plan({rows:nhiOnly,part:'tax',total:900_000,allocations}));
 assert.equal(alloc.hasDocument(documented[1],'tax'),true);assert.equal(alloc.hasDocument(documented[1],'nhi'),false);
});
check('difference and settle: shown in cents, settled onto one row, never below zero',()=>{
 const defaults=alloc.defaults(rows,['p1','p2','p3'],'tax');
 assert.equal(alloc.difference(900_100,defaults),100);assert.equal(alloc.difference(900_000,defaults),0);
 assert.equal(alloc.difference(null,defaults),null);assert.equal(alloc.difference(900_000,[{id:'p1',amount:-1}]),null);
 const settled=alloc.settleDifference(900_100,defaults);
 assert.deepEqual(settled.map(x=>x.amount),[300_000,300_000,300_100]);assert.equal(alloc.difference(900_100,settled),0);
 assert.deepEqual(defaults.map(x=>x.amount),[300_000,300_000,300_000],'input not mutated');
 assert.deepEqual(alloc.settleDifference(899_900,defaults,0).map(x=>x.amount),[299_900,300_000,300_000]);
 assert.throws(()=>alloc.settleDifference(100,defaults),/差額大於/);
});

/* ---------- 2. Batch renewal ---------- */
const clients=[{id:'synthetic-a',name:'合成測試客戶甲'},{id:'synthetic-b',name:'合成測試客戶乙'}],categories=[];
const at0='2025-01-01T00:00:00.000Z',at='2026-10-31T01:00:00.000Z';
const lease=(steps,extra={})=>({...leases.defaultLease(),frequency:2,rentBasis:'gross',deposit:6_000_000,steps,...extra});
const make=(id,extra={})=>contracts.save({draft:{id,clientId:'synthetic-a',categoryId:'lease',title:'合成租約 '+id,startDate:'2025-12-01',endDate:'2026-11-30',
 closed:false,reminderEnabled:true,leadMonths:2,task:'確認續約或結案',note:'合成備註（不帶入）',rental:{kind:'company',name:'合成出租方',address:'合成地址',contact:'合成聯絡'},
 lease:lease([{from:'2025-12-01',cents:3_000_000}]),...extra},clients,categories,at:at0});
const owned=contracts.save({draft:{id:'own',clientId:'synthetic-a',categoryId:'lease',title:'合成自有',startDate:'',endDate:'',closed:false,reminderEnabled:false,leadMonths:1,task:'',note:'',rental:{kind:'owned',name:'',address:'合成據點',contact:''}},clients,categories,at:at0});
const data=[make('a'),make('half',{startDate:'2026-06-01',endDate:'2026-11-30',lease:lease([{from:'2026-06-01',cents:2_000_000}])}),
 make('steps',{lease:lease([{from:'2025-12-01',cents:3_000_000},{from:'2026-06-01',cents:3_200_000}])}),
 make('grouped',{rental:{kind:'company',name:'',address:'',contact:''},lease:lease([{from:'2025-12-01',cents:3_000_000}],{rentInvoices:[{from:'2025-12',to:'2026-11',basis:'gross',actual:null,number:''}]})}),
 make('split',{rental:{kind:'individual',name:'合成房東',address:'合成路',contact:''},rentInstallments:2,lease:lease([{from:'2025-12-01',cents:3_000_000}])}),
 make('plain',{clientId:'synthetic-b',lease:undefined,rental:undefined,categoryId:'other',startDate:'2026-01-01',endDate:'2026-12-31'}),
 make('gone',{clientId:'synthetic-b'}),owned];
const dataGone=copy(data);
const ctx={rows:data,clients,categories};
check('skip reasons mirror the 續約 button guards plus inputs a shared default cannot infer',()=>{
 const reasons=Object.fromEntries(data.map(r=>[r.id,renew.skipReason(r,ctx)]));
 assert.equal(reasons.a,'');assert.equal(reasons.half,'');assert.equal(reasons.plain,'');assert.equal(reasons.gone,'');
 assert.match(reasons.own,/自有/);assert.match(reasons.steps,/調租/);assert.match(reasons.grouped,/多月一次開立發票/);assert.match(reasons.split,/多次給付/);
 assert.match(renew.skipReason(data[0],{...ctx,clients:[clients[1]]}),/客戶已移除/);
 assert.match(renew.skipReason({...data[0],categoryId:'ct:ghost'},ctx),/類別/);
 assert.match(renew.skipReason({...data[0],previousContractId:'ghost'},ctx),/上期連結/);
 const next={...data[0],id:'a-next',previousContractId:'a',startDate:'2026-12-01',endDate:'2027-11-30'};
 assert.match(renew.skipReason(data[0],{...ctx,rows:[...data,next]}),/已續約/);
 assert.match(renew.skipReason({...data[0],endDate:'9999-12-31'},ctx),/到期日無效/);
});
check('default term: same length (years, months, days) or 1/2/3 years; rent = last step',()=>{
 assert.deepEqual(renew.termLength(data[0]),{years:1});assert.equal(renew.defaultEnd(data[0]),'2027-11-30');
 assert.deepEqual(renew.termLength(data[1]),{months:6});assert.equal(renew.defaultEnd(data[1]),'2027-05-31');
 assert.equal(renew.defaultEnd(data[1],'2'),'2028-11-30');assert.equal(renew.defaultEnd(data[1],'1'),contracts.termEnd('2026-12-01',1));
 const odd={...data[0],startDate:'2026-11-01',endDate:'2026-11-30'};assert.deepEqual(renew.termLength(odd),{months:1});
 const days={...data[0],startDate:'2026-11-10',endDate:'2026-11-30'};assert.deepEqual(renew.termLength(days),{days:20});assert.equal(renew.defaultEnd(days),'2026-12-21');
 const noStart={...data[0],startDate:''};assert.equal(renew.termLength(noStart),null);assert.equal(renew.defaultEnd(noStart),'2027-11-30');
 assert.equal(renew.lengthLabel({years:1}),'1 年');assert.equal(renew.lengthLabel({months:6}),'6 個月');assert.equal(renew.lengthLabel({days:20}),'21 天');
 assert.equal(renew.defaultRent(data[0]),3_000_000);assert.equal(renew.defaultRent(data[5]),null);
});
check('draft equals the single renewal dialog draft with unchanged inputs',()=>{
 const draft=renew.buildDraft(data[0],{id:'new-a',endDate:'2027-11-30'});
 // What openContract220(null,source) + commit('save') build: renewalLease, steps reset, opening rent and deposit re-read from the prefilled text.
 const start='2026-12-01',costs=contracts.renewalLease(data[0],start);
 const expected=leases.updateDeposit(leases.updateOpeningRent({...costs,steps:[]},start,leases.format(costs.steps[0].cents),costs.rentBasis),start,leases.format(costs.deposit));
 assert.deepEqual(draft,{id:'new-a',title:data[0].title,clientId:'synthetic-a',categoryId:'lease',startDate:start,endDate:'2027-11-30',leadMonths:2,reminderEnabled:true,
  task:'確認續約或結案',closed:false,note:'',rentInstallments:1,rentPaidThrough:'',rental:{kind:'company',name:'合成出租方',address:'合成地址',contact:'合成聯絡'},lease:expected});
 assert.deepEqual(draft.lease.steps,[{from:start,cents:3_000_000}]);assert.equal(draft.lease.deposit,6_000_000);assert.equal(draft.lease.rentBasis,'gross');
 assert.deepEqual(renew.buildDraft(data[0],{id:'x',endDate:'2027-11-30',rentText:'32000.5'}).lease.steps,[{from:start,cents:3_200_050}]);
 const plain=renew.buildDraft(data[5],{id:'y',endDate:'2027-12-31',rentText:''});
 assert.equal(plain.lease,undefined);assert.deepEqual(plain.rental,{kind:'company',name:'',address:'',contact:''});
});
check('plan: one record per pick, linked to its previous term, previous becomes 已續約',()=>{
 const items=[{sourceId:'a',id:'new-a',endDate:'2027-11-30'},{sourceId:'plain',id:'new-plain',endDate:'2027-12-31',rentText:''},{sourceId:'half',id:'new-half',endDate:'2027-05-31',rentText:'21000'}];
 const records=renew.plan({rows:data,clients,categories,baselines:copy(data),items,at});
 assert.deepEqual(records.map(r=>[r.id,r.previousContractId,r.startDate,r.endDate,r.revision,r.createdAt,r.taskCompletedAt]),[
  ['new-a','a','2026-12-01','2027-11-30',1,at,''],['new-plain','plain','2027-01-01','2027-12-31',1,at,''],['new-half','half','2026-12-01','2027-05-31',1,at,'']]);
 assert.deepEqual(records[2].lease.steps,[{from:'2026-12-01',cents:2_100_000}]);
 assert.equal(records[0].note,'');assert.equal(records[1].lease,undefined);
 // Same record the single path saves (contracts.save with previousContractId = source id).
 assert.deepEqual(records[0],contracts.save({draft:renew.buildDraft(data[0],items[0]),clients,categories,at,previousContractId:'a'}));
 const all=[...data,...records];
 assert.doesNotThrow(()=>contracts.validate({contracts:all,contractCategories:[],clients}));
 const successors=contracts.successors(all);
 for(const id of ['a','plain','half']){assert.equal(contracts.status(data.find(r=>r.id===id),'2026-10-31',successors.has(id)),'renewed');assert.equal(contracts.isDue(data.find(r=>r.id===id),'2026-10-31',true),false);}
 assert.equal(contracts.isDue(records[0],'2026-10-31'),false,'new term reminder is not yet due');
 assert.equal(contracts.reminderDate(records[0].endDate,records[0].leadMonths),'2027-09-30');
});
check('plan refuses the whole batch on any stale, renewed, skipped, duplicate or invalid row',()=>{
 const good={sourceId:'a',id:'n1',endDate:'2027-11-30'};
 const run=(items,extra={})=>()=>renew.plan({rows:data,clients,categories,baselines:copy(data),items,at,...extra});
 assert.throws(run([]),/至少勾選/);
 assert.throws(run([good,{sourceId:'steps',id:'n2',endDate:'2027-11-30'}]),/合成租約 steps：上期有調租/);
 assert.throws(run([good,{sourceId:'a',id:'n2',endDate:'2027-11-30'}]),/重複續約/);
 assert.throws(run([good,{sourceId:'half',id:'n1',endDate:'2027-05-31'}]),/編號已存在/);
 assert.throws(run([{...good,id:'a'}]),/編號已存在/);
 assert.throws(run([{...good,endDate:'2026-11-01'}]),/到期日不可早於開始日期/);
 assert.throws(run([{...good,endDate:''}]),/新約到期日/);
 assert.throws(run([{...good,rentText:'abc'}]),/月租/);
 const stale=copy(data);stale[0].revision=99;
 assert.throws(run([good],{baselines:stale}),/其他分頁更新/);
 assert.throws(run([good],{rows:[...data,{...data[0],id:'a-next',previousContractId:'a',startDate:'2026-12-01',endDate:'2027-11-30'}]}),/已續約/);
 assert.throws(run([{sourceId:'gone',id:'n3',endDate:'2027-11-30'}],{rows:dataGone.filter(r=>r.id!=='gone')}),/已被刪除/);
});
check('embed wiring: new modules before ui-refresh247, menu item and allocation hook present',()=>{
 const embed=fs.readFileSync(path.join(root,'tools/embed-vat.py'),'utf8');
 for(const list of [embed.match(/parts=\[[^\]]+\]/)[0],embed.match(/css='\\n'\.join[^\]]+\]/)[0]]){
  const names=[...list.matchAll(/'([\w.-]+\.(?:js|css))'/g)].map(m=>m[1]);
  assert(/^ui-refresh247\./.test(names.at(-1)),'ui-refresh247 stays last');
 }
 for(const name of ['withholding-alloc248-core.js','withholding-alloc248.js','contract-renew248-core.js','contract-renew248.js','batch248.css'])assert(embed.includes("'"+name+"'"),name);
 for(const text of ['createWithholdingAlloc248','createContractRenew248','contractRenewBatch248','leaseAlloc248','host248'])assert(source.includes(text),text);
 for(const name of ['withholding-alloc248-core.js','withholding-alloc248.js','contract-renew248-core.js','contract-renew248.js','batch248.css'])
  assert(!/https?:\/\//.test(fs.readFileSync(path.join(root,'vat',name),'utf8')),name+' has no network address');
});
console.log('vat-batch248: '+count+' checks passed (synthetic data; not browser UI evidence)');
