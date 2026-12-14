/* This optional ledger is independent of lease dates, invoices and tax calculations. */
function rentDifference244({due,paid}){
 if(due===null||paid===null)return '待核對';
 return paid===due?'已核對':(paid<due?'尚差 ':'溢付 ')+leaseMoney224(Math.abs(due-paid));
}
function ownedSummary244(row){
 const ledger=row.ownedRent244;
 if(!ledger?.enabled||!ledger.rows.length)return '';
 const last=ledger.rows.at(-1),open=ledger.rows.filter(r=>r.due===null||r.due!==r.paid).length;
 return `<span class="owned-summary244">${esc(last.month)} 租金 · ${rentDifference244(last)}${open?' · 共 '+open+' 月待核':''}</span>`;
}
function mountOwnedRent244(draft){
 const panel=vatElement214('div','rent244');panel.hidden=true;
 $('#ownedHint242').after(panel);
 panel.innerHTML=`<label><input type="checkbox" id="enableRent244"> 啟用租金核對（選填）</label><small class="muted"> 停用會隱藏並保留核對紀錄</small>
 <div id="rentBody244"><div id="rentRows244"></div><button type="button" class="btn small" id="addRent244">＋ 新增月份</button></div>`;
 const toggle=$('#enableRent244'),body=$('#rentBody244'),list=$('#rentRows244'),saved=draft.ownedRent244;
 toggle.checked=!!saved?.enabled;
 const read=el=>({month:el.querySelector('[type=month]').value,due:leaseEngine224.amount(el.querySelector('.due244').value),paid:leaseEngine224.amount(el.querySelector('.paid244').value)});
 function add(r={}){
  const el=vatElement214('div','rent-row244');
  el.innerHTML=`<label>月份<input class="input" type="month" value="${esc(r.month||'')}"></label>
  <label>應付（元）<input class="input due244" inputmode="decimal" value="${leaseEngine224.format(r.due)}"></label>
  <label>實付（元）<input class="input paid244" inputmode="decimal" value="${leaseEngine224.format(r.paid)}"></label>
  <output></output><button class="btn small" type="button">移除</button>`;
  el.lastChild.onclick=()=>el.remove();
  el.oninput=()=>{try{el.querySelector('output').textContent=rentDifference244(read(el));}catch(e){el.querySelector('output').textContent=e.message;}};
  list.append(el);el.oninput();
 }
 saved?.rows.forEach(add);
 $('#addRent244').onclick=()=>add();
 toggle.onchange=()=>{body.hidden=!toggle.checked;if(toggle.checked&&!list.childElementCount)add({month:localDate().slice(0,7)});};
 toggle.onchange();
 return {
  show:visible=>panel.hidden=!visible,
  snapshot:()=>[toggle.checked,...[...list.querySelectorAll('input')].map(n=>n.value)],
  collect(){
   const rows=[...list.children].map(read).filter(r=>r.month||r.due!=null||r.paid!=null);
   if(!toggle.checked&&!rows.length)return undefined;
   return {enabled:toggle.checked,rows};
  }
 };
}
