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
 await check('5 同摘要同額','租金(-250.25)、租金(-250.25)',/Sheet1 第5列/);
}

async function duplicateFilters(p){
 await p.reload();
 const header='項目,日期,傳票號碼,摘要,借方,貸方\n';
 const rows=[['','空科測試',7],['甲科', '共通月租',10],['乙科','共通月租',10],['丙科','共通運費',10],['丁科','共通運費',10],['甲科','重寄',25],['甲科','重寄',25],['孤立科','其他',7]];
 const csv=header+rows.map(([a,s,v],i)=>[a,'114-01-01','V'+String(i+1000),s,v,0].join(',')).join('\n');
 await p.locator('#fileInput').setInputFiles({name:'duplicate-fixture.csv',mimeType:'text/csv',buffer:Buffer.from('\uFEFF'+csv)});
 await p.locator('#importButton').click();await p.locator('#fileBadge').filter({hasText:'duplicate-fixture.csv'}).waitFor();await p.locator('#nav-duplicates').click();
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
 await input.fill('共通月租');await input.press('Enter');assert.equal(await sitems.isVisible(),true);
 assert.equal(await sitems.locator('[data-item-index]').count(),2);
 await sitems.getByRole('button',{name:/甲科/}).click();assert.equal(await p.locator('#searchCount').innerText(),'1 筆');
 assert.match(await p.locator('#crossResults').innerText(),/乙科/);
 await sitems.getByRole('button',{name:/全部科目/}).click();assert.equal(await p.locator('#searchCount').innerText(),'2 筆');
 await input.fill('空科測試');await input.press('Enter');assert.match(await sitems.innerText(),/Sheet1/);
 await input.fill('查無此摘要');await input.press('Enter');assert.equal(await sitems.locator('[data-item-index]').count(),0);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
}

module.exports={compact,duplicateFilters};
