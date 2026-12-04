'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');

async function compact(p){
 await p.context().grantPermissions(['clipboard-read','clipboard-write']);
 await p.reload();
 const act=k=>p.locator('[data-action="'+k+'"]').first().click(), nav=k=>p.locator('#nav-'+k).click();
 const csv='科目,日期,傳票號碼,摘要,借方,貸方\n資產(借),113-01-01,J1,租金,1250.25,0\n資產(借),114-01-01,J2,租金,-250.25,0\n資產(借),114-02-01,J3,退租金,0,60\n另一科目(借),114-03-01,J4,租金,-250.25,0\n';
 await p.locator('#fileInput').setInputFiles({name:'rows.csv',mimeType:'text/csv',buffer:Buffer.from('\uFEFF'+csv)});
 await act('import');await p.locator('#datasetStats').waitFor();
 const check=async(label,expected,source)=>{
   const actual=await p.locator('#output').inputValue();assert.equal(actual,expected,label);await act('copy');assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),expected,label+' clipboard');
   const dl=p.waitForEvent('download');await act('download');const file=await dl;const audit=fs.readFileSync(await file.path(),'utf8');assert.match(audit,/rows\.csv/);assert.match(audit,source);};
 await p.locator('#summaryKeywords').fill('租金');await act('analyze');await act('classify');
 await check('1 摘要整合','借方：租金(1,000)\n貸方：租金(60)',/Sheet1 第4列/);
 await p.locator('[data-group-title]').first().fill('房租支出');await check('1 人工標題','借方：房租支出(1,000)\n貸方：房租支出(60)',/房租支出/);
 await nav('offset');await act('offset');await check('2 全部未沖銷','租金(1,250.25)、租金(-250.25)、退租金(-60)',/Sheet1 第4列/);
 await p.locator('[data-leg-select]').first().check();await check('2 勾選','租金(1,250.25)',/Sheet1 第4列/);
 await nav('search');await p.locator('#searchKeyword').fill('租金');await p.locator('#searchKeyword').press('Enter');await p.locator('#searchSide').selectOption('credit');
 await check('3 只查貸方','退租金(60)',/Sheet1 第4列/);
 await p.locator('#searchKeyword').fill('不存在');await p.locator('#searchKeyword').press('Enter');assert.equal(await p.locator('#output').inputValue(),'');assert.equal(await p.locator('#copyButton').isDisabled(),true);assert.equal(await p.locator('#downloadButton').isEnabled(),true);
 await nav('years');await act('compare');await check('4 年度','113 年 · 借方：租金(1,250.25)\n114 年\n借方：租金(-250.25)\n貸方：退租金(60)',/Sheet1 第4列/);
 await nav('duplicates');await p.locator('#duplicateType').selectOption('amount');
 await act('duplicates');
 await check('5 同摘要同額','租金(-250.25)、租金(-250.25)',/Sheet1 第5列/);
}

async function duplicateFilters(p){
 await p.reload();
 const header='項目,日期,傳票號碼,摘要,借方,貸方\n';
 const rows=[['','空科測試',7],['甲科', '共通月租',10],['乙科','共通月租',10],['丙科','共通運費',10],['丁科','共通運費',10],['甲科','重寄',25],['甲科','重寄',25],['孤立科','其他',7]];
 const csv=header+rows.map(([a,s,v],i)=>[a,'114-01-01','V'+String(i+1000),s,v,0].join(',')).join('\n');
 await p.locator('#fileInput').setInputFiles({name:'duplicate-fixture.csv',mimeType:'text/csv',buffer:Buffer.from('\uFEFF'+csv)});
 await p.locator('#importButton').click();await p.locator('#fileBadge').filter({hasText:'duplicate-fixture.csv'}).waitFor();await p.locator('#nav-duplicates').click();
 await p.locator('[data-action="duplicates"]').click();await p.locator('#duplicatesFacet47 > summary').click();
 const cards=p.locator('#duplicateResults .dup-card'),sel=p.locator('#duplicateSummarySelect'),clear=p.locator('#clearDuplicateFilters'),items=p.locator('#duplicatesItemChips');
 assert.equal(await cards.count(),2);assert.match(await cards.first().innerText(),/甲科、乙科/);assert.match(await cards.nth(1).innerText(),/丙科、丁科/);
 assert.equal(await items.getByRole('button',{name:/孤立科/}).count(),1);
 await items.getByRole('button',{name:/孤立科/}).click();assert.equal(await cards.count(),0);
 await items.getByRole('button',{name:/全部科目/}).click();assert.equal(await cards.count(),2);
 await items.getByRole('button',{name:/甲科/}).click();assert.equal(await cards.count(),1);assert.match(await cards.first().innerText(),/乙科/);
 await cards.first().getByRole('button',{name:'篩選摘要：共通月租',exact:true}).first().click();assert.equal(await sel.inputValue(),'共通月租');
 await cards.first().locator('summary').first().click();assert.equal(await cards.first().locator('article.record').count(),2);assert.match(await cards.first().locator('article.record').nth(1).innerText(),/對照科目/);
 await clear.click();assert.equal(await cards.count(),2);assert.equal(await sel.inputValue(),'');
 await p.locator('#duplicateType').selectOption('keyword');await p.locator('#duplicateKeyword').fill('共通');await p.locator('[data-action="duplicates"]').click();
 assert.equal(await cards.count(),1);await cards.first().getByRole('button',{name:'篩選摘要：共通運費'}).first().click();assert.equal(await sel.inputValue(),'共通運費');assert.match(await cards.first().innerText(),/甲科、乙科、丙科、丁科/);
 await cards.first().locator('summary').first().click();
 assert.match(await cards.first().innerText(), /命中摘要/);
 assert.match(await cards.first().innerText(), /同組對照摘要/);
 await clear.click();await p.locator('#duplicateType').selectOption('amount');await p.locator('#duplicateKeyword').fill('');await p.locator('#duplicateScopeSelect').selectOption('same');await p.locator('[data-action="duplicates"]').click();
 assert.equal(await cards.count(),1);assert.match(await cards.first().innerText(),/重寄/);await sel.selectOption({label:'重寄'});assert.equal(await cards.count(),1);
 await p.locator('#nav-search').click();const input=p.locator('#searchKeyword'),sitems=p.locator('#searchItemChips');
 await input.fill('共通月租');await input.press('Enter');await p.locator('#searchFacet47 > summary').click();assert.equal(await sitems.isVisible(),true);
 assert.equal(await sitems.locator('[data-item-index]').count(),2);
 await sitems.getByRole('button',{name:/甲科/}).click();assert.equal(await p.locator('#searchCount').innerText(),'1 筆');
 assert.match(await p.locator('#crossResults').innerText(),/乙科/);
 await sitems.getByRole('button',{name:/全部科目/}).click();assert.equal(await p.locator('#searchCount').innerText(),'2 筆');
 await input.fill('空科測試');await input.press('Enter');assert.match(await sitems.innerText(),/Sheet1/);
 await input.fill('查無此摘要');await input.press('Enter');assert.equal(await sitems.locator('[data-item-index]').count(),0);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
}

async function compactWorkspace(p){
 const nav=mode=>p.locator('#nav-'+mode).click();
 const act=action=>p.locator('[data-action="'+action+'"]').first().click();
 const view=id=>p.locator('[aria-controls="'+id+'"]');
 const checkOutput=async disabled=>{
  assert.equal(await p.locator('#copyButton').isDisabled(),disabled);
  assert.equal(await p.locator('#downloadButton').isDisabled(),disabled);
 };
 await p.reload();await act('demo');await p.locator('#datasetStats').waitFor();
 await act('analyze');assert.match(await p.locator('#keywordPreview47').innerText(),/電話費 5 筆.*其他 1 筆/);
 await act('classify');
 const source=p.locator('#summaryGroups .record-source').first();
 await source.locator('summary').click();
 await p.locator('#summaryGroups [data-entry-select]').first().check();
 assert(await source.getAttribute('open')!==null);
 assert(await p.locator('#summaryGroups [data-group-select]').first().evaluate(box=>box.indeterminate));
 await p.locator('#summaryGroups [data-group-title]').first().fill('合成改名');
 assert.match(await p.locator('#batchTarget').innerText(),/合成改名/);
 await p.locator('#summaryKeywords').fill('郵資');await checkOutput(true);

 await nav('offset');await p.locator('#offsetItem').selectOption({label:'應付費用(貸) (6 筆)'});await act('offset');
 assert.equal(await p.locator('#pendingCount').innerText(),'4 組');
 await act('reject-pair');assert.equal(await p.locator('#pendingCount').innerText(),'3 組');
 await act('restore-candidate47');assert.equal(await p.locator('#pendingCount').innerText(),'4 組');
 await act('confirm-pair');await view('offsetComplete').click();await act('unpair');
 await view('offsetRemaining').click();await p.locator('#amountTarget').fill('不合法');await act('amount-search');
 assert(await p.locator('#amountError47').isVisible());
 await p.locator('#amountTarget').fill('1250');await act('amount-search');await act('select-hits');
 await act('amount-clear');assert.equal(await p.locator('#offsetRemaining input:checked').count(),2);
 await act('clear-offset-selection47');assert.equal(await p.locator('#offsetRemaining input:checked').count(),0);

 await nav('search');await p.locator('#searchKeyword').fill('電話費');await p.locator('#searchKeyword').press('Enter');
 assert.equal(await p.locator('#searchCount').innerText(),'10 筆');await checkOutput(false);
 await p.locator('#searchKeyword').fill('停車費');await p.locator('#searchSide').selectOption('credit');
 assert.match(await p.locator('#searchScope').innerText(),/電話費/);await checkOutput(true);
 await act('cross-scan');assert.equal(await p.locator('#searchKeyword').inputValue(),'停車費');
 await p.locator('#searchKeyword').press('Enter');assert.match(await p.locator('#searchScope').innerText(),/停車費/);

 await nav('years');await p.locator('#yearItem').selectOption({label:'應付費用(貸) (6 筆)'});
 assert.deepEqual(await p.locator('#baseYear option').allTextContents(),['不指定基準','114 年']);
 await act('compare');assert.match(await p.locator('.year-total47').innerText(),/113 年\s+無明細\s+—\s+—/);
 await act('years-available');assert(await p.locator('#years [data-action=compare]').isDisabled());

 await nav('duplicates');await act('duplicates');await p.locator('#duplicatesFacet47 > summary').click();
 await p.locator('#duplicatesItemQuery').fill('郵電費');
 assert.match(await p.locator('#duplicatesItemChips').innerText(),/郵電費/);
 await act('clear-duplicate-filters');assert.equal(await p.locator('#duplicatesItemQuery').inputValue(),'');
 await p.locator('#duplicateType').selectOption('amount');await checkOutput(true);
 await act('duplicates');await checkOutput(false);
 const postal=p.locator('#duplicatesItemChips button').filter({hasText:'郵電費'});
 await postal.click();assert.match(await p.locator('#output').inputValue(),/〔命中〕.*〔對照〕/s);

 await p.setViewportSize({width:390,height:844});
 try{
  await nav('amountCombo');await p.locator('#comboTarget').fill('1201');await p.locator('#comboSubmit').click();
  await p.getByText(/最接近 2 組/).waitFor();assert(await p.locator('#comboCopyPanel').isHidden());
  await p.locator('[data-combo-pick]').nth(1).click();assert(await p.locator('#comboCopyPanel').isVisible());
  assert.equal(await p.locator('#comboCopyText').inputValue(),'11302電話費(1,200)');
  await nav('summary');await view('summaryOriginal').click();
  assert(await p.locator('#summaryOriginal').isVisible());assert(await p.locator('#summaryGroups').isHidden());
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await p.setViewportSize({width:1440,height:1000});}
}

module.exports={compact,duplicateFilters,compactWorkspace};
