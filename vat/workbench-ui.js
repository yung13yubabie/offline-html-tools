/* VAT_WORKBENCH_UI214_START — no external fonts, assets or runtime dependencies. */
function vatElement214(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!=null)el.textContent=String(text);return el;}
function vatReferenceMoney214(raw){return raw==null||String(raw).trim()===''||!Number.isFinite(Number(raw))?'尚未設定':money(Number(raw))+' 元';}
function vatClientFacts214(pc,master){
 const snapshot=pc.snapshot||{},liveContacts=Array.isArray(master?.contacts)&&master.contacts.length>0,contacts=liveContacts?{...snapshot,contacts:master.contacts}:snapshot;
 const reference=master?master.bookkeepingFee:snapshot.bookkeepingFee;
 return [
  {label:'本期地址',value:String(snapshot.address||'').trim()||'尚未設定',empty:!String(snapshot.address||'').trim()},
  {label:liveContacts?'聯絡人（客戶庫）':'聯絡人（本期資料）',value:String(contactSummary(contacts)||'').trim()||'尚未設定',empty:!String(contactSummary(contacts)||'').trim()},
  {label:'本期記帳費',value:vatReferenceMoney214(bookkeepingFeeOf(pc)),financial:true},
  {label:master?'客戶庫預設記帳費':'本期快照預設記帳費',value:vatReferenceMoney214(reference),financial:true,empty:reference==null||String(reference).trim()===''}
 ];
}
function renderClientOverview214(){
 const head=$('#workDetail .detail-head'),pc=state.periodClients.find(x=>x.id===state.selectedPCId&&x.periodId===state.periodId);if(!head||!pc)return;
 const title=head.querySelector('.detail-title'),copy=title?.parentElement;if(!title||!copy||copy.querySelector('.vat-client-identity214'))return;
 const c=pc.snapshot||{},master=clientById(pc.clientId)||null,identity=vatElement214('div','vat-client-identity214'),heading=vatElement214('div','vat-client-heading214');
 heading.append(vatElement214('h2','detail-title',c.name||'未命名客戶'));
 if(c.code)heading.append(vatElement214('span','vat-client-code214',c.code));
 if(pc.notApplicable)heading.append(vatElement214('span','vat-client-state214','本期不適用'));
 identity.append(heading);
 if(c.businessItem)identity.append(vatElement214('p','vat-client-business214',c.businessItem));
 const facts=vatElement214('dl','vat-client-facts214');facts.setAttribute('aria-label','客戶與本期資料');
 for(const item of vatClientFacts214(pc,master)){
  const row=vatElement214('div','vat-client-fact214'+(item.financial?' is-financial':'')+(item.empty?' is-empty':''));row.append(vatElement214('dt','',item.label),vatElement214('dd','',item.value));facts.append(row);
 }
 identity.insertAdjacentHTML('beforeend',clientProfile239(periodProfile239(pc,master),'detail'));
 identity.append(facts);copy.insertBefore(identity,title);
 // Remove only the old title and its two immediate metadata lines. Keep live controls,
 // the portfolio strip and any feature content mounted elsewhere in this container.
 let next=title.nextElementSibling;for(let i=0;i<2&&next?.classList.contains('small');i++){const old=next;next=old.nextElementSibling;old.remove();}title.remove();
}
const renderWorkDetailBefore214Visual=renderWorkDetail;
renderWorkDetail=function(){const result=renderWorkDetailBefore214Visual();renderClientOverview214();return result;};
/* VAT_WORKBENCH_UI214_END */

// Customer-wide guidance is independent of work notes and shipping instructions.
const filingMethods239=['簽證','所得','書審','其他'];
function filingChoices239(clients){
 return [...new Set([...filingMethods239,...clients.map(c=>c.filingMethod).filter(Boolean)])];
}
function filingEditor239(client){
 const method=client?.filingMethod||'',custom=method&&!filingMethods239.includes(method);
 return `<div class="field"><label for="mFilingMethod">申報方式</label>
   <select class="select" id="mFilingMethod"><option value="">未設定</option>${filingMethods239.map(v=>
    preShipOption291(v,v,custom?'其他':method)).join('')}</select></div>
  <div class="field span-2" id="mFilingCustomField" ${custom||method==='其他'?'':'hidden'}>
   <label for="mFilingCustom">其他申報方式（選填）</label>
   <input class="input" id="mFilingCustom" value="${esc(custom?method:'')}"></div>`;
}
function readFilingMethod239(){
 const method=$('#mFilingMethod').value;
 return method==='其他'?($('#mFilingCustom').value.trim()||method):method;
}
function periodProfile239(pc,master=clientById(pc.clientId)){
 // Use the whole source so a cleared master value never revives an old note.
 const source=master||pc.snapshot||{};
 return {filingMethod:source.filingMethod||'',note:source.note||'',fromSnapshot:!master};
}
function clientProfile239(profile,mode='list'){
 const {filingMethod,note,fromSnapshot}=profile;
 if(!filingMethod&&!note&&mode==='card')return '';
 const badge=filingMethod?`<span class="filing-method239">申報方式 · ${esc(filingMethod)}</span>`:
  '<span class="muted">申報方式未設定</span>';
 const text=note?`<span class="client-note239"><b>備註</b> ${esc(note)}</span>`:'';
 return `<div class="client-profile239 profile-${mode}">${badge}${fromSnapshot?'<span class="muted">期別快照</span>':''}${text}</div>`;
}
