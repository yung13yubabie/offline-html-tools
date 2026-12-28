'use strict';
// Synthetic-only checks for VAT 2.48 inner-level batches: rent payment ticks for one month across
// contracts, office step ticks and the 每月第 N 日 helper. Not browser UI evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'apps/vat-workbench.html'),'utf8');
const {createInnerBatch248}=require('../vat/inner-batch248-core.js');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const {createLeaseWithholding238}=require('../vat/lease-withholding-core.js');
const inner=createInnerBatch248(),contracts=createContractsEngine220(),leases=createLeaseEngine224(),withholding=createLeaseWithholding238();
const copy=x=>JSON.parse(JSON.stringify(x));
let count=0;const check=(name,fn)=>{try{fn();count++;}catch(error){error.message=name+': '+error.message;throw error;}};

const clients=[{id:'synthetic-a'},{id:'synthetic-b'}],categories=[],at='2026-01-01T00:00:00.000Z',later='2026-10-31T09:00:00.000Z',today='2026-10-31';
const save=(id,extra)=>contracts.save({draft:{id,clientId:'synthetic-a',categoryId:'lease',title:'合成內層 '+id,startDate:'2026-01-01',endDate:'2026-12-31',closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:'',
 rental:{kind:'company',name:'合成出租方',address:'合成地址（非真實）',contact:''},lease:{...leases.defaultLease(),steps:[{from:'2026-01-01',cents:3_000_000}]},...extra},clients,categories,at});
const pay=(id,date,amount,extra={})=>({id,date,amount,residency:'resident',nhiRule:'standard',taxActual:null,nhiActual:null,note:'',...extra});
const company=save('company');
const companyPaid=save('company-paid',{rentPaidThrough:'2026-10'});
const person=save('person',{rental:{kind:'individual',name:'合成房東',address:'合成路 1 號',contact:''},leasePayments:[pay('p9','2026-09-05',3_000_000,{residency:'nonresident',coverageMonths:['2026-09']})]});
const personDone=save('person-done',{rental:{kind:'individual',name:'合成房東乙',address:'',contact:''},leasePayments:[pay('p10','2026-10-03',3_000_000,{coverageMonths:['2026-10']})]});
const personSplit=save('person-split',{rental:{kind:'individual',name:'合成房東丙',address:'',contact:''},rentInstallments:2});
const personLegacy=save('person-legacy',{rental:{kind:'individual',name:'合成房東丁',address:'',contact:''},leasePayments:[pay('p11','2026-10-07',3_000_000)]});
const owned=save('owned',{rental:{kind:'owned',name:'',contact:'',address:'合成自有'},reminderEnabled:false,lease:undefined,ownedRent244:{enabled:true,rows:[{month:'2026-10',due:2_000_000,paid:null},{month:'2026-11',due:null,paid:null}]}});
const closed=save('closed',{closed:true});
const other=save('other',{categoryId:'other',lease:undefined,rental:undefined});
const all=[company,companyPaid,person,personDone,personSplit,personLegacy,owned,closed,other];
const options={rates:[],today,clients,categories};

check('classification per contract kind',()=>{
 assert.deepEqual(all.map(inner.kindOf),['paid','paid','individual','individual','individual','individual','owned','paid','']);
 const view=inner.overview(all,'2026-10',options);
 assert.deepEqual(view.individual.map(x=>x.record.id),['person']);
 assert.deepEqual(view.paid.map(x=>x.record.id),['company']);
 assert.deepEqual(view.owned.map(x=>x.record.id),['owned']);
 assert.deepEqual(view.done.map(x=>x.record.id).sort(),['company-paid','person-done']);
 const reasons=Object.fromEntries(view.skipped.map(x=>[x.record.id,x.reason]));
 assert.match(reasons['person-split'],/多次給付/);
 assert.match(reasons['person-legacy'],/未指定租金月份/);
 assert.match(reasons.closed,/結案/);
 assert.equal(inner.overview(all,'2027-01',options).paid.length,0,'outside every term');
});
check('individual defaults copy the latest payment payee, planned rent from the lease engine',()=>{
 const row=inner.inspect(person,'2026-10',options);
 assert.equal(row.rent,3_000_000);assert.equal(row.residency,'nonresident');assert.equal(row.source,'last');
 assert.equal(inner.inspect(personSplit,'2026-10',options).rent,3_000_000);
 assert.equal(inner.payee({}).residency,'resident');
});
check('paid-through shows how many months a tick covers',()=>{
 const row=inner.inspect(company,'2026-10',options);
 assert.equal(row.from,'2026-01');assert.equal(row.months,10);
 const next=inner.inspect(save('c2',{rentPaidThrough:'2026-08'}),'2026-10',options);
 assert.equal(next.from,'2026-09');assert.equal(next.months,2);
});
check('one plan writes every kind like the single save path',()=>{
 const items=[{contractId:'person',kind:'individual',amount:3_000_000,residency:'nonresident',nhiRule:'standard',paymentId:'leasepay-new'},
  {contractId:'company',kind:'paid'},{contractId:'owned',kind:'owned',amount:2_000_000}];
 const records=inner.plan({rows:all,clients,categories,baselines:copy(all),month:'2026-10',date:'2026-10-05',items,at:later,today});
 const byId=Object.fromEntries(records.map(r=>[r.id,r]));
 assert.equal(records.length,3);
 for(const r of records){assert.equal(r.revision,2);assert.equal(r.updatedAt,later);}
 const added=byId.person.leasePayments.find(p=>p.id==='leasepay-new');
 // leasePlanApply242: {id,date,amount,residency,nhiRule,taxActual:null,nhiActual:null,note:'',coverageMonths:[month]} then normalize.
 assert.deepEqual(added,withholding.normalize([{id:'leasepay-new',date:'2026-10-05',amount:3_000_000,residency:'nonresident',nhiRule:'standard',taxActual:null,nhiActual:null,note:'',coverageMonths:['2026-10']}])[0]);
 assert.equal(byId.person.leasePayments.length,2);
 assert.equal(byId.company.rentPaidThrough,'2026-10');
 assert.deepEqual(byId.owned.ownedRent244.rows[0],{month:'2026-10',due:2_000_000,paid:2_000_000});
 assert.equal(byId.company.taskCompletedAt,company.taskCompletedAt,'no schedule change, to-do untouched');
 assert.deepEqual(byId.company.lease,company.lease);
 // The saved records validate like stored contracts.
 contracts.validate({contracts:[...all.filter(r=>!byId[r.id]),...records],contractCategories:[],clients,leaseRates:[]});
 // Same month again: now done, so a second plan refuses instead of duplicating.
 const view=inner.overview([...all.filter(r=>!byId[r.id]),...records],'2026-10',options);
 assert.equal(view.individual.length+view.paid.length+view.owned.length,0);
 assert.throws(()=>inner.plan({rows:records,clients,categories,baselines:records,month:'2026-10',date:'2026-10-06',items:[{contractId:'company',kind:'paid'}],at:later,today}),/已付至/);
});
check('special health threshold carries nhiMin; payment validation is the withholding engine',()=>{
 const special=save('special',{rental:{kind:'individual',name:'合成房東戊',address:'',contact:''}});
 const [r]=inner.plan({rows:[special],clients,categories,baselines:[special],month:'2026-10',date:'2026-10-05',items:[{contractId:'special',kind:'individual',amount:3_000_000,residency:'resident',nhiRule:'special',nhiMin:2_500_000,paymentId:'lp-s'}],at:later,today});
 assert.equal(r.leasePayments[0].nhiMin,2_500_000);
 assert.throws(()=>inner.plan({rows:[special],clients,categories,baselines:[special],month:'2026-10',date:'2026-10-05',items:[{contractId:'special',kind:'individual',amount:3_000_000,nhiRule:'special',nhiMin:100,paymentId:'lp-x'}],at:later,today}),/健保門檻/);
 assert.throws(()=>inner.plan({rows:[special],clients,categories,baselines:[special],month:'2026-10',date:'',items:[{contractId:'special',kind:'individual',amount:3_000_000,paymentId:'lp-x'}],at:later,today}),/實際給付日/);
 assert.throws(()=>inner.plan({rows:[special],clients,categories,baselines:[special],month:'2026-10',date:'2026-10-05',items:[{contractId:'special',kind:'individual',amount:0,paymentId:'lp-x'}],at:later,today}),/大於 0/);
});
check('refusals: another tab, removed contract, wrong kind, skipped row, duplicate date-amount',()=>{
 const stale={...company,revision:company.revision+1};
 assert.throws(()=>inner.plan({rows:[stale],clients,categories,baselines:[company],month:'2026-10',items:[{contractId:'company',kind:'paid'}],at:later,today}),/其他分頁/);
 assert.throws(()=>inner.plan({rows:[],clients,categories,baselines:[company],month:'2026-10',items:[{contractId:'company',kind:'paid'}],at:later,today}),/已被刪除/);
 assert.throws(()=>inner.plan({rows:[company],clients,categories,baselines:[company],month:'2026-10',items:[{contractId:'company',kind:'owned',amount:1}],at:later,today}),/類別已變更/);
 assert.throws(()=>inner.plan({rows:[personSplit],clients,categories,baselines:[personSplit],month:'2026-10',date:'2026-10-05',items:[{contractId:'person-split',kind:'individual',amount:1,paymentId:'x'}],at:later,today}),/多次給付/);
 const dup=save('dup',{rental:{kind:'individual',name:'合成房東己',address:'',contact:''},leasePayments:[pay('d1','2026-10-05',3_000_000,{coverageMonths:['2026-09']})]});
 assert.throws(()=>inner.plan({rows:[dup],clients,categories,baselines:[dup],month:'2026-10',date:'2026-10-05',items:[{contractId:'dup',kind:'individual',amount:3_000_000,paymentId:'x'}],at:later,today}),/相同日期金額/);
 assert.throws(()=>inner.plan({rows:all,clients,categories,baselines:all,month:'2026-13',items:[{contractId:'company',kind:'paid'}],at:later,today}),/有效月份/);
 assert.throws(()=>inner.plan({rows:all,clients,categories,baselines:all,month:'2026-10',items:[{contractId:'company',kind:'paid'},{contractId:'company',kind:'paid'}],at:later,today}),/只能勾選一次/);
 // One refusal stops the whole plan (nothing returned to write).
 assert.throws(()=>inner.plan({rows:all,clients,categories,baselines:all,month:'2026-10',items:[{contractId:'company',kind:'paid'},{contractId:'closed',kind:'paid'}],at:later,today}),/結案/);
});
check('owned: linked payment or typed 實付 means done; missing 應付 is skipped; missing row not listed',()=>{
 const linked=save('owned-linked',{rental:{kind:'owned',name:'',contact:'',address:''},reminderEnabled:false,lease:undefined,ownedRent244:{enabled:true,rows:[{month:'2026-10',due:2_000_000,paid:null}]},leasePayments:[pay('o1','2026-10-02',2_000_000,{coverageMonths:['2026-10']})]});
 assert.equal(inner.inspect(linked,'2026-10',options).state,'done');
 assert.equal(inner.inspect(linked,'2026-10',{...options,today:'2026-10-01'}).state,'open','a future payment is not counted yet, as in the row display');
 assert.equal(inner.inspect(owned,'2026-11',options).state,'skip');
 assert.equal(inner.inspect(owned,'2026-12',options),null);
 const off={...owned,ownedRent244:{...owned.ownedRent244,enabled:false}};
 assert.equal(inner.kindOf(off),'');
});
check('removed client is skipped, not written',()=>{
 assert.match(inner.inspect(company,'2026-10',{...options,clients:[]}).reason,/客戶已移除/);
});
check('office steps: tick one step for picked members; members without it are listed',()=>{
 const row={id:'o',title:'合成交辦',members:[
  {clientId:'a',status:'pending',steps:[{done:false,text:'已電話提醒'},{done:false,text:'收到資料'}]},
  {clientId:'b',status:'doing',steps:[{done:true,text:'已電話提醒'}]},
  {clientId:'c',status:'pending',steps:[]}]};
 const r=inner.officeSteps(row,['a','b','c'],'已電話提醒',true);
 assert.equal(r.changed,1);assert.equal(r.already,1);assert.deepEqual(r.missing,['c']);
 assert.deepEqual(r.members[0].steps,[{done:true,text:'已電話提醒'},{done:false,text:'收到資料'}]);
 assert.equal(r.members[1],row.members[1],'unchanged member kept as is');
 assert.equal(r.members[0].status,'pending','status is not changed by a tick');
 assert.equal(inner.officeSteps(row,['b'],'已電話提醒',false).changed,1);
 assert.throws(()=>inner.officeSteps(row,['z'],'已電話提醒'),/名單已變更/);
 assert.throws(()=>inner.officeSteps(row,['a'],' '),/選擇要勾選的步驟/);
 assert.throws(()=>inner.officeSteps(row,[],'x'),/至少選擇/);
 assert.deepEqual(inner.officeStepTexts(row),[{text:'已電話提醒',members:2,done:1},{text:'收到資料',members:1,done:0}]);
});
check('每月第 N 日 clamps to month end',()=>{
 assert.equal(inner.dayOfMonth('2026-02',31),'2026-02-28');
 assert.equal(inner.dayOfMonth('2028-02',30),'2028-02-29');
 assert.equal(inner.dayOfMonth('2026-10',5),'2026-10-05');
 assert.equal(inner.dayOfMonth('2026-10',0),'');
 assert.equal(inner.shift('2026-12',1),'2027-01');assert.equal(inner.span('2026-11','2027-02'),4);
});
check('embedded before the UI refresh, which stays last',()=>{
 const css=source.indexOf('inner-batch248-css-marker'),refreshCss=source.indexOf('VAT 2.47 UI refresh: one token layer');
 assert(source.includes('function createInnerBatch248()'),'core embedded');
 assert(source.includes('openRentTicks248'),'ui embedded');
 assert(source.indexOf('function createInnerBatch248()')<source.indexOf('VAT 2.47 UI refresh: motion, focus'),'before ui-refresh247.js');
 assert(css>0&&(refreshCss<0||css<refreshCss),'css before ui-refresh247.css');
});
console.log('vat inner batch 2.48: '+count+' checks passed');
