'use strict';
const assert=require('node:assert/strict');
const {createLeaseWithholding238}=require('../vat/lease-withholding-core.js');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const engine=createLeaseWithholding238();
const payment={id:'synthetic-pay-1',date:'2026-11-01',amount:2_000_000,residency:'resident',
 nhiRule:'standard',taxActual:null,nhiActual:42_200,note:'合成給付'};
const amounts=(amount,overrides)=>engine.calculate({...payment,amount,...overrides});
assert.deepEqual(amounts(1_999_900),{tax:0,nhi:0});
assert.deepEqual(amounts(2_000_000),{tax:0,nhi:42_200});
assert.deepEqual(amounts(2_001_000),{tax:200_100,nhi:42_200});
assert.deepEqual(amounts(3_600_000),{tax:360_000,nhi:76_000});
assert.deepEqual(amounts(60_000_000),{tax:6_000_000,nhi:1_266_000});
assert.deepEqual(amounts(1_200_000_000),{tax:120_000_000,nhi:21_100_000});
assert.deepEqual(amounts(500_000,{residency:'nonresident'}),{tax:100_000,nhi:0});
assert.deepEqual(amounts(2_500_000,{nhiRule:'exempt'}),{tax:250_000,nhi:0});
assert.deepEqual(amounts(2_949_999,{nhiRule:'special',nhiMin:2_950_000}),{tax:294_900,nhi:0});
assert.deepEqual(amounts(2_950_000,{nhiRule:'special',nhiMin:2_950_000}),{tax:295_000,nhi:62_200});
assert.deepEqual(engine.normalize([payment]),[payment]);
assert.throws(()=>engine.normalize([payment,payment]),/重複/);
for(const [key,value] of [['date','2020-12-31'],['date','2026-02-29'],['amount',-1],['amount',0],['residency','other'],
 ['nhiRule','special'],['nhiActual',-1],['note',100]])assert.throws(()=>engine.normalize([{...payment,[key]:value}]));

const contracts=createContractsEngine220(),clients=[{id:'synthetic-a'}];
const draft={id:'synthetic-contract',clientId:'synthetic-a',categoryId:'lease',title:'合成租約',startDate:'2026-01-01',
 endDate:'2026-12-31',closed:false,reminderEnabled:true,leadMonths:1,task:'確認續約',note:''};
const at='2026-01-01T00:00:00.000Z',settings={clients,categories:[],at};
assert.equal(contracts.save({draft,...settings}).rental,undefined);
const rental={kind:'individual',address:'合成路 1 號',name:'合成房東',contact:''};
const record=contracts.save({draft:{...draft,rental,leasePayments:[payment]},...settings});
assert.deepEqual(record.rental,rental);
assert.deepEqual(contracts.normalize(record,{clients}).leasePayments,[payment]);
contracts.validate({clients,contracts:[record]});
assert.throws(()=>contracts.validate({clients,contracts:[{...record,leasePayments:[{...payment,taxActual:'10'}]}]}),/實扣金額/);
assert.throws(()=>contracts.validate({clients,contracts:[{...record,rental:{...rental,kind:'unknown'}}]}),/出租對象/);
console.log('PASS per-payment withholding, independent boundaries, cap, exemptions and contract backup validation');

const taxDocument={status:'checked',amount:0,date:'2026-11-05',reference:'SYNTHETIC-TAX'},nhiDocument={status:'missing',amount:null,date:'',reference:''};
const documented={...payment,taxDocument,nhiDocument};
assert.deepEqual(engine.normalize([documented]),[documented]);
assert.deepEqual(engine.normalize([{...payment,taxDocument:{status:'pending',amount:null,date:'',reference:''}}]),[payment]);
assert.throws(()=>engine.normalize([{...payment,taxDocument:{status:'checked',amount:null,date:'',reference:''}}]),/核實金額/);
assert.throws(()=>engine.normalize([{...payment,nhiDocument:{...nhiDocument,date:'2026-02-29'}}]),/單據格式/);
const documentedContract=contracts.save({draft:{...draft,rental,leasePayments:[documented]},...settings});
assert.deepEqual(contracts.normalize(documentedContract,{clients}).leasePayments,[documented]);
assert.deepEqual(engine.calculate(documented),engine.calculate(payment));
console.log('PASS independent tax and NHI document validation, legacy records and backup round-trip');

const covered={...payment,coverageMonths:['2026-10','2026-11']};
assert.deepEqual(engine.normalize([covered]),[covered]);
assert.deepEqual(engine.calculate(covered),engine.calculate(payment));
assert.throws(()=>engine.normalize([{...covered,coverageMonths:['2026-11','2026-11']}]),/月份/);
assert.throws(()=>engine.normalize([{...covered,coverageMonths:['2026-13']}]),/月份/);
assert.throws(()=>contracts.save({draft:{...draft,rental,leasePayments:[{...covered,coverageMonths:['2027-01']}]},...settings}),/超出租期/);
assert.deepEqual(contracts.save({draft:{...draft,rental,leasePayments:[covered]},...settings}).leasePayments,[covered]);
console.log('PASS payment coverage month validation, no effect on single-payment tax, legacy and contract boundaries');
