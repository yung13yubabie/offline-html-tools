/* VAT 2.47 record batches: pure planners for cases, clients and contracts. No DOM, storage or clock access.
   Every planner runs the same engine calls as the single-record path, once per record. */
function createVATBatchRecords247(){
 const node=typeof module!=='undefined'&&module.exports;
 const cases=(node?require('./cases-core.js').createCasesEngine219:createCasesEngine219)();
 const contracts=(node?require('./contracts-core.js').createContractsEngine220:createContractsEngine220)();
 const leases=(node?require('./lease-core.js').createLeaseEngine224:createLeaseEngine224)();
 const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const unique=ids=>[...new Set(ids||[])];
 const named=(label,error)=>{const out=Error((label?label+'：':'')+(error?.message||'資料有誤'));if(error?.field)out.field=error.field;return out;};

 /* ---------- Cases ---------- */
 const CASE_LIMIT=500;
 // One new case per customer, identical fields; planSave validates each exactly like the single form.
 function caseCreate({base,clientIds,clients=[],existingIds=[],at,today,makeId}){
  const ids=unique(clientIds);
  if(!ids.length)throw Error('請至少選擇一位客戶');
  if(ids.length>CASE_LIMIT)throw Error('一次最多建立 '+CASE_LIMIT+' 件案件');
  const taken=new Set(existingIds),names=new Map(clients.map(c=>[c.id,c.name||c.code||'']));
  return ids.map(clientId=>{
   const id=makeId();
   if(taken.has(id))throw Error('案件編號已存在，請重新新增');
   taken.add(id);
   try{return cases.planSave({draft:{...copy(base),id,clientId},clients,at,today});}
   catch(error){throw named(names.get(clientId),error);}
  });
 }
 function caseRows(rows,baselines,ids){
  const byId=new Map((rows||[]).map(r=>[r.id,r])),base=new Map((baselines||[]).map(r=>[r.id,r]));
  return unique(ids).map(id=>{
   const current=byId.get(id)||null,baseline=base.get(id)||null;
   if(!current)throw Error((baseline?.title||'案件')+'：案件已被刪除，請重新整理');
   return {current,baseline};
  });
 }
 // Status change, including close (done) and cancel; completedAt and reminder rules come from planSave.
 function caseStatus({rows,baselines,ids,status,clients=[],at,today}){
  if(!cases.statuses.includes(status))throw Error('請選擇有效的案件狀態');
  const list=caseRows(rows,baselines,ids);
  if(!list.length)throw Error('請至少選擇一件案件');
  const records=[],unchanged=[];
  for(const {current,baseline} of list){
   try{
    cases.assertBaseline(current,baseline);
    if(current.status===status){unchanged.push(current.id);continue;}
    records.push(cases.planSave({current,baseline,draft:{...copy(current),status},clients,at,today}));
   }catch(error){throw named(current.title,error);}
  }
  return {records,unchanged};
 }
 // Only reminders that are due now, the same rows the single 確認 button is offered for.
 function caseAck({rows,baselines,ids,clients=[],at,now}){
  const list=caseRows(rows,baselines,ids);
  if(!list.length)throw Error('請至少選擇一件案件');
  return list.map(({current,baseline})=>{
   try{
    if(!cases.reminderDue(current,now))throw Error('提醒已確認、已停止或尚未到時間，請重新開啟');
    return cases.acknowledge({current,baseline,clients,at});
   }catch(error){throw named(current.title,error);}
  });
 }

 /* ---------- Clients ---------- */
 const SHIP_TYPES=['便利帶','便利箱','掛號','親送','交換','其他'];
 const ADDRESS_SOURCES=['設籍地','聯絡地','client'],RECIPIENT_SOURCES=['負責人','聯絡人','client'];
 const BUSINESS=['','執行業務','暫停'];
 const validDate=value=>typeof value==='string'&&cases.date(value);
 function fee(raw){
  const text=String(raw??'').normalize('NFKC').trim();
  if(!text)return '';
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text))throw Error('記帳費請填 0 以上的數字，最多兩位小數');
  const value=Number(text.replace(/,/g,''));
  if(!Number.isFinite(value)||value>999999999999)throw Error('記帳費超出範圍');
  return value;
 }
 function stickerInt(raw,label){
  const text=String(raw??'').normalize('NFKC').trim();
  if(!/^[+-]?\d{1,7}$/.test(text))throw Error(label+'請輸入整數');
  return Number(text);
 }
 // Validates the form choices. Undefined keys are left unchanged.
 function clientPatch(raw={},{couriers=[]}={}){
  const out={};
  if(raw.courier!==undefined){if(raw.courier!==''&&!couriers.includes(raw.courier))throw Error('請選擇設定中的快遞方式');out.courier=raw.courier;}
  if(raw.shipType!==undefined){if(raw.shipType!==''&&!SHIP_TYPES.includes(raw.shipType))throw Error('請選擇有效的寄送種類');out.shipType=raw.shipType;}
  if(raw.addressSource!==undefined){if(!ADDRESS_SOURCES.includes(raw.addressSource))throw Error('請選擇有效的地址來源');out.addressSource=raw.addressSource;}
  if(raw.recipientSource!==undefined){if(!RECIPIENT_SOURCES.includes(raw.recipientSource))throw Error('請選擇有效的收件人來源');out.recipientSource=raw.recipientSource;}
  if(raw.filingMethod!==undefined){const v=String(raw.filingMethod).trim();if(v.length>60)throw Error('申報方式最多 60 字');out.filingMethod=v;}
  if(raw.bookkeepingFee!==undefined)out.bookkeepingFee=fee(raw.bookkeepingFee);
  if(raw.business!==undefined){
   const {status,pauseStart='',pauseEnd=''}=raw.business;
   if(!BUSINESS.includes(status))throw Error('請選擇有效的營業狀態');
   if(status==='暫停'){
    if(pauseStart&&!validDate(pauseStart)||pauseEnd&&!validDate(pauseEnd))throw Error('暫停起訖日期格式錯誤');
    if(pauseStart&&pauseEnd&&pauseEnd<pauseStart)throw Error('暫停迄日不可早於起日');
   }
   out.business={status,pauseStart,pauseEnd};
  }
  if(raw.sticker!==undefined){
   const {mode,value,reason=''}=raw.sticker;
   if(!['set','add'].includes(mode))throw Error('請選擇貼紙調整方式');
   const n=stickerInt(value,mode==='set'?'貼紙數量':'貼紙增減');
   if(mode==='set'&&n<0)throw Error('貼紙數量請輸入 0 以上的整數');
   if(mode==='add'&&n===0)throw Error('貼紙增減不可為 0');
   if(String(reason).length>120)throw Error('貼紙調整原因最多 120 字');
   out.sticker={mode,value:n,reason:String(reason).trim()};
  }
  if(!Object.keys(out).length)throw Error('請至少選擇一項要修改的資料');
  return out;
 }
 const stickers=c=>Math.max(0,Math.floor(Number(c?.stickerCount||0)));
 const ship=x=>({type:x?.type||'',addressSource:x?.addressSource||'',addressText:x?.addressText||'',recipientSource:x?.recipientSource||'',recipientName:x?.recipientName||'',note:x?.note||'',sent:!!x?.sent,sentDate:x?.sentDate||''});
 // Same rule as the client form: keep the stored text when the source is unchanged, else use the client's own data.
 const shipValue=(source,previous,stored,fallback)=>source===previous&&stored?stored:source?String(fallback||'').trim():'';
 function applyClient(client,patch,{at,periodId='',makeId,addressOf=c=>c.address||'',recipientOf=()=>''}){
  const next=copy(client),changes=[];
  if(patch.courier!==undefined&&(next.courier||'')!==patch.courier){next.courier=patch.courier;changes.push('快遞方式');}
  const shipKeys=['shipType','addressSource','recipientSource'];
  if(shipKeys.some(key=>patch[key]!==undefined)){
   const old=ship(next.shippingPreset||{}),preset={...old};delete preset.sent;delete preset.sentDate;
   if(patch.shipType!==undefined)preset.type=patch.shipType;
   if(patch.addressSource!==undefined){preset.addressText=shipValue(patch.addressSource,old.addressSource,old.addressText,addressOf(next));preset.addressSource=patch.addressSource;}
   if(patch.recipientSource!==undefined){preset.recipientName=shipValue(patch.recipientSource,old.recipientSource,old.recipientName,recipientOf(next));preset.recipientSource=patch.recipientSource;}
   const before=ship(client.shippingPreset||{}),after=ship(preset);
   if(!same(before,after)){
    next.shippingPreset=after;
    next.shippingSettingHistory=(Array.isArray(next.shippingSettingHistory)?next.shippingSettingHistory:[]).concat({id:makeId('csh'),changedAt:at,periodId,old:before,next:after});
    changes.push('寄送設定');
   }
  }
  if(patch.filingMethod!==undefined&&(next.filingMethod||'')!==patch.filingMethod){next.filingMethod=patch.filingMethod;changes.push('申報方式');}
  if(patch.bookkeepingFee!==undefined){
   const old=next.bookkeepingFee===''||next.bookkeepingFee==null?'':Number(next.bookkeepingFee);
   if(old!==patch.bookkeepingFee){next.bookkeepingFee=patch.bookkeepingFee;changes.push('記帳費');}
  }
  if(patch.business){
   const {status,pauseStart,pauseEnd}=patch.business,explicit=status!=='';
   const before=[next.businessStatus||'',next.businessStatusExplicit===true,next.pauseStart||'',next.pauseEnd||''];
   next.businessStatus=status;next.businessStatusExplicit=explicit;
   if(status==='暫停'){next.pauseStart=pauseStart;next.pauseEnd=pauseEnd;}
   if(!same(before,[next.businessStatus,next.businessStatusExplicit,next.pauseStart||'',next.pauseEnd||'']))changes.push('營業狀態');
  }
  if(patch.sticker){
   const before=stickers(next),value=patch.sticker.mode==='set'?patch.sticker.value:before+patch.sticker.value;
   if(value<0)throw Error('貼紙不足，目前 '+before+' 張，無法減少 '+(-patch.sticker.value)+' 張');
   next.stickerCount=value;
   next.stickerHistory=Array.isArray(next.stickerHistory)?next.stickerHistory:[];
   if(before!==value){
    next.stickerHistory=next.stickerHistory.concat({id:makeId('stk'),changedAt:at,change:value-before,balance:value,reason:patch.sticker.reason||'客戶庫批次調整',periodId});
    changes.push('貼紙');
   }
  }
  if(changes.length)next.updatedAt=at;
  return {next,changes};
 }
 function clientBatch({rows,baselines,ids,patch,at,periodId,makeId,addressOf,recipientOf}){
  const byId=new Map((rows||[]).map(r=>[r.id,r])),base=new Map((baselines||[]).map(r=>[r.id,r])),records=[],unchanged=[];
  const list=unique(ids);
  if(!list.length)throw Error('請至少選擇一位客戶');
  for(const id of list){
   const current=byId.get(id),baseline=base.get(id);
   if(!current)throw Error((baseline?.name||'客戶')+'：客戶已被刪除，請重新開啟');
   if(!baseline||!same(current,baseline))throw Error((current.name||'客戶')+'：資料已由其他視窗更新，請重新開啟');
   let result;
   try{result=applyClient(current,patch,{at,periodId,makeId,addressOf,recipientOf});}catch(error){throw named(current.name,error);}
   if(result.changes.length)records.push(result.next);else unchanged.push(id);
  }
  return {records,unchanged};
 }
 // Period 記帳費 entries for window.vatBulk246 (action 'bookkeeping'): skip rows that would not change.
 function bookkeepingEntries(pcs,clientIds,value){
  const ids=new Set(clientIds),entries=[],skipped=[];
  for(const pc of pcs||[]){
   if(!ids.has(pc.clientId))continue;
   const name=pc.snapshot?.name||pc.clientId;
   if(pc.notApplicable){skipped.push({pcId:pc.id,name,reason:'本期不適用'});continue;}
   const books=(pc.fees||[]).filter(f=>f.name==='記帳費');
   const unchanged=value===''?!books.length:books.length===1&&Number(books[0].amount||0)===value;
   if(unchanged){skipped.push({pcId:pc.id,name,reason:'本期記帳費已相同'});continue;}
   entries.push({pcId:pc.id,value:value===''?'':String(value)});
  }
  return {entries,skipped};
 }

 /* Client list export: same columns as the import template, so the file can be imported again. */
 const EXPORT_HEADERS=['名稱','代號','營業項目','狀態','暫停起日','暫停迄日','記帳費','聯繫地址','快遞方式','寄送種類','貼紙數量','地址來源','實際寄送地址','收件人來源','實際收件人','寄送備註','申報方式','客戶備註'];
 function clientTable(clients,{status=c=>c.businessStatus||''}={}){
  const most=Math.max(5,...clients.map(c=>(c.contacts||[]).length));
  const headers=[...EXPORT_HEADERS];
  for(let i=1;i<=most;i++)headers.push('聯絡人'+i,'稱謂'+i,'聯繫方式'+i);
  const rows=clients.map(c=>{
   const sh=ship(c.shippingPreset||{}),contacts=(c.contacts||[]).flatMap(x=>[x.name||'',x.title||'',x.contact||'']);
   const book=c.bookkeepingFee===''||c.bookkeepingFee==null?'':Number(c.bookkeepingFee);
   const row=[c.name||'',c.code||'',c.businessItem||'',status(c),c.pauseStart||'',c.pauseEnd||'',book,c.address||'',c.courier||'',sh.type,stickers(c),sh.addressSource,sh.addressText,sh.recipientSource,sh.recipientName,sh.note,c.filingMethod||'',c.note||'',...contacts];
   while(row.length<headers.length)row.push('');
   return row;
  });
  return {headers,rows};
 }
 const xmlText=value=>String(value).replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const column=index=>{let n=index+1,s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;};
 // Files for the app's own makeZip(); numbers stay numbers, text keeps leading zeros.
 function xlsxFiles({headers,rows},sheetName='客戶清單'){
  const cell=(value,ref)=>typeof value==='number'&&Number.isFinite(value)?`<c r="${ref}"><v>${value}</v></c>`:`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value??'')}</t></is></c>`;
  const xml=[headers,...rows].map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>cell(v,column(ci)+(ri+1))).join('')}</row>`).join('');
  const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return [
   {name:'[Content_Types].xml',data:head+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'},
   {name:'_rels/.rels',data:head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
   {name:'xl/workbook.xml',data:head+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xmlText(sheetName).slice(0,31)}" sheetId="1" r:id="rId1"/></sheets></workbook>`},
   {name:'xl/_rels/workbook.xml.rels',data:head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'},
   {name:'xl/worksheets/sheet1.xml',data:head+`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xml}</sheetData></worksheet>`}
  ];
 }

 /* ---------- Contracts ---------- */
 // Same readiness as contractRefsReady237, read from the transaction's own rows.
 function refsReady(row,{rows,clients,categories}){
  if(!clients.some(c=>c.id===row.clientId)||![...contracts.builtins,...categories].some(t=>t.id===row.categoryId))return false;
  if(!row.previousContractId)return true;
  const previous=rows.find(r=>r.id===row.previousContractId);
  return previous?.clientId===row.clientId&&row.startDate>previous.endDate;
 }
 function taskEligible(row,action,data,today){
  const renewed=contracts.successors(data.rows).has(row.id);
  if(!refsReady(row,data))return '客戶、類別或上期連結待核對';
  if(renewed)return '已續約，請到下一期處理';
  if(action==='complete')return contracts.isDue(row,today,false)?'':'尚未到提醒日、未啟用或已完成';
  return row.taskCompletedAt&&!row.closed&&row.reminderEnabled&&!contracts.owned(row)?'':'待辦尚未完成或已停止';
 }
 function checkedRows(data,baselines,ids,allowEmpty=false){
  const byId=new Map(data.rows.map(r=>[r.id,r])),base=new Map((baselines||[]).map(r=>[r.id,r]));
  const list=unique(ids);
  if(!list.length&&!allowEmpty)throw Error('請至少選擇一筆合約');
  return list.map(id=>{
   const current=byId.get(id),baseline=base.get(id);
   if(!current)throw Error((baseline?.title||'合約')+'：合約已被刪除，請重新整理');
   try{contracts.assertBaseline(current,baseline);}catch(error){throw named(current.title,error);}
   return current;
  });
 }
 function finish(data,records){
  const edited=new Set(records.map(r=>r.id));
  contracts.validateLinks([...data.rows.filter(r=>!edited.has(r.id)),...records],{changedIds:edited});
  return records;
 }
 // Complete or reopen to-dos: updateTask per contract, then the same normalize + link checks as writeContract220.
 function contractTasks({rows,clients,categories,baselines,ids,action,today,at}){
  if(!['complete','reopen'].includes(action))throw Error('未知的待辦操作');
  const data={rows,clients,categories};
  const records=checkedRows(data,baselines,ids).map(current=>{
   try{
    const reason=taskEligible(current,action,data,today);
    if(reason)throw Error(reason);
    const result=contracts.updateTask({current,baseline:current,at,today,completed:action==='complete'});
    contracts.normalize(result,{clients,categories});
    return result;
   }catch(error){throw named(current.title,error);}
  });
  return finish(data,records);
 }
 const resave=(current,changes,data,at,categories=data.categories)=>{
  try{return contracts.save({draft:{...copy(current),...changes},current,baseline:current,clients:data.clients,categories,at,previousContractId:current.previousContractId});}
  catch(error){throw named(current.title,error);}
 };
 // Move selected contracts into an existing category or a new one named by the user.
 function contractMove({rows,clients,categories,baselines,ids,categoryId='',categoryName='',at}){
  const data={rows,clients,categories},options=[...categories],adds=[];
  let target=[...contracts.builtins,...categories].find(t=>t.id===categoryId);
  if(categoryName){
   target=contracts.categoryFor(categoryName);
   if(!contracts.builtins.some(t=>t.id===target.id)&&!options.some(t=>t.id===target.id)){options.push(target);adds.push(target);}
   else target=[...contracts.builtins,...options].find(t=>t.id===target.id);
  }
  if(!target)throw Error('請選擇有效的合約類別');
  const records=[],unchanged=[];
  for(const current of checkedRows(data,baselines,ids)){
   if(current.categoryId===target.id){unchanged.push(current.id);continue;}
   records.push(resave(current,{categoryId:target.id},data,at,options));
  }
  return {records:finish(data,records),adds,removes:[],target,unchanged};
 }
 /* Rename or merge one custom category. Category ids are derived from names, so a rename is
    a move of every contract to the new name's id and removal of the old record. */
 function categoryChange({rows,clients,categories,baselines,fromId,toName='',toId='',at}){
  if(contracts.builtins.some(t=>t.id===fromId))throw Error('內建類別「租約」「其他」不可改名或合併');
  const from=categories.find(t=>t.id===fromId);
  if(!from)throw Error('類別已不存在，請重新開啟');
  const data={rows,clients,categories};
  let target;
  if(toName)target=contracts.categoryFor(toName);
  else target=[...contracts.builtins,...categories].find(t=>t.id===toId);
  if(!target)throw Error('請選擇要合併到的類別');
  const members=rows.filter(r=>r.categoryId===fromId),expected=(baselines||[]).filter(r=>r.categoryId===fromId);
  if(members.length!==expected.length||members.some(r=>!expected.some(b=>b.id===r.id)))throw Error('此類別的合約已由其他分頁更新，請重新開啟');
  if(target.id===fromId){
   if(target.name===from.name)throw Error('新名稱與原名稱相同');
   // Same id after normalisation (for example full-width letters): only the display name changes.
   checkedRows(data,baselines,members.map(r=>r.id),true);
   return {records:[],adds:[],updates:[{...copy(from),name:target.name}],removes:[],target,moved:0};
  }
  const existing=[...contracts.builtins,...categories].find(t=>t.id===target.id),options=categories.filter(t=>t.id!==fromId);
  const adds=existing?[]:[target];
  if(!existing)options.push(target);
  const current=checkedRows(data,baselines,members.map(r=>r.id),true);
  const records=current.map(row=>resave(row,{categoryId:target.id},data,at,options));
  return {records:finish(data,records),adds,updates:[],removes:[fromId],target:existing||target,moved:records.length};
 }

 /* Rent invoice review for one VAT period across company leases. */
 const reviewable=row=>!!row?.lease&&!contracts.owned(row)&&row.rental?.kind!=='individual'&&!!row.startDate&&!!row.endDate;
 function rentRowsInRange(record,rates,{start,end}){
  if(!reviewable(record))return [];
  let periods;
  try{periods=leases.calculate(record,rates);}catch{return [];}
  return periods.flatMap(period=>period.rentRows).filter(row=>row.begin>=start&&row.begin<=end);
 }
 // Same three actions and rules as the per-contract 逐月租金核對 batch buttons.
 function rentReview(record,keys,kind,{rates=[],start,end}){
  if(!['match','missing','clear'].includes(kind))throw Error('未知的核對操作');
  const lease=record.lease,wanted=new Set(keys);
  const rows=rentRowsInRange(record,rates,{start,end}).filter(row=>wanted.has(row.key)&&!row.invoice);
  if(!rows.length)return {lease,count:0,hadActual:false};
  if(kind==='match'&&rows.some(row=>row.actual===null&&row.base===null))throw named(record.title,Error('有勾選月份尚未設定租金，請先補填實開或月租。'));
  const entries=new Map((lease.rentMonths||[]).map(entry=>[entry.key,entry]));
  let count=0;
  for(const row of rows){
   if(kind==='match'&&row.actual!==null)continue;
   count++;
   if(kind==='clear'){entries.delete(row.key);continue;}
   entries.set(row.key,{key:row.key,status:kind==='match'?'issued':'missing',actual:kind==='match'?row.base:null,basis:lease.rentBasis});
  }
  let next;
  try{next=leases.normalize({...copy(lease),rentMonths:[...entries.values()]},record.startDate,record.endDate);}
  catch(error){throw named(record.title,error);}
  return {lease:next,count,hadActual:rows.some(row=>row.actual!==null)};
 }
 function rentBatch({rows,clients,categories,baselines,selection,kind,rates,start,end,at}){
  const data={rows,clients,categories},byContract=new Map();
  for(const {contractId,key} of selection||[]){if(!byContract.has(contractId))byContract.set(contractId,[]);byContract.get(contractId).push(key);}
  const records=[];let months=0;
  for(const current of checkedRows(data,baselines,[...byContract.keys()])){
   const plan=rentReview(current,byContract.get(current.id),kind,{rates,start,end});
   if(!plan.count)continue;
   months+=plan.count;
   records.push(resave(current,{lease:plan.lease},data,at));
  }
  return {records:finish(data,records),months};
 }

 return {CASE_LIMIT,caseCreate,caseStatus,caseAck,SHIP_TYPES,clientPatch,applyClient,clientBatch,bookkeepingEntries,clientTable,xlsxFiles,
  refsReady,taskEligible,contractTasks,contractMove,categoryChange,reviewable,rentRowsInRange,rentReview,rentBatch};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createVATBatchRecords247};
