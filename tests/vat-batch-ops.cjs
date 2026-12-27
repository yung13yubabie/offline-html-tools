'use strict';
// Synthetic-only checks for VAT 2.46 batch operations: pure planners, the real inline merge path, and the UI glue under a stub DOM.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'apps/vat-workbench.html'),'utf8');
const {createVATBatchOps246}=require('../vat/batch-ops-core.js');
const ops=createVATBatchOps246(),copy=x=>JSON.parse(JSON.stringify(x));
const slice=(from,to)=>{const start=source.indexOf(from);assert(start>=0,from);const end=source.indexOf(to,start);assert(end>start,to);return source.slice(start,end)};
let count=0;const check=async(name,fn)=>{await fn();count++};

(async()=>{
 // 1. Overwrite warnings name every optional store and show current vs backup counts.
 await check('restore counts',()=>{
  const current={workTasks:[1,2],cases:[1],contracts:[],officeRequests:[1,2,3],leaseRates:[1]},backup={workTasks:[1],cases:[1,2],officeRequests:[]};
  assert.equal(ops.restoreCountsText(current,backup),'目前 → 備份：自訂待辦 2 → 1 筆、案件 1 → 2 筆、合約 0 → 0 筆、事務所交辦 3 → 0 筆、年度利率 1 → 0 筆。');
  const warning=ops.restoreClearWarning(current,backup);
  for(const label of ['自訂待辦','案件','合約','事務所交辦','年度利率'])assert(warning.includes(label),label);
  assert.match(warning,/本次將清空：事務所交辦 3 筆、年度利率 1 筆。$/);
  assert(!ops.restoreClearWarning({},{}).includes('本次將清空'));
 });
 await check('restore confirm uses the helpers in the app',()=>{
  const restore=slice('restoreFile=async function(mode)','\nconst originalMerge210');
  assert(restore.includes('vatRestoreCounts246(b.data)')&&restore.includes('vatRestoreWarning246(b.data)'));
  assert(!source.includes('舊版完整備份若沒有案件、合約或自訂待辦'));
  assert(restore.includes("ops.push({store:s,action:'clear'})"),'overwrite still clears every store');
 });

 // 2. Partial export: trimmed office members with a marker; tasks for 客戶庫 only.
 const request=(id,members,extra={})=>({id,title:'合成交辦 '+id,createdAt:'2026-10-01T00:00:00.000Z',updatedAt:'2026-10-01T00:00:00.000Z',revision:2,members,...extra});
 const m=(clientId,status='pending',steps=[])=>({clientId,status,steps});
 const officeSource=[request('r1',[m('c1','doing',[{done:false,text:'合成步驟'}]),m('c2'),m('c3','done')]),request('r2',[m('c3')])];
 const tasks=[{id:'t1',clientId:'c1',periodId:'2026-1',name:'合成待辦'},{id:'t2',clientId:'c3',name:'他戶'},{id:'t3',name:'一般待辦'}];
 await check('partial extras',()=>{
  const clients={clients:[{id:'c1'},{id:'c2'}],workTasks:[]};ops.partialExtras('clients',clients,{officeRequests:officeSource,workTasks:tasks});
  assert.deepEqual(clients.officeRequests.map(r=>[r.id,r.members.map(x=>x.clientId),r.memberScope246]),[['r1',['c1','c2'],'partial']]);
  assert.deepEqual(clients.workTasks.map(t=>t.id),['t1']);
  const one={clients:[{id:'c3'}],workTasks:[{id:'kept'}]};ops.partialExtras('client',one,{officeRequests:officeSource,workTasks:tasks});
  assert.deepEqual(one.officeRequests.map(r=>r.id),['r1','r2']);assert.deepEqual(one.workTasks,[{id:'kept'}],'client scope keeps its period-limited tasks');
  const year={clients:[{id:'c1'}],workTasks:[]};ops.partialExtras('year',year,{officeRequests:officeSource,workTasks:tasks});assert.equal(year.officeRequests,undefined);
  assert.equal(officeSource[0].members.length,3,'source untouched');
 });
 await check('merge partial members',()=>{
  const at='2026-12-01T00:00:00.000Z',incoming=ops.partialOffice([request('r1',[m('c1','done'),m('c4')])],['c1','c4']);
  const [merged]=ops.mergeOfficePartial(incoming,officeSource,at);
  assert.deepEqual(merged.members.map(x=>[x.clientId,x.status]),[['c1','done'],['c2','pending'],['c3','done'],['c4','pending']]);
  assert.equal(merged.revision,3);assert.equal(merged.updatedAt,at);assert.equal(merged.title,'合成交辦 r1');assert(!('memberScope246' in merged));
  const [fresh]=ops.mergeOfficePartial(incoming,[],at);assert.deepEqual(fresh.members.map(x=>x.clientId),['c1','c4']);assert(!('memberScope246' in fresh));assert.equal(fresh.revision,2);
  const same=ops.mergeOfficePartial(ops.partialOffice(officeSource,['c2']),officeSource,at)[0];assert.deepEqual(same,officeSource[0],'no change, no conflict');
  const full=request('r9',[m('c9')]);assert.equal(ops.mergeOfficePartial([full],[],at)[0],full,'full records pass through');
  assert(ops.hasPartialOffice({officeRequests:incoming}));assert(!ops.hasPartialOffice({officeRequests:{}}));assert(!ops.hasPartialOffice(null));
 });

 // Real inline validation and commit with mock storage.
 const STORES=['clients','periods','periodClients','notificationTypes','templates','notifications','calendarNotes','calendarHistory','completed','settings','laws','workTasks','cases','contracts','contractCategories','leaseRates','officeRequests'];
 let db={},batches=[];
 const ctx={STORES,BACKUP_VERSION:7,clone:copy,preparedPC210:x=>copy(x),getAll:async s=>copy(db[s]||[]),writeBatch210:async list=>{batches.push(list);for(const op of list){db[op.store]??=[];const i=db[op.store].findIndex(x=>x.id===op.value.id);if(i<0)db[op.store].push(op.value);else db[op.store][i]=op.value}}};
 vm.createContext(ctx);
 vm.runInContext(slice('const officeStatus244=','function clientPicker244('),ctx);
 vm.runInContext(slice('function validateBackup210(b){','\nrestoreFile=async function'),ctx);
 await check('partial backup validates and commits through the real merge',async()=>{
  db={clients:[{id:'c1'},{id:'c2'},{id:'c3'}],officeRequests:copy(officeSource),workTasks:[]};
  const exported={clients:[{id:'c1'}],workTasks:[]};ops.partialExtras('clients',exported,{officeRequests:[request('r1',[m('c1','done',[{done:true,text:'合成完成'}]),m('c2'),m('c3','done')])],workTasks:tasks});
  const backup={backupVersion:7,kind:'partial',data:exported};ctx.validateBackup210(backup);
  const resolved={...backup,data:{...backup.data,officeRequests:ops.mergeOfficePartial(backup.data.officeRequests,db.officeRequests,'2026-12-02T00:00:00.000Z')}};
  ctx.validateBackup210(resolved);
  await ctx.commitBackupMerge211(resolved,new Map([['officeRequests:r1','overwrite']]));
  const r1=db.officeRequests.find(r=>r.id==='r1');
  assert.deepEqual(r1.members.map(x=>[x.clientId,x.status]),[['c1','done'],['c2','pending'],['c3','done']],'other customers kept');
  assert.deepEqual(r1.members[0].steps,[{done:true,text:'合成完成'}]);assert.equal(r1.revision,3);
  assert.deepEqual(db.workTasks.map(t=>t.id),['t1']);
  batches=[];await ctx.commitBackupMerge211(resolved,new Map());assert.equal(db.officeRequests.find(r=>r.id==='r1').revision,3,'skip keeps current');
  assert.throws(()=>ctx.validateBackup210({backupVersion:7,kind:'partial',data:{officeRequests:[{...exported.officeRequests[0],members:[]}]}}));
 });

 // 3. Notice records match copyNotice's record exactly.
 await check('notice record shape',()=>{
  const literal=source.match(/ops=pcs\.map\(pc=>\(\{store:'notifications',value:\{([^}]*)\}\}\)\);/)[1];
  const keys=literal.split(',').map(x=>x.split(':')[0]);
  const t={id:'tpl',typeId:'type'},pcs=[{id:'p1',periodId:'2026-1',clientId:'c1'},{id:'missing244:x',periodId:'2026-1',clientId:'c2',contactOnly244:true}];
  let n=0;const rows=ops.noticeRecords(pcs.map(pc=>({pc,template:t,content:'合成 '+pc.clientId})),'2026-12-01T00:00:00.000Z',()=>'n'+(++n));
  assert.deepEqual(Object.keys(rows[0]),keys);
  assert.deepEqual(rows[1],{id:'n2',periodId:'2026-1',periodClientId:'',clientId:'c2',type:'type',typeId:'type',templateId:'tpl',content:'合成 c2',sentAt:'2026-12-01T00:00:00.000Z',merged:false,createdAt:'2026-12-01T00:00:00.000Z',updatedAt:'2026-12-01T00:00:00.000Z'});
  const allowed=(tpl,pc)=>tpl.id==='a'||pc.id==='p1';
  assert.deepEqual(ops.exportTargets([{id:'a'},{id:'b'},null],pcs,allowed).map(x=>x.template.id+x.pc.id),['ap1','amissing244:x','bp1']);
  assert.equal(ops.exportFileCount([{id:'a'},{id:'b'},{id:'c'}],pcs,(tpl,pc)=>tpl.id!=='c'&&allowed(tpl,pc)),2);
 });

 // 4. Pre-shipping uses the single path's sticker table and rule.
 const STICKER_USE=vm.runInNewContext('('+source.match(/const STICKER_USE=(\{[^}]*\});/)[1]+')');
 const useFor=type=>Number(STICKER_USE[type]||0);
 await check('pre-ship plan',()=>{
  const rows=[{pcId:'a',clientId:'c1',name:'甲',type:'便利帶'},{pcId:'b',clientId:'c2',name:'乙',type:'掛號'},{pcId:'c',clientId:'c3',name:'丙',type:''},{pcId:'d',clientId:'gone',name:'丁',type:'掛號'},{pcId:'e',clientId:'c4',name:'戊',type:'掛號',sent:true},{pcId:'f',clientId:'c1',name:'甲二',type:'便利箱'}];
  const plan=ops.planPreShip(rows,new Map([['c1',3],['c2',0],['c3',5],['c4',9]]),useFor);
  assert.deepEqual(plan.ok,[{pcId:'a',clientId:'c1',name:'甲',type:'便利帶',need:2,available:3,after:1}]);
  assert.deepEqual(plan.skipped.map(x=>[x.pcId,x.reason]),[['b','貼紙不足，需要 1 張，目前 0 張'],['c','請先選擇寄送種類'],['d','找不到這位客戶的貼紙資料'],['f','貼紙不足，需要 2 張，目前 1 張']]);
  assert.equal(ops.planPreShip([{pcId:'x',clientId:'c',type:'其他'}],new Map([['c',1]]),useFor).ok[0].after,0,'exact balance allowed');
  const single=slice('async function markPreShipped(id)','\nfunction renderWorkDetail');
  assert(single.includes('if(available<need)')&&single.includes("if(!sh.type)")&&single.includes('stickerUsed:need,stickerBalanceAfter:after'),'single path rule unchanged');
 });

 // 5. Office batch status / step.
 await check('office batch members',()=>{
  const row=request('r1',[m('c1','pending',[{done:false,text:'已提醒'}]),m('c2','doing'),m('c3','done')]),statuses={pending:1,doing:1,done:1};
  const a=ops.batchOfficeMembers(row,['c1','c2'],{status:'done'},statuses);
  assert.deepEqual(a.members.map(x=>x.status),['done','done','done']);assert.equal(a.changed,2);assert.equal(a.members[2],row.members[2]);
  const b=ops.batchOfficeMembers(row,['c1','c3'],{stepText:' 已提醒 '},statuses);assert.equal(b.changed,1);assert.equal(b.duplicates,1);assert.deepEqual(b.members[2].steps,[{done:false,text:'已提醒'}]);
  const c=ops.batchOfficeMembers(row,['c3'],{status:'done'},statuses);assert.equal(c.changed,0);
  for(const [ids,input,re] of [[[],{status:'done'},/至少/],[['c1'],{},/狀態或/],[['c1'],{status:'bad'},/有效/],[['zz'],{status:'done'},/已變更/],[['c1'],{stepText:'x'.repeat(501)},/500/]])assert.throws(()=>ops.batchOfficeMembers(row,ids,input,statuses),re);
  ctx.validateOfficeData244({officeRequests:[{...row,members:b.members}]});
  assert.equal(row.members[0].steps.length,1,'input not mutated');
 });

 // 6. Accounting completion eligibility mirrors the single button.
 await check('accounting plan',()=>{
  const pcs=[{id:'a',snapshot:{name:'甲'}},{id:'b',snapshot:{name:'乙'},docs:1},{id:'c',accountingCompletedAt:'2026-10-01T00:00:00.000Z'},{id:'d',periodId:'closed'}];
  const pending=pc=>pc.docs||0,locked=pc=>pc.periodId==='closed';
  assert.deepEqual(pcs.map(pc=>ops.accountingEligible(pc,pending,locked)),['','仍有欠缺文件待補','已完成','本期已結束']);
  const plan=ops.planAccountingComplete(pcs,['a','b','a','zz'],pending,locked);
  assert.deepEqual(plan.ok.map(x=>x.id),['a']);assert.deepEqual(plan.rejected.map(x=>x.reason),['仍有欠缺文件待補','客戶資料已變更']);
  const single=source.slice(source.indexOf('function accountingCompletionSave218'),source.indexOf('const accountingBindBefore218'));
  assert(single.includes("action==='done'&&accPendingDocs(next).length")&&single.includes('accountingCanEdit218(pc)'),'single path still checks pending docs and lock');
 });

 // 7. Print selection.
 await check('print selection',()=>{
  const pcs=[{id:'p::a',clientId:'a'},{id:'p::b',clientId:'b'},{id:'p::c',clientId:'c'}];
  assert.deepEqual(ops.multiClientOrder(pcs,['p::c','p::a','x']).map(x=>x.id),['p::a','p::c']);
  assert.deepEqual(ops.carrySelection(new Set(['c','z']),[{id:'q::c',clientId:'c'},{id:'q::d',clientId:'d'}]),['q::c']);
 });

 // UI glue under a stub DOM: load-time install, renderBackup KPIs, TXT recording, merge wrappers, partial hook, print builder.
 await check('ui glue',async()=>{
  const els=new Map(),all=new Map();
  class El{constructor(tag,id=''){this.tagName=tag;this.id=id;this.children=[];this.dataset={};this.style={};this.attrs={};this.hidden=false;this.checked=false;this.value='';this.textContent='';this.html='';this.parentElement=null;this.disabled=false;this.selectedOptions=[];this.options=[];this.classes=new Set();this.classList={toggle:(c,on)=>on?this.classes.add(c):this.classes.delete(c)};}
   get innerHTML(){return this.html}set innerHTML(v){this.html=v;for(const [,id] of String(v).matchAll(/id="([^"]+)"/g))if(!els.has('#'+id)){const e=new El('x',id);e.parentElement=this;els.set('#'+id,e)}}
   closest(){return this.parentElement||this}before(n){n.parentElement=this.parentElement;this.parentElement?.children.push(n);if(n.id)els.set('#'+n.id,n)}after(...nodes){for(const n of nodes){n.parentElement=this.parentElement;this.parentElement?.children.push(n);if(n.id)els.set('#'+n.id,n)}}
   prepend(n){this.append(n)}append(n){n.parentElement=this;this.children.push(n);if(n.id)els.set('#'+n.id,n)}setAttribute(k,v){this.attrs[k]=v}remove(){}}
  const parent=new El('div','host'),el=id=>{if(!els.has(id)){const e=new El('div',id.slice(1));e.parentElement=parent;els.set(id,e)}return els.get(id)};
  for(const id of ['#partialScope','#exportTxtBtn','#preShipPrintResults291','#accountingBatchReturnBtn','#pdfClient','#editOffice244','#pdfScope','#pdfPeriod','#pdfClientMode','#pdfOrientation','#exportPdfBtn'])el(id);
  const kpis=new El('div');els.set('#backupSummary .kpi-row',kpis);
  const toasts=[],writes=[],downloads=[];let loaded=0;
  const at='2026-12-03T00:00:00.000Z',period={id:'2026-1',year:2026,status:'進行中'},pcs=[{id:'2026-1::a',periodId:'2026-1',clientId:'a',snapshot:{name:'甲',code:'A'}},{id:'2026-1::b',periodId:'2026-1',clientId:'b',snapshot:{name:'乙',code:'B'}}];
  const templates={t1:{id:'t1',typeId:'type1',text:'您好 {客戶}'},t2:{id:'t2',typeId:'type2',text:'第二'}};
  let n=0,mergedArg=null,commitArg=null;
  const g={console,state:{officeRequests:[request('r1',[m('a')])],leaseRates:[{id:'2026',rate:1}],workTasks:[{id:'t1',clientId:'a'}],clients:[],periodClients:pcs,periods:[period]},
   $:s=>els.get(s)||null,$$:s=>all.get(s)||[],vatElement214:(tag,cls,text)=>{const e=new El(tag);e.className=cls;if(text!=null)e.textContent=String(text);return e},
   createVATBatchOps246,clone:copy,toast:x=>toasts.push(x),nowISO:()=>at,uid:p=>p+'-'+(++n),esc:String,money:String,localDate:()=>'2026-12-03',
   renderBackup(){},addContractPartial220(){},mergeBackup:async b=>{mergedArg=b;return 'merged'},commitBackupMerge211:async(b,c)=>{commitArg=b},validateBackup210(){},getAll:async()=>[request('r1',[m('a'),m('b','done')])],
   exportTemplateTxt(){if(g.refuse){toasts.push('客戶資料或篩選已變更');return}g.downloadBlob('file1');g.downloadBlob('file2');toasts.push('已輸出 2 份 TXT')},downloadBlob:x=>downloads.push(x),currentPeriod:()=>period,templateById:id=>templates[id],resolveNotice244:(ids,rows)=>rows.filter(r=>ids.includes(r.id)),exportRows244:()=>pcs,exportAllowed244:(t,pc)=>t.id==='t1'||pc.clientId==='a',applyTemplate:(type,text,pc)=>text.replace('{客戶}',pc.snapshot.name),
   writeBatch210:async list=>{writes.push(list)},loadAll:async()=>{loaded++},
   renderOffice244(){},officeView244:{id:'r1'},renderAccountingTools245(){},pcForPeriod:()=>pcs,accPendingDocs:()=>[],accountingPeriodLocked218:()=>false,
   renderPdf(){},wire(){g.pdfLayoutBuilder212=()=>({html:'single'})},buildPdf(){return 'built'},pdfLayoutBuilder212:null,clientPage:(p,pc,page,total)=>`<div class="pdf-page">${pc.snapshot.name} ${page}/${total}</div>`};
  g.window=g;vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(root,'vat/batch-ops-ui.js'),'utf8'),g);
  for(const id of ['#partialOfficeHint246','#txtRecordNotice246','#preShipBatchSend246','#accountingBatchCompleteBtn246','#pdfClientMulti246','#pdfClientsBox246'])assert(els.has(id),id+' mounted');
  g.renderBackup();assert.deepEqual(kpis.children.map(x=>x.textContent),['事務所交辦 1','年度利率 1']);
  assert.equal(g.vatRestoreCounts246({officeRequests:[]}).includes('事務所交辦 1 → 0 筆'),true);
  // Without opt-in nothing is recorded.
  all.set('.txt-template-choice:checked',[{value:'t1'},{value:'t2'}]);els.get('#txtClients')||el('#txtClients');els.get('#txtClients').selectedOptions=[{value:'2026-1::a'},{value:'2026-1::b'}];
  g.exportTemplateTxt();assert.equal(writes.length,0);assert.equal(downloads.length,2);
  els.get('#txtRecordNotice246').checked=true;g.exportTemplateTxt();await new Promise(r=>setImmediate(r));
  assert.equal(writes.length,1,'one transaction');assert.equal(downloads.length,4,'downloads still go through');
  assert.deepEqual(writes[0].map(o=>[o.store,o.value.periodClientId,o.value.templateId,o.value.content]),[['notifications','2026-1::a','t1','您好 甲'],['notifications','2026-1::b','t1','您好 乙'],['notifications','2026-1::a','t2','第二']]);
  assert.equal(loaded,1);assert.match(toasts.at(-1),/記錄 3 筆已發送通知/);
  g.refuse=true;g.exportTemplateTxt();await new Promise(r=>setImmediate(r));assert.equal(writes.length,1,'refused export records nothing');assert.equal(downloads.length,4);g.refuse=false;
  templates.t3={id:'t3',typeId:'type3',text:'x'};all.set('.txt-template-choice:checked',[{value:'t1'},{value:'t2'},{value:'t3'}]);g.exportTemplateTxt();await new Promise(r=>setImmediate(r));assert.equal(writes.length,1,'file count mismatch records nothing');assert.match(toasts.at(-1),/未記錄通知/);all.set('.txt-template-choice:checked',[{value:'t1'},{value:'t2'}]);
  // Partial hook and merge wrappers.
  const data={clients:[{id:'b'}],workTasks:[]};g.addContractPartial220(data,'clients');assert.deepEqual(data.officeRequests,[]);
  const partial={backupVersion:7,kind:'partial',data:{officeRequests:ops.partialOffice([request('r1',[m('a','doing')])],['a'])}};
  assert.equal(await g.mergeBackup(partial),'merged');assert.deepEqual(mergedArg.data.officeRequests[0].members.map(x=>[x.clientId,x.status]),[['a','doing'],['b','done']]);
  await g.commitBackupMerge211(mergedArg,new Map());assert.deepEqual(commitArg.data.officeRequests[0].members.map(x=>x.clientId),['a','b']);assert.notEqual(commitArg,mergedArg,'re-resolved at commit');
  const plain={backupVersion:7,data:{}};await g.mergeBackup(plain);assert.equal(mergedArg,plain,'non-office backups untouched');
  // Print builder: single path unless multi is on.
  g.wire();els.get('#pdfScope').value='client';assert.deepEqual(copy(g.pdfLayoutBuilder212(true)),{html:'single'});
  els.get('#pdfClientMulti246').checked=true;els.get('#pdfPeriod').value='2026-1';els.get('#pdfClientMode').value='period';els.get('#pdfOrientation').value='portrait';
  all.set('.pdf-client246:checked',[{value:'2026-1::b'},{value:'2026-1::a'}]);
  assert.deepEqual(copy(g.pdfLayoutBuilder212(true)),{html:'<div class="pdf-page">甲 1/2</div><div class="pdf-page">乙 2/2</div>',orientation:'portrait'});
  assert.equal(g.buildPdf(),'built');all.set('.pdf-client246:checked',[]);assert.equal(g.buildPdf(),undefined);assert.equal(toasts.at(-1),'請至少勾選一位客戶');
  assert.equal(g.pdfLayoutBuilder212(true),null);
  g.renderPdf();const field=els.get('#pdfClient').parentElement;assert(field.classes.has('hidden'));assert.equal(els.get('#pdfClientsBox246').hidden,false);
  els.get('#pdfClientMulti246').checked=false;g.renderPdf();assert(!field.classes.has('hidden'));assert.equal(els.get('#pdfClientsBox246').hidden,true);assert.deepEqual(copy(g.pdfLayoutBuilder212(true)),{html:'single'});
 });

 await check('embedded',()=>{for(const name of ['batch-ops-core.js','batch-ops-ui.js'])assert(source.includes(fs.readFileSync(path.join(root,'vat',name),'utf8').trim()),name);assert(source.includes(fs.readFileSync(path.join(root,'vat/batch-ops.css'),'utf8').trim()))});
 console.log(`${count} VAT batch-operation checks passed (synthetic pure planners, real inline merge with mock storage, UI glue under a stub DOM; not browser UI evidence).`);
})().catch(e=>{console.error(e);process.exit(1)});
