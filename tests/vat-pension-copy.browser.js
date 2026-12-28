'use strict';
const assert = require('node:assert/strict');
module.exports = async function pensionCopy(p, h) {
  const row = p.locator('.wrow[data-id="synthetic-a"]');
  const month = (i) => '2026-' + String(i).padStart(2, '0');
  const open = async (i) => {
    await p.fill('#wm', month(i));
    await row.locator('[data-k="b勞退（含自提）"]').click();
  };
  const save = async () => {
    await p.click('#modalRoot [data-modal-value="1"]');
    await p.waitForFunction(() => document.querySelector('#wsaved247')?.textContent === '已儲存');
    await p.waitForTimeout(100);
  };
  const select = (i) => p.check('.wdup248 [value="' + month(i) + '"]');
  await p.click('.nav-btn[data-view="wh"]');
  await p.fill('#wm', month(1));
  await row.locator('[data-w=config]').click();
  await p.check('.wform [value="pension"]');
  await save();
  await open(1);
  await p.fill('#wamt', '5000');
  await p.fill('#wself247', '800');
  await p.selectOption('#wstatus', '3');
  await p.click('.wdup248 summary');
  await select(2);
  assert.equal(await p.isChecked('#wcopyself248'), false);
  await p.check('#wcopyamt248');
  const summary = () => p.innerText('#wcopyinfo248');
  assert.match(await summary(), /員工自提不複製/);
  await save();
  await open(2);
  assert.equal(await p.inputValue('#wamt'), '5000');
  assert.equal(await p.inputValue('#wself247'), '', 'Copying the total must not populate the employee amount');
  await p.click('#modalRoot [data-modal-value="0"]');
  for (const [i, total, self] of [
    [3, '', '0'],
    [4, '500', ''],
    [5, '6000', ''],
    [6, '', '150'],
    [7, '', '5200'],
  ]) {
    await open(i);
    await p.fill('#wamt', total);
    await p.fill('#wself247', self);
    await save();
  }
  await open(1);
  await p.click('.wdup248 summary');
  for (const i of [3, 4, 5, 6, 7, 8]) await select(i);
  await p.check('#wcopyself248');
  assert.match(await summary(), /總額不複製/);
  assert.match(await summary(), /員工自提 \$800 → 5 月/);
  await p.check('#wcopyamt248');
  assert.match(await summary(), /總額 \$5,000 → 3、6、8 月/);
  assert.match(await summary(), /員工自提 \$800 → 5、8 月/);
  assert.match(await summary(), /員工自提略過 3、4、6、7 月/);
  await p.fill('#wself247', '400');
  assert.match(await summary(), /員工自提 \$400 → 4、5、8 月/);
  await p.fill('#wself247', '800');
  await p.locator('#wcopyself248').scrollIntoViewIfNeeded();
  await h.screenshot(p, 'pension-copy-preview');
  await save();
  await open(1);
  await p.click('.wdup248 summary');
  assert.equal(await p.isChecked('#wcopyself248'), false);
  await select(9);
  await save();
  const backup = await h.backup(p);
  for (const [i, total, self] of [
    [2, '5000', ''],
    [3, '5000', '0'],
    [4, '500', ''],
    [5, '6000', '800'],
    [6, '5000', '150'],
    [7, '', '5200'],
    [8, '5000', '800'],
    [9, '', ''],
  ]) {
    const item = backup.data.settings[0].monthly246.months[month(i)]['synthetic-a'].items['b勞退（含自提）'];
    assert.equal(item.amount ?? '', total, 'total month ' + i);
    assert.equal(item.employee ?? '', self, 'employee month ' + i);
    assert.equal(item.s, 3);
  }
};
