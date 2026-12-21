'use strict';
const assert = require('node:assert/strict');
module.exports = async function monthly(p, h) {
  const nav = async () => {
    await p.click('.nav-btn[data-view="wh"]');
    await p.fill('#wm', '2026-10');
  };
  const save = async () => {
    await p.click('#modalRoot [data-modal-value="1"]');
    await p.waitForSelector('#modalRoot.show', { state: 'hidden' });
  };
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('VAT_WORKBENCH_DB');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction('contracts', 'readwrite');
    for (const [id, kind] of [
      ['a', 'individual'],
      ['b', 'company'],
      ['c', 'owned'],
    ]) {
      tx.objectStore('contracts').put({
        id: 'sample-' + id,
        title: '合成租約' + id,
        clientId: 'synthetic-' + (id === 'a' ? 'a' : 'b'),
        categoryId: 'lease',
        rental: { kind, name: '測試房東', address: '', contact: '' },
        startDate: '2026-06-01',
        endDate: '2026-10-31',
        closed: false,
        leadMonths: 1,
        reminderEnabled: false,
        task: '',
        note: '',
        version: 1,
        revision: 1,
        taskCompletedAt: '',
        createdAt: '2026-01-01T01:02:03.000Z',
        updatedAt: '2026-01-01T01:02:03.000Z',
        leasePayments:
          id === 'a'
            ? [
                {
                  id: 'm1',
                  date: '2026-10-05',
                  amount: 4000000,
                  residency: 'resident',
                  nhiRule: 'standard',
                  taxActual: null,
                  nhiActual: null,
                  note: '',
                  taxDocument: { status: 'missing', amount: null, date: '', reference: '' },
                },
              ]
            : [],
      });
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  await h.reload(p);
  await nav();
  const row = p.locator('[data-id="synthetic-a"].wrow'),
    tax = row.locator('[data-k="b租賃扣繳"]');
  assert.equal(await p.locator('[data-w=lease]').count(), 1);
  assert.match(await tax.innerText(), /缺件/);
  await p.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (msg) => (window.copied246 = msg) },
    }),
  );
  await row.locator('[data-w=copy]').click();
  const copied = await p.evaluate(() => window.copied246);
  assert.match(copied, /租賃扣繳繳款書/);
  assert.doesNotMatch(copied, /租金匯款單|個人補充保費/);
  await row.locator('[data-w=lease]').click();
  await p.waitForSelector('#leasePayPeriod239');
  assert.equal(await p.inputValue('#leasePayPeriod239'), 'm10');
  await h.reload(p);
  await nav();
  await row.locator('[data-w=config]').click();
  for (const id of ['salary', 'bonus', 'employer']) await p.check('.wform [value="' + id + '"]');
  await save();
  await row.locator('[data-k="d薪資表"]').waitFor();
  assert.equal(await row.locator('[data-k="b個人補充保費"]').count(), 1);
  await tax.click();
  await p.selectOption('#wstatus', '2');
  await p.fill('#wamt', '4000');
  await p.fill('#wdue', '2026-11-10');
  await save();
  await row.locator('.ws2').waitFor();
  await p.click('[data-w=next]');
  assert.equal(await p.locator('[data-w=lease]').count(), 0);
  assert.equal(await row.locator('[data-k="d薪資表"]').count(), 1);
  await p.click('[data-w=prev]');
  await p.click('[data-w=year]');
  await p.click('[data-w=scope][data-scope=overview]');
  assert.equal(await p.locator('.wmonth').count(), 24);
  await p.click('[data-w=year]');
  await p.click('#wcounts [data-i="3"]');
  assert.equal(await p.locator('.wrow').count(), 1);
  for (const width of [1440, 1024, 390, 320]) {
    await p.setViewportSize({ width, height: 920 });
    await p.waitForTimeout(450);
    const overflow = await p.locator('.main').evaluate((el) => el.scrollWidth - el.clientWidth);
    assert(overflow <= 1, 'monthly overflow ' + overflow + ' at ' + width);
    if ([1440, 390].includes(width)) await h.screenshot(p, 'vat246-wh-' + width);
  }
  await p.setViewportSize({ width: 1440, height: 920 });
  await p.click('.nav-btn[data-view=calendar]');
  await p.click('#calendarNextMonth');
  await p.locator('[data-calendar-date="2026-11-10"]').click();
  await p
    .locator('#calendarDrawer .note-content')
    .filter({ hasText: '租賃扣繳' })
    .first()
    .waitFor({ timeout: 3000 });
  await p.keyboard.press('Escape');
  const backup = await h.backup(p);
  assert.equal(
    backup.data.settings[0].monthly246.months['2026-10']['synthetic-a'].items['b租賃扣繳'].amount,
    '4000',
  );
  await nav();
  await tax.click();
  await p.selectOption('#wstatus', '3');
  await save();
  await p.click('.nav-btn[data-view=backup]');
  await p
    .locator('#restoreFile')
    .setInputFiles({
      name: 'test.taxbackup',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
  await p.click('#restoreOverwriteBtn');
  await p.locator('#modalRoot.show').waitFor({ timeout: 2000 });
  await h.download(p, () =>
    p.locator('#modalRoot.show').getByRole('button', { name: '繼續', exact: true }).click(),
  );
  await p.locator('#modalRoot.show').getByRole('button', { name: '確認已保存並覆蓋' }).click();
  await p.locator('.toast').filter({ hasText: '完整還原完成' }).last().waitFor();
  await h.reload(p);
  await nav();
  assert.match(await tax.innerText(), /已收未繳/);
};
