/* VAT_SUMI_SYNC246_START — pure planner for 「從墨記匯入變更」 change files (format sumi-vat-changes v1). */
function createVATSumiSync246(options){
 'use strict';
 const {policy,casesEngine}=options||{};
 if(!policy||typeof policy.planChain!=='function')throw new Error('缺少批次規則');
 const LIMITS={chars:5*1024*1024,changes:5000,depth:8},BAD_KEYS=['__proto__','prototype','constructor'];
 const statuses=casesEngine?.statuses||['pending','inProgress','done','cancelled'];
 const FIELDS={
  periodClients:{
   taxAmount:{kind:'amount',signed:true,label:'稅額',order:10},salesRevenue214:{kind:'amount',label:'銷售額',order:11},bookkeepingFee:{kind:'amount',label:'記帳費',order:12},
   'fee.amount':{kind:'amount',fee:true,label:'其他費用金額',order:13},'fee.note':{kind:'text',max:4000,fee:true,label:'其他費用備註',order:13},
   billingConfirmed:{kind:'bool',label:'款項已確認',order:20},receiptStatusId:{kind:'id',label:'收發票狀態',order:21},appointmentDate:{kind:'date',label:'預約收發票日',order:22},
   receiptNote:{kind:'text',max:12000,section:true,label:'收發票備註',order:23},plannedTaxPayDate:{kind:'date',label:'預計繳稅日',order:24},dueDateOverride:{kind:'date',label:'法定繳款日',order:25},
   carryInvoiceForward:{kind:'bool',label:'跨期帶發票',order:26},priorCarryInvoiceHandled:{kind:'bool',label:'前期發票已處理',order:27},
   notes:{kind:'text',max:12000,section:true,label:'本期補充事項',order:28},caseClosed:{kind:'bool',label:'本期完成',order:29},
   taxPaid:{kind:'bool',label:'已繳稅',order:90},taxPaidDate:{kind:'date',label:'繳稅日',order:90},taxPaidAmount:{kind:'amount',label:'繳稅金額',order:90},
   notApplicable:{kind:'bool',label:'本期不適用',order:100},notApplicableReason:{kind:'text',max:4000,label:'不適用原因',order:100}
  },
  clients:{note:{kind:'text',max:12000,section:true,trim:true,label:'客戶備註'},address:{kind:'text',max:500,trim:true,label:'地址'},bookkeepingFee:{kind:'amount',label:'記帳費（客戶庫）'}},
  cases:{status:{kind:'enum',values:statuses,label:'案件狀態'},dueDate:{kind:'date',label:'截止日期'},note:{kind:'text',max:12000,section:true,label:'案件備註'}},
  calendarNotes:{content:{kind:'text',max:12000,section:true,trim:true,required:true,label:'記事內容'},date:{kind:'date',required:true,label:'日期'}}
 };
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
 const safeId=x=>typeof x==='string'&&x.length>0&&x.length<=300&&x.trim()===x&&!/[<>"'\x00-\x1f]/.test(x);
 function validDate(v){return typeof v==='string'&&policy.validDate(v)}
 function walk(x,depth=0){if(depth>LIMITS.depth)throw new Error('變更檔層級過深');if(!x||typeof x!=='object')return;for(const k of Object.keys(x)){if(BAD_KEYS.includes(k))throw new Error('變更檔含不支援欄位');walk(x[k],depth+1)}}
 function onlyKeys(o,keys,label){for(const k of Object.keys(o))if(!keys.includes(k))throw new Error(label+' 含未知欄位：'+String(k).slice(0,40))}
 function checkValue(spec,v,label,isNew){
  if(spec.kind==='amount'){
   if(v==='')return '';if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>999999999999.99)throw new Error(label+' 金額格式錯誤');
   if(isNew){if(Math.round(v*100)!==Number((v*100).toFixed(6)))throw new Error(label+' 金額最多兩位小數');if(!spec.signed&&v<0)throw new Error(label+' 不可為負數');}
   return v;
  }
  if(spec.kind==='date'){if(v===''&&!(isNew&&spec.required))return '';if(!validDate(v))throw new Error(label+' 日期格式錯誤');return v}
  if(spec.kind==='bool'){if(typeof v!=='boolean')throw new Error(label+' 必須是 true 或 false');return v}
  if(spec.kind==='enum'){if(!spec.values.includes(v))throw new Error(label+' 不是有效選項');return v}
  if(spec.kind==='id'){if(v==='')return '';if(!safeId(v))throw new Error(label+' 編號格式錯誤');return v}
  if(typeof v!=='string'||v.length>spec.max||v.includes('\u0000'))throw new Error(label+' 文字格式錯誤或超過 '+spec.max+' 字');
  return v.replace(/\r\n?/g,'\n');
 }
 function validateFile(raw,{maxBackupVersion=12}={}){
  let file=raw;if(typeof raw==='string'){if(raw.length>LIMITS.chars)throw new Error('變更檔超過 5 MB');try{file=JSON.parse(raw)}catch{throw new Error('變更檔不是有效的 JSON')}}
  if(!plain(file))throw new Error('變更檔格式錯誤');walk(file);
  onlyKeys(file,['format','version','createdAt','app','base','changes'],'變更檔');
  if(file.format!=='sumi-vat-changes')throw new Error('這不是墨記匯出的營業稅變更檔');if(file.version!==1)throw new Error('變更檔版本不支援，請更新營業稅工作台');
  if(typeof file.createdAt!=='string'||file.createdAt.length>40)throw new Error('變更檔建立時間格式錯誤');if(file.app!==undefined&&(typeof file.app!=='string'||file.app.length>200))throw new Error('變更檔來源格式錯誤');
  const base=file.base;if(!plain(base))throw new Error('變更檔缺少原備份資訊');onlyKeys(base,['sha256','exportedAt','appVersion','backupVersion','kind'],'原備份資訊');
  if(typeof base.sha256!=='string'||!/^[0-9a-f]{64}$/.test(base.sha256))throw new Error('原備份雜湊格式錯誤');if(!Number.isInteger(base.backupVersion)||base.backupVersion<1||base.backupVersion>maxBackupVersion)throw new Error('原備份版本不支援');
  for(const k of ['exportedAt','appVersion','kind'])if(base[k]!==undefined&&(typeof base[k]!=='string'||base[k].length>40))throw new Error('原備份資訊格式錯誤');
  if(!Array.isArray(file.changes))throw new Error('變更清單格式錯誤');if(!file.changes.length)throw new Error('變更檔沒有任何變更');if(file.changes.length>LIMITS.changes)throw new Error('變更超過 '+LIMITS.changes+' 筆，請分次匯出');
  const seen=new Set(),changes=file.changes.map((c,index)=>{
   const label='第 '+(index+1)+' 筆變更';if(!plain(c))throw new Error(label+' 格式錯誤');onlyKeys(c,['store','id','field','feeId','old','new','label'],label);
   if(!own(FIELDS,c.store))throw new Error(label+' 的資料類型不支援');const spec=own(FIELDS[c.store],c.field)?FIELDS[c.store][c.field]:null;if(!spec)throw new Error(label+' 的欄位不可匯入');
   if(!safeId(c.id))throw new Error(label+' 的編號格式錯誤');if(spec.fee?!safeId(c.feeId):c.feeId!==undefined)throw new Error(label+' 的費用編號格式錯誤');
   if(c.label!==undefined&&(typeof c.label!=='string'||c.label.length>200))throw new Error(label+' 的名稱格式錯誤');if(!own(c,'old')||!own(c,'new'))throw new Error(label+' 缺少原值或新值');
   const key=[c.store,c.id,c.field,c.feeId||''].join('\u0001');if(seen.has(key))throw new Error(label+' 與前面的變更重複');seen.add(key);
   return {index,store:c.store,id:c.id,field:c.field,...spec.fee?{feeId:c.feeId}:{},old:checkValue(spec,c.old,label+' 原值',false),new:checkValue(spec,c.new,label+' 新值',true)};
  });
  return {meta:{createdAt:file.createdAt,app:file.app||'',base:{...base}},changes};
 }
 const text=v=>String(v??'').replace(/\r\n?/g,'\n').replace(/\n$/,'');
 function same(spec,a,b){
  if(spec.kind==='amount'){const blank=x=>x==null||x==='';if(blank(a)||blank(b))return blank(a)&&blank(b);return Number(a)===Number(b)}
  if(spec.kind==='bool')return !!a===!!b;if(spec.kind==='text')return spec.trim?text(a).trim()===text(b).trim():text(a)===text(b);return String(a??'')===String(b??'');
 }
 function display(spec,v){if(spec.kind==='bool')return v?'是':'否';if(v==null||v==='')return '（空白）';const s=String(v);return s.length>80?s.slice(0,80)+'…':s}
 const book=pc=>{const fees=(pc.fees||[]).filter(f=>f.name==='記帳費');return fees.length?fees.reduce((a,f)=>a+Number(f.amount||0),0):''};
 function current(store,record,field,fee){
  if(store==='periodClients'){if(field==='bookkeepingFee')return book(record);if(field==='fee.amount')return fee.amount??'';if(field==='fee.note')return fee.note??'';const spec=FIELDS.periodClients[field];return spec.kind==='bool'?!!record[field]:record[field]??''}
  return record[field]??'';
 }
 function periodOrder(periods){return id=>{const p=periods.find(x=>x.id===id);return p?Number(p.year)*10+Number(p.slot):0}}
 function unitsFor(pc,rows){
  const units=[],by=f=>rows.filter(r=>r.field===f),simple=(field,step)=>{for(const r of by(field))units.push({rows:[r],order:FIELDS.periodClients[field].order,sig:field,step})};
  const na=rows.filter(r=>r.field==='notApplicable'||r.field==='notApplicableReason');if(na.length){const v=by('notApplicable')[0],reason=by('notApplicableReason')[0],value=v?v.new:!!pc.notApplicable;units.push({rows:na,order:value?100:0,sig:'na',step:{action:'na',entries:[{pcId:pc.id,value,reason:reason?reason.new:value?pc.notApplicableReason||'':''}]}})}
  const pay=rows.filter(r=>['taxPaid','taxPaidDate','taxPaidAmount'].includes(r.field));if(pay.length){const entry={pcId:pc.id};for(const r of pay)entry[r.field]=r.new;units.push({rows:pay,order:entry.taxPaid===false?1:90,sig:'taxpay',step:{action:'taxpay',entries:[entry]}})}
  for(const r of by('taxAmount'))units.push({rows:[r],order:10,sig:'tax',step:{action:'tax',allowBlank:true,entries:[{pcId:pc.id,value:r.new===''?'':String(r.new)}]}});
  for(const r of by('salesRevenue214'))units.push({rows:[r],order:11,sig:'revenue',step:{action:'revenue',entries:[{pcId:pc.id,value:r.new===''?'':String(r.new)}]}});
  for(const r of by('bookkeepingFee'))units.push({rows:[r],order:12,sig:'bookkeeping',step:{action:'bookkeeping',entries:[{pcId:pc.id,value:r.new===''?'':String(r.new),feeId:'sumi-preview-fee'}]}});
  const fees=new Map();for(const r of rows.filter(r=>r.field.startsWith('fee.'))){if(!fees.has(r.feeId))fees.set(r.feeId,[]);fees.get(r.feeId).push(r)}
  [...fees.entries()].forEach(([feeId,list],k)=>{const entry={pcId:pc.id,feeId};for(const r of list)entry[r.field==='fee.amount'?'amount':'note']=r.new===''&&r.field==='fee.amount'?'':String(r.new);units.push({rows:list,order:13,sig:'feeEdit#'+k,step:{action:'feeEdit',entries:[entry]}})});
  simple('billingConfirmed',{action:'confirm',entries:[{pcId:pc.id,value:by('billingConfirmed')[0]?.new}]});
  simple('receiptStatusId',{action:'receipt',field:'receiptStatusId',entries:[{pcId:pc.id,value:by('receiptStatusId')[0]?.new}]});
  for(const f of ['appointmentDate','plannedTaxPayDate'])simple(f,{action:'date',dateField:f,allowBlank:true,historyReason:'墨記匯入',entries:[{pcId:pc.id,value:by(f)[0]?.new}]});
  for(const [f,action] of [['receiptNote','receipt'],['notes','notes']])for(const r of by(f))units.push({rows:[r],order:FIELDS.periodClients[f].order,sig:f+(r.new===''?':clear':':replace'),step:{action,field:f,mode:r.new===''?'clear':'replace',entries:[{pcId:pc.id,value:r.new}]}});
  simple('dueDateOverride',{action:'due',entries:[{pcId:pc.id,value:by('dueDateOverride')[0]?.new}]});
  for(const f of ['carryInvoiceForward','priorCarryInvoiceHandled'])simple(f,{action:'carry',field:f,entries:[{pcId:pc.id,value:by(f)[0]?.new}]});
  simple('caseClosed',{action:'notes',field:'caseClosed',entries:[{pcId:pc.id,value:by('caseClosed')[0]?.new}]});
  return units.sort((a,b)=>a.order-b.order);
 }
 const block=(row,reason)=>{row.status='blocked';row.reason=reason};
 const errorText=e=>String(e?.message||e||'無法套用').slice(0,200);
 // rows: validated changes; data: current workbench data. Returns per-row status and the groups that can be applied.
 function evaluate(changes,data,{at}={}){
  if(!policy.validDate(String(at||'').slice(0,10)))throw new Error('操作時間無效');
  const pcs=new Map((data.periodClients||[]).map(x=>[x.id,x])),periods=data.periods||[],records={clients:new Map((data.clients||[]).map(x=>[x.id,x])),cases:new Map((data.cases||[]).map(x=>[x.id,x])),calendarNotes:new Map((data.calendarNotes||[]).map(x=>[x.id,x]))};
  const rows=changes.map(c=>{const spec=FIELDS[c.store][c.field];return {...c,label:spec.label,status:'ok',reason:'',currentText:'',oldText:display(spec,c.old),newText:display(spec,c.new),recordName:'',periodId:'',clientId:''}});
  for(const row of rows){
   const spec=FIELDS[row.store][row.field];let record,fee=null;
   if(row.store==='periodClients'){
    record=pcs.get(row.id);if(!record){block(row,'找不到這筆本期資料');continue}row.clientId=record.clientId;row.periodId=record.periodId;row.recordName=[record.snapshot?.code,record.snapshot?.name].filter(Boolean).join(' ');
    const period=periods.find(p=>p.id===record.periodId);if(!period){block(row,'找不到期別');continue}
    if(spec.fee){fee=(record.fees||[]).find(f=>f.id===row.feeId);if(!fee){block(row,'找不到這筆其他費用');continue}row.label+='｜'+(fee.name||'其他費用');if(fee.name==='記帳費'){block(row,'記帳費請改用記帳費欄位');continue}}
    const now=current(row.store,record,row.field,fee);row.currentText=display(spec,now);
    if(!same(spec,row.old,now)){row.status='stale';row.reason='原值已變（工作台目前值 '+row.currentText+'）';continue}
    if(same(spec,row.new,now)){row.status='same';row.reason='無需變更';continue}
    if(period.status==='已結束'&&!period.unlocked){block(row,'期別已結束，請先解鎖');continue}
   }else{
    record=records[row.store].get(row.id);if(!record){block(row,'找不到資料');continue}
    row.clientId=row.store==='clients'?record.id:record.clientId||'';row.recordName=row.store==='clients'?[record.code,record.name].filter(Boolean).join(' '):row.store==='cases'?record.title||'案件':(record.date||'')+' 記事';
    const now=current(row.store,record,row.field);row.currentText=display(spec,now);
    if(!same(spec,row.old,now)){row.status='stale';row.reason='原值已變（工作台目前值 '+row.currentText+'）';continue}
    const next=spec.trim?String(row.new).trim():row.new;row.value=next;
    if(same(spec,next,now)){row.status='same';row.reason='無需變更';continue}
    if(spec.required&&next===''){block(row,spec.label+'不可空白');continue}
    if(row.store==='clients'&&row.field==='bookkeepingFee'&&row.new!==''&&row.new<0){block(row,'記帳費不可為負數');continue}
   }
  }
  const groups={periods:[],clients:[],cases:[],calendarNotes:[]},order=periodOrder(periods),byPeriod=new Map();
  const okRows=store=>rows.filter(r=>r.store===store&&r.status==='ok');
  const pcIds=[...new Set(okRows('periodClients').map(r=>r.id))];
  for(const pcId of pcIds){
   const pc=pcs.get(pcId),mine=okRows('periodClients').filter(r=>r.id===pcId),sub={...data,periodClients:(data.periodClients||[]).filter(x=>x.clientId===pc.clientId)},accepted=[];
   for(const unit of unitsFor(pc,mine)){try{policy.planChain({periodId:pc.periodId,steps:[...accepted.map(u=>u.step),unit.step]},sub,at);accepted.push(unit)}catch(e){for(const r of unit.rows)block(r,errorText(e))}}
   if(!accepted.length)continue;if(!byPeriod.has(pc.periodId))byPeriod.set(pc.periodId,[]);byPeriod.get(pc.periodId).push(...accepted);
  }
  for(const [periodId,units] of [...byPeriod.entries()].sort((a,b)=>order(a[0])-order(b[0]))){
   const steps=new Map();for(const unit of units.slice().sort((a,b)=>a.order-b.order)){const key=unit.order+'|'+unit.sig;if(!steps.has(key))steps.set(key,{...unit.step,entries:[]});steps.get(key).entries.push(...unit.step.entries)}
   groups.periods.push({periodId,steps:[...steps.entries()].sort((a,b)=>Number(a[0].split('|')[0])-Number(b[0].split('|')[0])||a[0].localeCompare(b[0])).map(([,step])=>step),pcIds:[...new Set(units.map(u=>u.step.entries[0].pcId))],rowIndexes:units.flatMap(u=>u.rows.map(r=>r.index))});
  }
  for(const id of [...new Set(okRows('clients').map(r=>r.id))]){const list=okRows('clients').filter(r=>r.id===id),record=records.clients.get(id);groups.clients.push({id,fields:Object.fromEntries(list.map(r=>[r.field,r.value])),baseline:Object.fromEntries(list.map(r=>[r.field,current('clients',record,r.field)])),rowIndexes:list.map(r=>r.index)})}
  for(const id of [...new Set(okRows('cases').map(r=>r.id))]){
   const record=records.cases.get(id),fields={},used=[];
   for(const r of okRows('cases').filter(r=>r.id===id)){const draft={...record,...fields,[r.field]:r.value};try{if(casesEngine)casesEngine.planSave({current:record,baseline:record,draft,clients:data.clients||[],at});fields[r.field]=r.value;used.push(r.index)}catch(e){block(r,errorText(e))}}
   if(used.length)groups.cases.push({id,fields,baseline:record,rowIndexes:used});
  }
  for(const id of [...new Set(okRows('calendarNotes').map(r=>r.id))]){const list=okRows('calendarNotes').filter(r=>r.id===id);groups.calendarNotes.push({id,fields:Object.fromEntries(list.map(r=>[r.field,r.value])),baseline:records.calendarNotes.get(id),rowIndexes:list.map(r=>r.index)})}
  const counts={ok:0,stale:0,blocked:0,same:0};for(const r of rows)counts[r.status]++;
  return {rows,groups,counts};
 }
 return {FIELDS,LIMITS,validateFile,evaluate,same,display};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVATSumiSync246};
/* VAT_SUMI_SYNC246_END */
