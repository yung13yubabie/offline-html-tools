/* One per-client index shared by previews, the batch filter and TXT rendering. */
let missingIndex244;
function missingSources244(pc){
 const day=localDate(),requests=state.officeRequests,contracts=state.contracts;
 if(!missingIndex244||missingIndex244.requests!==requests||missingIndex244.contracts!==contracts||missingIndex244.day!==day){
  const map=new Map(),renewed=contractEngine220.successors(contracts||[]);
  const entry=id=>{if(!map.has(id))map.set(id,{office:[],expiry:[]});return map.get(id);};
  for(const r of requests||[])for(const m of r.members)if(m.status!=='done')entry(m.clientId).office.push('• '+r.title+'（'+officeStatus244[m.status]+'）');
  for(const row of contracts||[]){
   if(row.taskCompletedAt||!expiryEligible242(row,renewed.has(row.id),0,day)||!contractRefsReady237(row))continue;
   const address=row.rental?.address||clientById(row.clientId)?.address;
   entry(row.clientId).expiry.push('• '+[row.title,address,expiryPeriod242(row)].filter(Boolean).join('｜')+'，請確認續約或提供新約。');
  }
  missingIndex244={requests,contracts,day,map};
 }
 const extra=missingIndex244.map.get(pc.clientId);
 const office=extra?.office||[],expiry=extra?.expiry||[],accounting=accPendingDocs(pc).length;
 return {office,expiry,accounting,any:!!(accounting||office.length||expiry.length)};
}
function missingText244(pc){
 if(!pc)return '目前沒有待補文件。';
 const {office,expiry,accounting}=missingSources244(pc);
 const lines=accounting?[accMissingText(pc)]:[];
 if(office.length)lines.push('【事務所交辦】\n'+office.join('\n'));
 if(expiry.length)lines.push('【合約即將到期】\n'+expiry.join('\n'));
 return lines.join('\n\n')||'目前沒有待補文件。';
}
function matchesMissing244(pc,mode){
 if(!mode||mode==='all')return true;
 const s=missingSources244(pc);
 return mode==='any'?s.any:mode==='none'?!s.any:mode==='accounting'?s.accounting>0:s[mode]?.length>0;
}
const scopeSets244=new WeakMap();
function inScope244(record,id){
 const ids=record?.recipientIds;
 if(ids==null)return true;
 if(!Array.isArray(ids))return false;
 if(!scopeSets244.has(ids))scopeSets244.set(ids,new Set(ids));
 return scopeSets244.get(ids).has(id);
}
function allowed244(t,id){
 return !!t&&inScope244(t,id)&&inScope244(notificationTypeById(t.typeId),id);
}
const selectedExports244=()=>$$('.txt-template-choice:checked').map(n=>templateById(n.value)).filter(Boolean);
function prepareRecipient244(t,id){
 const pc=state.periodClients.find(p=>p.id===id&&p.periodId===state.periodId);
 if(pc&&!pc.notApplicable&&allowed244(t,pc.clientId)){
  if(t.typeId!==COLLECTION_TYPE211)return true;
  const days=String((Date.parse(pc.appointmentDate)-Date.parse(localDate()))/86400000);
  const target=collectionTarget213(localDate(),days);
  if(collectionMatches213([pc],state.periodId,target,(state.settings.receiptStatuses||[]).filter(s=>s.complete).map(s=>s.id)).length){
   collectionState213.days=days;return true;
  }
 }
 toast('該客戶目前不符合通知條件，請確認名單與日期');return false;
}
const onlyCollection244=()=>selectedExports244().every(t=>t.typeId===COLLECTION_TYPE211);
// A cross-period request or lease may concern a customer not yet in this period.
// Expose a read-only contact only to missing-document notices. Never write a ledger row.
function missingContacts244(pcs){
 if(!currentPeriod())return pcs;
 const existing=new Set(pcForPeriod().map(pc=>pc.clientId));
 const additions=[];
 for(const c of state.clients){
  if(existing.has(c.id))continue;
  const pc={id:'missing244:'+state.periodId+':'+c.id,periodId:state.periodId,clientId:c.id,snapshot:c,contactOnly244:true};
  if(missingSources244(pc).any)additions.push(pc);
 }
 return pcs.concat(additions);
}
function exportRows244(){
 const rows=pcForPeriod().filter(pc=>!pc.notApplicable);
 return selectedExports244().some(t=>t.typeId===ACCOUNT_MISSING_TYPE)?missingContacts244(rows):rows;
}
function resolveNotice244(ids,rows){
 const map=new Map(rows.map(pc=>[pc.id,pc]));
 return ids.map(id=>map.get(id)).filter(Boolean);
}
function exportAllowed244(t,pc){
 if(pc.contactOnly244&&t.typeId!==ACCOUNT_MISSING_TYPE)return false;
 if(t.typeId===COLLECTION_TYPE211&&!collectionMatches213([pc],state.periodId,collectionDate213(),(state.settings.receiptStatuses||[]).filter(s=>s.complete).map(s=>s.id)).length)return false;
 return allowed244(t,pc.clientId)&&matchesMissing244(pc,$('#exportMissing244')?.value)&&(t.typeId!==ACCOUNT_MISSING_TYPE||missingSources244(pc).any);
}
function eligibleOptions244(){
 const templates=selectedExports244();
 return pc=>templates.length?templates.some(t=>exportAllowed244(t,pc)):matchesMissing244(pc,$('#exportMissing244')?.value);
}
function scopeDialog244(kind,source=null,edit=false){
 const isType=kind==='type',duplicate=!!source&&!edit;
 const parent=isType?null:notificationTypeById(source?.typeId||state.selectedNotificationTypeId);
 if(!isType&&!parent)return;
 const records=state.clients.filter(c=>inScope244(parent,c.id));
 const id=isType?'newTypeName':duplicate?'dupTemplateName':'newTemplateName';
 const label=isType?'通知類型':'模板',title=(edit?'調整':duplicate?'複製':'新增')+label+'與對象';
 const initial=source?.recipientIds??parent?.recipientIds??[];
 const all=edit&&source.recipientIds==null;
 const reset=guardedWorkspaceModal(title,`<label class="field">${label}名稱<input class="input" id="${id}" maxlength="200" value="${esc((source?.name||'')+(duplicate?' 副本':''))}" ${edit&&!isType?'readonly':''}></label>
 <label class="field">通知對象<select class="select" id="scopeMode244"><option value="specific">指定客戶</option><option value="all" ${all?'selected':''}>${parent?.recipientIds!=null?'沿用類型名單':'全部客戶（含日後新增）'}</option></select></label>
 <p class="small muted">${isType?'此類型下所有模板都會遵守這份名單。':'通知預覽、提醒和批量輸出都會套用此範圍。'}</p>
 ${clientPicker244(records,initial)}`,async()=>{
  const name=$('#'+id).value.trim(),recipientIds=$('#scopeMode244').value==='specific'?pickedIds244():null;
  if(!name)throw Error('請輸入名稱');
  if(!recipientIds?.length&&recipientIds!==null)throw Error('請至少指定一位客戶');
  const at=nowISO(),base=edit?source:{id:uid(isType?'nt':'tpl'),builtIn:false,enabled:true,createdAt:at};
  const row={...base,name,recipientIds,updatedAt:at};
  if(!isType&&!edit)Object.assign(row,{typeId:parent.id,text:source?.text??BUILTIN_TEMPLATE_TEXT[parent.id]??'',remindersEnabled:!!source?.remindersEnabled,reminders:clone(source?.reminders||[]).map(r=>({...r,id:uid('rem')})),...(source?{tone:noticeTone212(source)}:{})});
  await put(isType?'notificationTypes':'templates',row);
  state.selectedNotificationTypeId=isType?row.id:parent.id;state.selectedTemplateId=isType?null:row.id;
  state.mergeClientIds=[];state.mergeSalutation='';state.noticeMode='single';
  await loadAll();renderTemplates();toast('已儲存通知對象');
 },'scopeError244');
 wirePicker244();
 const mode=$('#scopeMode244');mode.onchange=()=>$('.picker244').hidden=mode.value==='all';mode.onchange();reset();
}
const addNotificationType=()=>scopeDialog244('type');
const editNotificationType=()=>scopeDialog244('type',notificationTypeById(state.selectedNotificationTypeId),true);
const addTemplate=()=>scopeDialog244('template');
const duplicateTemplate=()=>scopeDialog244('template',selectedTemplate());
function scopeButtons244(type,t){
 const edit=$('#editNotificationTypeBtn');
 if(type&&!type.builtIn)edit.textContent='編輯類型與對象';
 if(type?.recipientIds!=null)$('#manageTypeMeta').textContent+=` · 指定 ${type.recipientIds.length} 家`;
 $('#scopeEdit244')?.remove();
 if(!t||t.builtIn)return;
 const count=state.clients.filter(c=>allowed244(t,c.id)).length;
 const btn=vatElement214('button','btn small',t.recipientIds==null&&type?.recipientIds==null?'通知對象 · 全部客戶':`通知對象 · 指定 ${count} 家`);
 btn.id='scopeEdit244';btn.type='button';btn.onclick=()=>scopeDialog244('template',t,true);$('#templateStatusText').after(btn);
}
const originalNoticePCs244=noticePCs;
noticePCs=function(){
 const t=selectedTemplate(),base=originalNoticePCs244(),pcs=t?.typeId===ACCOUNT_MISSING_TYPE?missingContacts244(base):base;
 return t?pcs.filter(pc=>allowed244(t,pc.clientId)):pcs;
};
function noticeReady244(){
 const t=selectedTemplate();
 if(!t)return false;
 const ids=state.noticeMode==='merge'?state.mergeClientIds||[]:[state.templatePCId];
 if(!ids.length)return false;
 const eligible=new Set(noticePCs().map(pc=>pc.id));
 return ids.every(id=>eligible.has(id));
}
const previewBefore244=refreshTemplatePreview;
refreshTemplatePreview=function(){
 previewBefore244();
 const t=selectedTemplate(),ready=noticeReady244();
 let hint=$('#scopeHint244');
 if(!hint){
  hint=vatElement214('p','small muted');hint.id='scopeHint244';hint.setAttribute('role','status');
  $('#noticeContextBar .card-b').append(hint);
 }
 hint.hidden=true;
 if(t&&!ready){
  $('#templatePreview').value='';$('#copyNoticeBtn').disabled=true;
  hint.textContent=noticePCs().length?'請勾選合併通知的客戶。':'沒有符合條件的客戶，請檢查期別、通知對象及日期。';
  hint.hidden=collectionActive213();
 }else if(t?.typeId===ACCOUNT_MISSING_TYPE){
  const ids=state.noticeMode==='merge'?state.mergeClientIds:[state.templatePCId];
  const items=resolveNotice244(ids,noticePCs()).map(missingSources244);
  const count=fn=>items.reduce((sum,item)=>sum+fn(item),0);
  hint.textContent=`帳務待補 ${count(x=>x.accounting)} 筆　交辦未完成 ${count(x=>x.office.length)} 筆　合約即將到期 ${count(x=>x.expiry.length)} 份`;
  hint.hidden=false;
 }
};
const copyBefore244=copyNotice;
copyNotice=async function(){
 if(!noticeReady244()){toast('請確認本期符合通知範圍的客戶');return;}
 return copyBefore244();
};
const remindersBefore244=templateReminderEvents;
templateReminderEvents=function(pid=state.periodId){
 return remindersBefore244(pid).flatMap(event=>{
  const t=templateById(event.templateId);
  if(t?.recipientIds==null&&notificationTypeById(t?.typeId)?.recipientIds==null)return [event];
  return pcForPeriod(pid).filter(pc=>!pc.notApplicable&&(!event.pcId||pc.id===event.pcId)&&allowed244(t,pc.clientId))
   .map(pc=>({...event,id:event.id+':'+pc.id,pcId:pc.id,client:pc.snapshot?.name,code:pc.snapshot?.code}));
 });
};
