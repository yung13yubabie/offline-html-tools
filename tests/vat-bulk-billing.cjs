'use strict';
// Synthetic data only: batch actions added in v2.46.0 (revenue, fees, confirmation, due date, not-applicable, late rules, paid amount, chained plans).
const assert=require('node:assert/strict'),fs=require('node:fs'),{createVATBulkPolicy215}=require('../vat/bulk-work-core.js');
const policy=createVATBulkPolicy215(),copy=x=>JSON.parse(JSON.stringify(x));let count=0;const check=(name,fn)=>{try{fn()}catch(error){error.message=name+': '+error.message;throw error}count++};
const at='2026-11-20T08:00:00.000Z';
const base=()=>({periods:[{id:'prior',year:2026,slot:1,status:'進行中'},{id:'p',year:2026,slot:2,status:'進行中'},{id:'closed',year:2025,slot:6,status:'已結束',unlocked:false}],billingMode:'manual',linkedFeeTypes:['暫繳稅款','營所稅'],receiptStatuses:[{id:'st-a',name:'未收到',active:true},{id:'st-b',name:'已收到',complete:true,active:true}],periodClients:[
 {id:'p::a',periodId:'p',clientId:'a',snapshot:{name:'合成測試客戶甲'},taxAmount:500,salesRevenue214:'',fees:[{id:'fee-book-a',name:'記帳費',amount:1200,note:'合成',createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'},{id:'fee-x-a',name:'登記規費',amount:300,note:'',createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'}],payments:[],notes:'KEEP'},
 {id:'p::b',periodId:'p',clientId:'b',snapshot:{name:'合成測試客戶乙'},taxAmount:-80,fees:[],payments:[],dueDateOverride:'2026-05-20'},
 {id:'p::na',periodId:'p',clientId:'na',snapshot:{name:'合成測試客戶丙'},notApplicable:true,notApplicableReason:'歇業',taxAmount:'',fees:[]},
 {id:'p::paid',periodId:'p',clientId:'paid',snapshot:{name:'合成測試客戶丁'},taxAmount:900,taxPaid:true,taxPaidDate:'2026-05-10',taxPaidAmount:900,fees:[]},
 {id:'closed::a',periodId:'closed',clientId:'a',snapshot:{name:'合成測試客戶甲'},taxAmount:10,fees:[]},
 {id:'prior::a',periodId:'prior',clientId:'a',snapshot:{name:'合成測試客戶甲'},taxAmount:1,fees:[]}
]});
const one=(action,entry,extra={},data=base())=>policy.plan({periodId:'p',action,entries:[entry],...extra},data,at);
const next=(...args)=>one(...args).changes[0]?.next;
// a. 銷售額
check('revenue set',()=>assert.equal(next('revenue',{pcId:'p::a',value:'1,234.5'}).salesRevenue214,1234.5));
check('revenue zero differs from blank',()=>assert.equal(next('revenue',{pcId:'p::a',value:'0'}).salesRevenue214,0));
check('revenue unchanged blank',()=>assert.equal(one('revenue',{pcId:'p::a',value:''}).changes.length,0));
check('revenue clear',()=>{const d=base();d.periodClients[0].salesRevenue214=10;assert.equal(next('revenue',{pcId:'p::a',value:''},{},d).salesRevenue214,'')});
for(const bad of ['-1','abc','1.234','1e3'])check('revenue rejects '+bad,()=>assert.throws(()=>one('revenue',{pcId:'p::a',value:bad})));
check('revenue leaves data untouched',()=>{const d=base(),before=JSON.stringify(d);one('revenue',{pcId:'p::a',value:'5'},{},d);assert.equal(JSON.stringify(d),before)});
// b. 記帳費
check('bookkeeping update keeps id and note',()=>{const pc=next('bookkeeping',{pcId:'p::a',value:'1500',feeId:'new'});const book=pc.fees.find(f=>f.name==='記帳費');assert.equal(book.id,'fee-book-a');assert.equal(book.amount,1500);assert.equal(book.note,'合成');assert.equal(book.createdAt,'2026-01-01T00:00:00.000Z');assert.equal(book.updatedAt,at);assert.equal(pc.fees[0].name,'記帳費');assert.equal(pc.fees.length,2)});
check('bookkeeping same is no-op',()=>assert.equal(one('bookkeeping',{pcId:'p::a',value:'1200',feeId:'x'}).changes.length,0));
check('bookkeeping create uses provided id first',()=>{const pc=next('bookkeeping',{pcId:'p::b',value:'800',feeId:'fee-new-b'});assert.deepEqual(pc.fees,[{id:'fee-new-b',name:'記帳費',amount:800,note:'',createdAt:at,updatedAt:at}])});
check('bookkeeping blank removes fee only',()=>{const pc=next('bookkeeping',{pcId:'p::a',value:''});assert.deepEqual(pc.fees.map(f=>f.id),['fee-x-a'])});
check('bookkeeping requires id when new',()=>assert.throws(()=>one('bookkeeping',{pcId:'p::b',value:'1'}),/識別碼/));
check('bookkeeping negative rejected',()=>assert.throws(()=>one('bookkeeping',{pcId:'p::a',value:'-1',feeId:'x'}),/負數/));
// c. 其他費用
check('feeAdd appends linked type',()=>{const pc=next('feeAdd',{pcId:'p::a',value:'2000',feeId:'fee-add-1'},{feeName:' 暫繳稅款 ',feeNote:' 合成備註 '});const fee=pc.fees.at(-1);assert.deepEqual(fee,{id:'fee-add-1',name:'暫繳稅款',amount:2000,note:'合成備註',payableLinkType:'暫繳稅款',createdAt:at,updatedAt:at});assert.equal(pc.fees.length,3)});
check('feeAdd custom has no link',()=>assert.equal(next('feeAdd',{pcId:'p::b',value:'0',feeId:'f2'},{feeName:'郵資'}).fees[0].payableLinkType,''));
check('feeAdd rejects bookkeeping name',()=>assert.throws(()=>one('feeAdd',{pcId:'p::a',value:'1',feeId:'f'},{feeName:'記帳費'}),/記帳費/));
check('feeAdd rejects blank name',()=>assert.throws(()=>one('feeAdd',{pcId:'p::a',value:'1',feeId:'f'},{feeName:'  '}),/名稱/));
check('feeAdd rejects duplicate id',()=>assert.throws(()=>one('feeAdd',{pcId:'p::a',value:'1',feeId:'fee-x-a'},{feeName:'X'}),/識別碼/));
check('feeAdd rejects unsafe id',()=>assert.throws(()=>one('feeAdd',{pcId:'p::a',value:'1',feeId:'<x>'},{feeName:'X'}),/識別碼/));
check('feeEdit amount',()=>{const fee=next('feeEdit',{pcId:'p::a',feeId:'fee-x-a',amount:'450'}).fees[1];assert.equal(fee.amount,450);assert.equal(fee.note,'');assert.equal(fee.updatedAt,at)});
check('feeEdit blank amount is zero like the single editor',()=>assert.equal(next('feeEdit',{pcId:'p::a',feeId:'fee-x-a',amount:''}).fees[1].amount,0));
check('feeEdit note trimmed',()=>assert.equal(next('feeEdit',{pcId:'p::a',feeId:'fee-x-a',note:' 新 '}).fees[1].note,'新'));
check('feeEdit missing fee',()=>assert.throws(()=>one('feeEdit',{pcId:'p::a',feeId:'nope',amount:'1'}),/找不到/));
check('feeEdit refuses bookkeeping fee',()=>assert.throws(()=>one('feeEdit',{pcId:'p::a',feeId:'fee-book-a',amount:'1'}),/記帳費/));
check('feeEdit needs a field',()=>assert.throws(()=>one('feeEdit',{pcId:'p::a',feeId:'fee-x-a'}),/指定/));
// d. 款項已確認
check('confirm manual',()=>assert.equal(next('confirm',{pcId:'p::a',value:'true'}).billingConfirmed,true));
check('confirm auto mode rejected',()=>{const d=base();d.billingMode='auto';assert.throws(()=>one('confirm',{pcId:'p::a',value:'true'},{},d),/自動/)});
check('confirm strict boolean',()=>assert.throws(()=>one('confirm',{pcId:'p::a',value:'yes'}),/是或否/));
// e. 法定繳款日
check('due set',()=>assert.equal(next('due',{pcId:'p::a',value:'2026-05-25'}).dueDateOverride,'2026-05-25'));
check('due clear',()=>assert.equal(next('due',{pcId:'p::b',value:''}).dueDateOverride,''));
check('due invalid',()=>assert.throws(()=>one('due',{pcId:'p::a',value:'2026-02-30'}),/格式/));
// f. 本期不適用
check('na set with trimmed reason',()=>{const pc=next('na',{pcId:'p::a',value:'true',reason:' 停業 '});assert.equal(pc.notApplicable,true);assert.equal(pc.notApplicableReason,'停業');assert.equal(pc.notes,'KEEP')});
check('na restore clears reason',()=>{const pc=next('na',{pcId:'p::na',value:false});assert.equal(pc.notApplicable,false);assert.equal(pc.notApplicableReason,'')});
check('na restore with reason rejected',()=>assert.throws(()=>one('na',{pcId:'p::na',value:false,reason:'x'}),/適用時/));
check('na reason edit on not-applicable row',()=>assert.equal(next('na',{pcId:'p::na',value:true,reason:'改名'}).notApplicableReason,'改名'));
check('other actions still reject not-applicable rows',()=>assert.throws(()=>one('revenue',{pcId:'p::na',value:'1'}),/不適用/));
// g. 依目前規則重新計算
const law={lateEveryDays:3,latePct:1,lateMaxPct:10,latePeriodDays:30,interestRates:{'2026':1.5},capturedAt:at};
check('law sets snapshot',()=>assert.deepEqual(next('law',{pcId:'p::a',value:law}).lawSnapshot,law));
check('law same rules ignore capturedAt',()=>{const d=base();d.periodClients[0].lawSnapshot={...law,capturedAt:'2020-01-01T00:00:00.000Z'};assert.equal(one('law',{pcId:'p::a',value:law},{},d).changes.length,0)});
for(const bad of [null,[],{...law,latePct:'1'},{...law,interestRates:{x:1}},{...law,lateMaxPct:-1},{...law,interestRates:{'2026':NaN}}])check('law rejects '+JSON.stringify(bad),()=>assert.throws(()=>one('law',{pcId:'p::a',value:bad}),/法規/));
// h. 繳納 per-row amount and late warning
check('paid default amount',()=>assert.equal(next('paid',{pcId:'p::a'},{date:'2026-05-10'}).taxPaidAmount,500));
check('paid override amount',()=>assert.equal(next('paid',{pcId:'p::a',amount:'520'},{date:'2026-05-10'}).taxPaidAmount,520));
check('paid zero amount rejected',()=>assert.throws(()=>one('paid',{pcId:'p::a',amount:'0'},{date:'2026-05-10'}),/大於零/));
check('paid warning after due',()=>{const r=one('paid',{pcId:'p::a',dueDate:'2026-05-15'},{date:'2026-05-16'});assert.deepEqual(r.warnings,[{pcId:'p::a',type:'paidAfterDue',dueDate:'2026-05-15'}])});
check('paid no warning on due date',()=>assert.deepEqual(one('paid',{pcId:'p::a',dueDate:'2026-05-15'},{date:'2026-05-15'}).warnings,[]));
// taxpay (import path)
check('taxpay unpay clears date and amount',()=>{const pc=next('taxpay',{pcId:'p::paid',taxPaid:false});assert.equal(pc.taxPaid,false);assert.equal(pc.taxPaidDate,'');assert.equal(pc.taxPaidAmount,'')});
check('taxpay unpay with date rejected',()=>assert.throws(()=>one('taxpay',{pcId:'p::paid',taxPaid:false,taxPaidDate:'2026-05-01'}),/未繳納/));
check('taxpay paid defaults amount',()=>{const pc=next('taxpay',{pcId:'p::a',taxPaid:true,taxPaidDate:'2026-05-01'});assert.equal(pc.taxPaidAmount,500)});
check('taxpay paid needs date',()=>assert.throws(()=>one('taxpay',{pcId:'p::a',taxPaid:true}),/繳稅日/));
check('taxpay credit cannot be paid',()=>assert.throws(()=>one('taxpay',{pcId:'p::b',taxPaid:true,taxPaidDate:'2026-05-01'}),/正數/));
check('taxpay edit date only',()=>{const pc=next('taxpay',{pcId:'p::paid',taxPaidDate:'2026-05-12'});assert.equal(pc.taxPaidDate,'2026-05-12');assert.equal(pc.taxPaidAmount,900)});
// tax blank only when allowed; tax lock
check('tax blank refused by default',()=>assert.throws(()=>one('tax',{pcId:'p::a',value:''})));
check('tax blank allowed for import',()=>assert.equal(next('tax',{pcId:'p::a',value:''},{allowBlank:true}).taxAmount,''));
check('tax locked when paid',()=>assert.throws(()=>one('tax',{pcId:'p::paid',value:'950'}),/已繳稅/));
check('date clear allowed for import without history',()=>{const d=base();d.periodClients[0].appointmentDate='2026-03-01';const pc=next('date',{pcId:'p::a',value:''},{dateField:'appointmentDate',allowBlank:true},d);assert.equal(pc.appointmentDate,'');assert.equal(pc.scheduleHistory,undefined)});
check('date clear refused for batch UI',()=>assert.throws(()=>one('date',{pcId:'p::a',value:''},{dateField:'appointmentDate'}),/日期/));
// locked periods
check('closed period refused',()=>assert.throws(()=>policy.plan({periodId:'closed',action:'revenue',entries:[{pcId:'closed::a',value:'1'}]},base(),at),/解鎖/));
check('unlocked closed period allowed',()=>{const d=base();d.periods[2].unlocked=true;assert.equal(policy.plan({periodId:'closed',action:'revenue',entries:[{pcId:'closed::a',value:'1'}]},d,at).changes.length,1)});
check('other period row refused',()=>assert.throws(()=>one('revenue',{pcId:'prior::a',value:'1'}),/目前期別/));
// chained plans
check('chain unpay then edit tax',()=>{const r=policy.planChain({periodId:'p',steps:[{action:'taxpay',entries:[{pcId:'p::paid',taxPaid:false}]},{action:'tax',entries:[{pcId:'p::paid',value:'950'}]}]},base(),at);assert.equal(r.changes.length,1);assert.equal(r.changes[0].old.taxPaid,true);assert.equal(r.changes[0].next.taxAmount,950);assert.equal(r.changes[0].next.taxPaid,false)});
check('chain wrong order fails with step index',()=>{try{policy.planChain({periodId:'p',steps:[{action:'tax',entries:[{pcId:'p::paid',value:'950'}]},{action:'taxpay',entries:[{pcId:'p::paid',taxPaid:false}]}]},base(),at);assert.fail('should throw')}catch(error){assert.match(error.message,/已繳稅/);assert.equal(error.step,0);assert.equal(error.pcId,'p::paid')}});
check('chain restore then edit',()=>{const r=policy.planChain({periodId:'p',steps:[{action:'na',entries:[{pcId:'p::na',value:false}]},{action:'revenue',entries:[{pcId:'p::na',value:'10'}]}]},base(),at);assert.equal(r.changes[0].next.salesRevenue214,10);assert.equal(r.changes[0].next.notApplicable,false)});
check('chain multiple fees same client',()=>{const d=base();d.periodClients[0].fees.push({id:'fee-y-a',name:'郵資',amount:50,note:''});const r=policy.planChain({periodId:'p',steps:[{action:'feeEdit',entries:[{pcId:'p::a',feeId:'fee-x-a',amount:'1'}]},{action:'feeEdit',entries:[{pcId:'p::a',feeId:'fee-y-a',amount:'2'}]},{action:'bookkeeping',entries:[{pcId:'p::a',value:'9',feeId:'z'}]}]},d,at);assert.deepEqual(r.changes[0].next.fees.map(f=>[f.id,f.amount]),[['fee-book-a',9],['fee-x-a',1],['fee-y-a',2]])});
check('chain revert produces no change',()=>{const r=policy.planChain({periodId:'p',steps:[{action:'revenue',entries:[{pcId:'p::a',value:'5'}]},{action:'revenue',entries:[{pcId:'p::a',value:''}]}]},base(),at);assert.equal(r.changes.length,0)});
check('chain rejects nested and empty',()=>{assert.throws(()=>policy.planChain({periodId:'p',steps:[]},base(),at));assert.throws(()=>policy.planChain({periodId:'p',steps:[{steps:[]}]},base(),at))});
check('chain input untouched',()=>{const d=base(),before=JSON.stringify(d);policy.planChain({periodId:'p',steps:[{action:'revenue',entries:[{pcId:'p::a',value:'5'}]}]},d,at);assert.equal(JSON.stringify(d),before)});
check('money actions listed',()=>assert.deepEqual(policy.moneyActions,['tax','payment','bookkeeping','feeAdd','feeEdit']));
check('unknown action',()=>assert.throws(()=>one('__proto__',{pcId:'p::a',value:'1'}),/未知/));
check('standalone html embeds billing ui',()=>{const app=fs.readFileSync('apps/vat-workbench.html','utf8');for(const file of ['bulk-work-core.js','bulk-billing-ui.js','bulk-work-ui.js'])assert(app.includes(fs.readFileSync('vat/'+file,'utf8').trim()),file)});
console.log(count+' VAT batch billing checks passed (revenue, bookkeeping, fees, confirmation, due dates, not-applicable, law snapshots, paid amounts, chained plans).');
