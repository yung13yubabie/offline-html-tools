'use strict';
const assert=require('node:assert/strict');
const {createLeaseEngine224}=require('../vat/lease-core.js');
const {createContractsEngine220}=require('../vat/contracts-core.js');
const E=createLeaseEngine224(),C=createContractsEngine220();
const start='2025-11-01',end='2026-04-30';
const lease=E.defaultLease();
Object.assign(lease,{deposit:E.amount('120,000'),steps:[{from:start,cents:E.amount('20,000')},{from:'2026-02-15',cents:E.amount('24,000')}]});
const rates=[{id:'2025',rate:E.rate('1.5')},{id:'2026',rate:E.rate('1.725')}];
assert.equal(E.rate('１．７２５５'),17255);
assert.equal(E.amount('0'),0);
assert.equal(E.amount(''),null);
for(const bad of ['-1','9,99','3.333','1e5','<1','99900000000000'])assert.throws(()=>E.amount(bad));
assert.throws(()=>E.rate('100.0001'));
assert.throws(()=>E.validateRates([rates[0],rates[0]]));
assert.throws(()=>E.validateRates([{id:'__proto__',rate:100}]));
const calc=(leaseData=lease,table=rates,from=start,to=end)=>E.calculate({startDate:from,endDate:to,lease:E.normalize(leaseData,from,to)},table);
let rows=calc();
assert.deepEqual(rows.map(x=>x.key),['2025-11-01/2025-12-31','2026-01-01/2026-02-28','2026-03-01/2026-04-30']);
assert.deepEqual(rows.map(x=>[x.rent,x.gross,x.interest]),[[4000000,30000,28571],[4200000,34500,32857],[4800000,34500,32857]]);
assert.deepEqual(rows.map(x=>x.interestSalesTotal),[28572,32858,32858]);
assert.deepEqual(rows[0].interestRows.map(month=>[month.gross,month.interest]),[[15000,14286],[15000,14286]]);
assert.deepEqual(rows[1].interestRows.map(month=>[month.gross,month.interest]),[[17250,16429],[17250,16429]]);
assert.deepEqual(rows.map(x=>x.monthlyRent),[[2000000,2000000],[2000000,2200000],[2400000,2400000]]);
const differentDeposit=calc(E.updateDeposit(lease,start,'60,000'));
assert.deepEqual(differentDeposit.map(x=>x.rent),rows.map(x=>x.rent));
assert.equal(differentDeposit[0].gross,15000);
const depositOnly=calc(E.updateDeposit(undefined,start,'120,000'))[0];
assert.equal(depositOnly.rent,null);
assert.deepEqual(depositOnly.monthlyRent,[]);
assert.equal(depositOnly.interest,28571);
assert.equal(E.updateDeposit(undefined,start,''),undefined);
assert.equal(E.updateDeposit(undefined,start,'0').deposit,0);
assert.throws(()=>E.updateDeposit(undefined,'','120,000'),{field:'startDate'});
assert.throws(()=>E.updateDeposit(lease,start,'-120,000'),{field:'deposit'});
assert.deepEqual(calc({...lease,regime:'assessed'}).map(x=>x.interest),[30000,34500,34500]);
assert.deepEqual(calc(lease,[]).map(x=>[x.rentResult,x.interestResult,x.needsRate]),Array(3).fill(['pending','unknown',true]));
assert(calc({...lease,deposit:0},[]).every(x=>!x.needsRate&&x.interest===0));
assert(calc(lease,[{id:'2025',rate:0}])[0].interest===0);
assert(calc({...lease,deposit:null},[]).every(x=>x.interest===null));

let check={...E.emptyCheck(rows[0].key),rentStatus:'issued',rentActual:E.amount('39,000'),interestStatus:'missing'};
let verified=calc({...lease,checks:[check]})[0];
assert.deepEqual([verified.rentResult,verified.interestResult],['different','missing']);
assert.deepEqual(calc({...lease,checks:[{...check,rentActual:null}]})[0].rentResult,'pending');
assert.throws(()=>calc({...lease,frequency:1,checks:[check]}),/核對期間/);
assert.throws(()=>calc({...lease,checks:[{...check,interestActual:1}]}),/發票狀態/);
assert.throws(()=>calc({...lease,checks:[{...check,interestMonths:3}]}),/月數/);
assert.throws(()=>calc({...lease,steps:[lease.steps[0],lease.steps[0]]}),/生效日重複/);
assert.throws(()=>calc({...lease,steps:[lease.steps[1]]}),/第一階段/);

const leapStart='2024-02-15',leapEnd='2024-03-31';
const leap={...lease,frequency:2,steps:[{from:leapStart,cents:E.amount('29000')}],checks:[]};
rows=calc(leap,[{id:'2024',rate:E.rate('1.5')}],leapStart,leapEnd);
assert.equal(rows[0].rent,1500000);
assert.equal(rows[0].interest,0);
assert.equal(rows[1].interest,14286);
const override={...E.emptyCheck(rows[0].key),interestMonths:1};
assert.equal(calc({...leap,checks:[override]},[{id:'2024',rate:E.rate('1.5')}],leapStart,leapEnd)[0].interest,14286);
assert.equal(rows[0].interestRows[0].charged,false);
assert.equal(rows[0].interestRows[0].interest,0);
const interestChecks=[
 {key:'2024-02-15/2024-02-29',charged:true,status:'issued',actual:14286},
 {key:'2024-03-01/2024-03-31',charged:true,status:'missing',actual:null}
];
const monthCheck=calc({...leap,interestChecks},[{id:'2024',rate:E.rate('1.5')}],leapStart,leapEnd);
assert.equal(monthCheck[0].interestRows[0].interest,14286);
assert.equal(monthCheck[0].interestResult,'matched');
assert.equal(monthCheck[1].interestResult,'missing');
assert.throws(()=>calc({...leap,steps:[{from:'2024-02-16',cents:E.amount('29000')}],interestChecks},[],'2024-02-16',leapEnd),/單月押息/);
assert.throws(()=>calc({...leap,interestChecks:[{...interestChecks[0],charged:'true'}]},[],leapStart,leapEnd),/單月押息/);
assert.equal(E.periods('9999-12-01','9999-12-31',1)[0].fullMonths,1);
assert.throws(()=>E.periods('2024-01-01','2124-01-01',1),/100 年/);

const client={id:'synth-a'},at='2026-01-01T00:00:00.000Z';
const record=C.save({draft:{id:'synthetic',clientId:client.id,categoryId:'lease',startDate:start,endDate:end,closed:false,
 reminderEnabled:false,leadMonths:1,title:'合成租約',task:'',note:'',lease:{...lease,checks:[check]}},clients:[client],categories:[],at});
assert.deepEqual(record.lease.checks,[check]);
C.validate({clients:[client],contracts:[record],leaseRates:rates});
assert.throws(()=>C.validate({clients:[client],contracts:[record],leaseRates:[{id:'2026',rate:-1}]}),/利率/);
assert.throws(()=>C.validate({clients:[client],contracts:[{...record,lease:{...lease,steps:null}}]}),/費用資料/);
C.validate({clients:[client],contracts:[{...record,lease:undefined}]});
assert.equal(E.updateOpeningRent(undefined,'','','net'),undefined);
assert.equal(E.updateOpeningRent(undefined,start,'0','gross').steps[0].cents,0);
assert.throws(()=>E.updateOpeningRent(undefined,'','100','net'),{field:'startDate'});
assert.throws(()=>E.updateOpeningRent(record.lease,start,'','net'),{field:'monthlyRent'});
assert.throws(()=>E.updateOpeningRent(record.lease,start,'100','gross'),{field:'rentBasis'});
const edited=E.updateOpeningRent(record.lease,start,'21,000','net');
assert.deepEqual(edited.steps,[{from:start,cents:2100000},record.lease.steps[1]]);
assert.deepEqual(edited.checks,record.lease.checks);
assert.deepEqual(calc(edited).map(x=>x.interest),calc(record.lease).map(x=>x.interest));
assert.equal(E.convertRent(1050000,'gross','net'),1000000);
assert.equal(E.convertRent(1070000,'gross','net',70000),1000000);
assert.equal(E.convertRent(10,'gross','net'),10);
assert.equal(E.convertRent(10,'net','gross'),11);
assert.equal(E.convertRent(-10,'net','gross'),-11);
const monthlyLease={...lease,rentBasis:'gross',rentVatRate:70000,rentMonths:[
 {key:'2025-11-01/2025-11-30',status:'issued',actual:1869159,basis:'net'},
 {key:'2025-12-01/2025-12-31',status:'missing',actual:null,basis:'gross'}
]};
const monthlyResult=calc(monthlyLease)[0];
assert.deepEqual(monthlyResult.rentRows.map(row=>row.result),['matched','missing']);
assert.equal(monthlyResult.rentResult,'missing');
assert.equal(calc({...monthlyLease,frequency:1})[0].rentRows[0].actual,1869159);
assert.throws(()=>calc({...monthlyLease,rentMonths:[monthlyLease.rentMonths[0],monthlyLease.rentMonths[0]]}),/單月租金紀錄/);
assert.throws(()=>calc({...monthlyLease,rentMonths:[{...monthlyLease.rentMonths[0],status:'missing'}]}),/單月發票狀態/);
assert.throws(()=>E.updateOpeningRent(monthlyLease,start,'20,000','net'),{field:'rentBasis'});

console.log('PASS lease calendar cadence, step-rent cents, statutory interest, missing rates, partial months, reconciliation and legacy backups');

{
 const bill={from:'2025-11',to:'2026-02',basis:'gross',actual:8610000,number:'DEMO'};
 const group={...lease,rentInvoices:[bill]};
 const normalized=E.normalize(group,start,end);
 const [summary]=E.invoiceTotals(normalized,start,end);
 assert.equal(summary.expected,8610000);assert.equal(summary.result,'matched');
 assert.deepEqual(calc(group).map(p=>p.rentResult),['matched','matched','pending']);
 assert.equal(calc(group)[0].rentRows[0].actual,null);
 assert.equal(calc({...lease,rentInvoices:[{...bill,actual:null}]})[0].rentResult,'pending');
 assert.equal(calc({...lease,rentInvoices:[{...bill,actual:8610100}]})[1].rentResult,'different');
 assert.equal(E.hasRentActual(normalized),true);
 assert.equal(C.renewalLease({lease:group,startDate:start,endDate:end},'2026-05-01').rentInvoices,undefined);
 const another={...bill,from:'2026-03',to:'2026-04',number:'DEMO-2'};
 assert.equal(E.normalize({...lease,rentInvoices:[bill,another]},start,end).rentInvoices.length,2);
 for(const rentInvoices of [null,[bill,bill],[{...bill,actual:-1}],[{...bill,to:'2026-05'}],[{...bill,from:'2026-03'}],[{...bill,from:'2025-13'}]]){
  assert.throws(()=>E.normalize({...lease,rentInvoices},start,end),/發票|重疊/);
 }
 assert.throws(()=>E.normalize({...group,rentMonths:[{key:'2025-11-01/2025-11-30',status:'issued',basis:'net',actual:2000000}]},start,end),/重疊/);
 assert.throws(()=>E.normalize({...group,checks:[{...E.emptyCheck('2025-11-01/2025-12-31'),rentStatus:'missing'}]},start,end),/重疊/);
 console.log('PASS multi-month invoice totals across calendar years and rent changes, group conflicts and renewals');
}
