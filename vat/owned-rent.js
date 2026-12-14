/* Optional monthly entries supply the personal payment editor without creating a lease term. */
function ownedChecking245(){
 return $('#contract-lessorKind220')?.value==='owned'&&!!$('#enableRent244')?.checked;
}
function ownedPaid245(row,payments){
 if(row.paid!==null)return row.paid;
 const linked=payments.filter(p=>p.date<=localDate()&&p.coverageMonths?.length===1&&p.coverageMonths[0]===row.month);
 return linked.length?linked.reduce((amount,p)=>amount+p.amount,0):null;
}
function ownedRows245(record){
 return (record.ownedRent244?.rows||[]).map(r=>({...r,paid:ownedPaid245(r,record.leasePayments||[])}));
}
function ownedDocuments245(record){
 if(!record.ownedRent244?.enabled||!record.leasePayments?.length)return '';
 const p=contractEngine220.leaseProgress(record,localDate());
 return `<span class="lease-docs240">${documentProgress240('扣繳單',p.tax,p.count)}${documentProgress240('健保單',p.nhi,p.count)}</span>`;
}
function rentDifference244({due,paid}){
 if(due===null||paid===null)return '待核對';
 return paid===due?'已核對':(paid<due?'尚差 ':'溢付 ')+leaseMoney224(Math.abs(due-paid));
}
function ownedSummary244(row){
 const ledger=row.ownedRent244;
 if(!ledger?.enabled||!ledger.rows.length)return '';
 const rows=ownedRows245(row),last=rows.at(-1),open=rows.filter(r=>r.due===null||r.due!==r.paid).length;
 return `<span class="owned-summary244">${esc(last.month)} 租金 · ${rentDifference244(last)}${open?' · 共 '+open+' 月待核':''}</span>`;
}
function mountOwnedRent244(draft){
 const panel=vatElement214('div','rent244');panel.hidden=true;
 $('#ownedHint242').after(panel);
 panel.innerHTML=`<label><input type="checkbox" id="enableRent244"> 啟用租金核對（選填）</label><small class="muted"> 停用會隱藏並保留核對紀錄</small>
 <div id="rentBody244">
 <p class="small muted">實付留空時會加總單獨連結此月的實際給付。手填實付只供對帳，不會新增給付或計算扣費。</p>
 <div id="rentRows244"></div><div class="bar244"><button type="button" class="btn small" id="addRent244">＋ 新增月份</button>
 <button type="button" class="btn primary" id="ownedReview245">給付、扣繳與健保核對</button></div></div>`;
 const toggle=$('#enableRent244'),body=$('#rentBody244'),list=$('#rentRows244'),saved=draft.ownedRent244;
 toggle.checked=!!saved?.enabled;
 let payments=draft.leasePayments||[];
 const read=el=>({month:el.querySelector('[type=month]').value,due:leaseEngine224.amount(el.querySelector('.due244').value),paid:leaseEngine224.amount(el.querySelector('.paid244').value)});
 function add(r={}){
  const el=vatElement214('div','rent-row244');
  el.innerHTML=`<label>月份<input class="input" type="month" value="${esc(r.month||'')}"></label>
  <label>應付（元）<input class="input due244" inputmode="decimal" value="${leaseEngine224.format(r.due)}"></label>
  <label>實付（元）<input class="input paid244" inputmode="decimal" value="${leaseEngine224.format(r.paid)}"></label>
  <output></output><button class="btn small" type="button">移除</button>`;
  el.lastChild.onclick=()=>{el.remove();list.dispatchEvent(new Event('input',{bubbles:true}));};
  el.oninput=()=>{try{const r=read(el),paid=ownedPaid245(r,payments);
   el.querySelector('output').textContent=(r.paid===null&&paid!==null?'給付 '+leaseMoney224(paid)+' · ':'')+rentDifference244({...r,paid});}catch(e){el.querySelector('output').textContent=e.message;}};
  list.append(el);el.oninput();
 }
 saved?.rows.forEach(add);
 $('#addRent244').onclick=()=>add();
 $('#ownedReview245').onclick=()=>$('#lease-tab-review').click();
 toggle.onchange=()=>{body.hidden=!toggle.checked;if(toggle.checked&&!list.childElementCount)add({month:localDate().slice(0,7)});};
 toggle.onchange();
 return {
  show:visible=>panel.hidden=!visible,
  reconcile(rows){payments=rows;for(const el of list.children)el.oninput();},
  periods(){
   const rows=this.collect()?.rows||[];
   if(rows.some(r=>!r.month)||new Set(rows.map(r=>r.month)).size!==rows.length)throw Error('請檢查核對月份，不能空白或重複');
   return [{rentRows:rows.sort((a,b)=>a.month.localeCompare(b.month)).map(r=>({key:r.month,begin:r.month+'-01',base:r.due}))}];
  },
  snapshot:()=>[toggle.checked,...[...list.querySelectorAll('input')].map(n=>n.value)],
  collect(){
   const rows=[...list.children].map(read).filter(r=>r.month||r.due!=null||r.paid!=null);
   if(!toggle.checked&&!rows.length)return undefined;
   return {enabled:toggle.checked,rows};
  }
 };
}
