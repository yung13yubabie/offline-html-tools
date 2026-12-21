(function monthlyWithholding() {
  const host = $('#view-wh'),
    month = $('#wm'),
    query = $('#wquery');
  month.value = localDate().slice(0, 7);
  let filter = 0,
    annual = false;
  const groups = [
    ['salary', '薪資', '薪資表', '薪資扣繳'],
    ['pension', '薪資自提（勞退）', '薪資表、勞退計算名冊', '勞退（含自提）'],
    ['bonus', '四倍獎金', '獎金發放明細、健保投保資料', '', 1],
    ['part', '兼職薪資', '兼職給付明細', '兼職扣繳', 1],
    ['employer', '雇主補充保費', '薪資表、健保投保資料', '投保單位補充保費'],
    ['prof', '執行業務', '勞務報酬單或執業收據', '執行業務扣繳', 1],
    ['interest', '利息', '利息支付明細', '利息扣繳', 1],
    ['div', '股利', '股利分配明細', '股利扣繳', 1],
    ['other', '其他所得', '領據或付款證明', '其他所得扣繳'],
  ];
  const labels = ['待確認', '缺件', '已收未繳', '完成', '不適用'],
    filters = ['全部', '待確認', '缺件', '待繳', '完成'];
  const baseText = '您好，{客戶} {月份}的扣繳資料還缺以下項目，麻煩您協助提供，謝謝！\n{缺件}';
  const data = () => state.settings.monthly246 || {};
  const fmt = (m) => leaseYear224(m.slice(0, 4)) + ' ' + Number(m.slice(5)) + ' 月';
  function profile(c, m) {
    const hist = data().clients?.[c.id] || {};
    return (
      hist[
        Object.keys(hist)
          .filter((x) => x <= m)
          .sort()
          .pop()
      ] || { keys: [] }
    );
  }
  function record(c, m) {
    return data().months?.[m]?.[c.id] || {};
  }
  // Contract status is read from the live ledger. A receipt check is not proof of payment.
  function leases(c, m) {
    return contracts220()
      .filter((l) => l.clientId === c.id && l.rental?.kind === 'individual')
      .map((l) => {
        const payments = (l.leasePayments || []).filter((x) => x.date.slice(0, 7) === m);
        const scheduled =
          (!l.startDate || l.startDate.slice(0, 7) <= m) &&
          m <= l.endDate.slice(0, 7) &&
          (!l.closed || m < localDate().slice(0, 7));
        if (!payments.length && !scheduled) return null;
        const label = l.rental.name || l.title;
        const summary = {};
        for (const part of ['tax', 'nhi']) {
          const due = payments.filter(
            (x) =>
              leaseWithholding238.calculate(x)[part] ||
              x[part + 'Actual'] ||
              x[part + 'Document']?.amount ||
              x[part + 'Document']?.status === 'missing',
          );
          const missing = due.some((x) => x[part + 'Document']?.status === 'missing');
          const checked = due.filter(
            (x) =>
              x[part + 'Document']?.status === 'checked' &&
              x[part + 'Document'].amount === leaseWithholding238.calculate(x)[part],
          ).length;
          summary[part] = {
            missing,
            required: due.length,
            checked,
            hint: !payments.length
              ? '待給付資料'
              : !due.length
                ? '無應扣紀錄'
                : missing
                  ? '缺單'
                  : checked + '/' + due.length + ' 已核',
          };
        }
        return { id: l.id, label, title: l.title, count: payments.length, ...summary };
      })
      .filter(Boolean);
  }
  function leaseLinks(rows) {
    if (!rows.length) return '';
    return (
      '<div class="wleases">' +
      rows
        .map(
          (x) =>
            '<button class="btn" data-w="lease" data-lease="' +
            esc(x.id) +
            '">' +
            esc(x.title) +
            (x.label !== x.title ? ' · ' + esc(x.label) : '') +
            ' ↗　' +
            x.count +
            ' 筆給付 · 稅 ' +
            x.tax.hint +
            ' · 健保 ' +
            x.nhi.hint +
            '</button>',
        )
        .join('') +
      '</div>'
    );
  }
  function review(id, m) {
    openContract220(id);
    $('#lease-tab-review')?.click();
    const year = $('#leasePayYear238'),
      period = $('#leasePayPeriod239');
    if (year && period) {
      year.value = m.slice(0, 4);
      year.dispatchEvent(new Event('change'));
      period.value = 'm' + Number(m.slice(5));
      period.dispatchEvent(new Event('change'));
    }
  }
  function items(c, m, linked = leases(c, m)) {
    const p = profile(c, m),
      r = record(c, m),
      a = new Map(),
      sources = [];
    function add(name, bill = false) {
      if (name && !a.has((bill ? 'b' : 'd') + name))
        a.set((bill ? 'b' : 'd') + name, {
          name,
          bill,
          ...r.items?.[(bill ? 'b' : 'd') + name],
          s: r.items?.[(bill ? 'b' : 'd') + name]?.s ?? 0,
          key: (bill ? 'b' : 'd') + name,
        });
    }
    for (const x of linked) {
      const key = 'rent:' + x.id,
        v = r.items?.[key];
      a.set(key, { ...v, name: '租金匯款單或收據 · ' + x.label, bill: false, key, s: v?.s ?? 0 });
      if (!x.count || x.tax.required) add('租賃扣繳', true);
      if (!x.count || x.nhi.required) sources.push('租賃');
    }
    for (const [id, title, docs, bill, health] of groups)
      if (p.keys.includes(id) || r.extra?.includes(id)) {
        docs.split('、').forEach((x) => add(x));
        if (!p.skip?.includes(id) || r.extra?.includes(id)) add(bill, true);
        if (health) sources.push(title);
      }
    if (sources.length) {
      add('個人補充保費', true);
      a.get('b個人補充保費').sources = sources.join('、');
    }
    for (const [part, key] of [
      ['tax', 'b租賃扣繳'],
      ['nhi', 'b個人補充保費'],
    ]) {
      const x = a.get(key);
      if (!x || r.items?.[key]) continue;
      if (linked.some((l) => l[part].missing)) x.s = 1;
    }
    for (const obj of [p, r])
      for (const t of ['docs', 'bills'])
        for (const x of (obj[t] || '').split(/[、,，\n]/)) add(x.trim(), t === 'bills');
    for (const [key, v] of Object.entries(r.items || {}))
      if (!a.has(key) && v.s !== 4)
        a.set(key, { key, name: v.name || key.slice(1), bill: key[0] === 'b', ...v, old: true });
    return [...a.values()];
  }
  function stats(c, m) {
    const linked = leases(c, m),
      all = items(c, m, linked),
      active = all.filter((x) => x.s !== 4),
      done = active.filter((x) => x.s === 3).length;
    return {
      c,
      linked,
      all,
      n: active.length,
      done,
      flags: [
        true,
        ...[0, 1, 2].map((s) => active.some((x) => x.s === s)),
        active.length > 0 && done === active.length,
      ],
    };
  }
  // A month appears in the received range only when a person has confirmed the slip.
  const yearMonth = (year, i) => year + '-' + String(i + 1).padStart(2, '0');
  const money247 = (n) => Number(n).toLocaleString('zh-TW');
  const marks = ['待', '缺', '收', '繳', '免'];
  let start = 1,
    end = 12,
    scope = 'bill',
    kind = '',
    focus = '',
    issuesOnly = false;
  function spanText(cells, include, lo = 1, hi = 12) {
    const chunks = [];
    for (let i = lo - 1; i < hi; i++) {
      if (!include(cells[i])) continue;
      let first = i + 1;
      while (i + 1 < hi && include(cells[i + 1])) i++;
      chunks.push(first === i + 1 ? String(first) : first + '–' + (i + 1));
    }
    return chunks.length ? chunks.join('、') + ' 月' : '—';
  }
  function collectYear(c, yr) {
    const lines = new Map();
    for (let i = 0; i < 12; i++) {
      const m = yearMonth(yr, i);
      for (const x of items(c, m)) {
        if (!lines.has(x.key))
          lines.set(x.key, { key: x.key, name: x.name, bill: x.bill, cells: Array(12).fill(null) });
        lines.get(x.key).cells[i] = x;
      }
    }
    const saved = data().audit?.[yr]?.[c.id] || {};
    for (const k of Object.keys(saved))
      if (!lines.has(k)) lines.set(k, { key: k, bill: true, name: k.slice(1), cells: Array(12).fill(null) });
    return [...lines.values()].map((line) => ({ ...line, book: saved[line.key] }));
  }
  function totals(line, lo, hi) {
    const active = line.cells.slice(lo - 1, hi).filter((x) => x && x.s !== 4);
    const done = active.filter((x) => x.s === 3);
    const entered = done.filter((x) => x.amount !== '' && x.amount != null);
    const sum = entered.reduce((a, x) => a + Number(x.amount), 0);
    const complete = active.length > 0 && active.length === done.length && entered.length === done.length;
    const delta = line.book == null ? null : sum - Number(line.book);
    return {
      active: active.length,
      done: done.length,
      missing: done.length - entered.length,
      sum,
      complete,
      delta,
    };
  }
  // Change a client's records together in one settings transaction.
  function writeEntry(d, c, m, key, value) {
    const r = (((d.months ??= {})[m] ??= {})[c.id] ??= {});
    (r.items ??= {})[key] = value;
  }
  function batchYear(c, yr, article) {
    const indexes = Array.from({ length: end - start + 1 }, (_, i) => i + start - 1);
    const shown = new Set([...article.querySelectorAll('tbody tr[data-k]')].map((r) => r.dataset.k));
    const lines = collectYear(c, yr).filter((l) => shown.has(l.key));
    const targets = [];
    const content = lines
      .map((line) => {
        const checks = indexes
          .map((i) => {
            const x = line.cells[i],
              allowed = x && x.s !== 3 && x.s !== 4;
            const id = allowed ? targets.push({ x, m: yearMonth(yr, i) }) - 1 : -1;
            return (
              '<label title="' +
              esc(x ? labels[x.s] : '未設定') +
              '"><input type="checkbox" ' +
              (allowed ? 'value="' + id + '"' : 'disabled ' + (x?.s === 3 ? 'checked' : '')) +
              '><span>' +
              (i + 1) +
              '月</span><small>' +
              (!x ? '—' : x.s === 3 ? '已核' : labels[x.s]) +
              '</small></label>'
            );
          })
          .join('');
        return (
          '<fieldset class="wbatch248"><legend>' +
          esc(line.name) +
          '</legend><button type="button" class="btn small" data-toggle-row>整列勾選</button><div>' +
          checks +
          '</div></fieldset>'
        );
      })
      .join('');
    let selected = [];
    dialog(
      c.name + ' · ' + leaseYear224(yr) + '核對',
      '<div class="wmeta">只處理目前顯示的' +
        (scope === 'bill' ? '繳款書' : '單據') +
        '。已完成、不適用及未設定的月份會略過。保留原金額、日期及備註。</div>' +
        '<div class="wx"><button class="btn" type="button" id="wcheckall248">' +
        (start === 1 && end === 12 ? '勾選全年' : '勾選 ' + start + '–' + end + ' 月') +
        '</button><button class="btn" type="button" id="wclear248">取消勾選</button></div>' +
        content +
        '<div id="wsummary248" class="wsummary248" role="status"></div>',
      () => {
        if (!selected.length) return;
        persist((d) => {
          for (const { m, x } of selected)
            writeEntry(d, c, m, x.key, { ...record(c, m).items?.[x.key], name: x.name, s: 3 });
        });
      },
    );
    $('#modalRoot .modal-foot').prepend($('#wsummary248'));
    const boxes = (root) => [...root.querySelectorAll('.wbatch248 input:not(:disabled)')];
    const sync = () => {
      selected = boxes(document)
        .filter((b) => b.checked)
        .map((b) => targets[+b.value]);
      const save = $('#modalRoot [data-modal-value="1"]');
      save.disabled = !selected.length;
      save.textContent = scope === 'bill' ? '確認已繳' : '確認收齊';
      const warn = selected.filter((t) => t.x.s === 1).length;
      $('#wsummary248').textContent =
        '將更新 ' +
        selected.length +
        ' 筆' +
        (warn ? '，其中 ' + warn + ' 筆原為缺件' : '') +
        (scope === 'bill' ? '。請確認款項均已繳納。' : '。');
    };
    function apply(list, value) {
      for (const b of list) b.checked = value;
      sync();
    }
    $('#wcheckall248').onclick = () => apply(boxes(document), true);
    $('#wclear248').onclick = () => apply(boxes(document), false);
    for (const row of document.querySelectorAll('.wbatch248')) {
      row.onchange = sync;
      row.querySelector('button').onclick = () => {
        const list = boxes(row);
        apply(list, !list.every((b) => b.checked));
      };
    }
    sync();
  }

  function copyMonths(c, m, x) {
    const line = collectYear(c, m.slice(0, 4)).find((l) => l.key === x.key);
    const isLease = x.key.startsWith('rent:') || x.key === 'b租賃扣繳' || x.key === 'b個人補充保費';
    const cells = line.cells
      .map((cell, i) => {
        const d = yearMonth(m.slice(0, 4), i);
        const locked = d === m || cell?.s === 3 || cell?.s === 4 || (!cell && isLease);
        const text = d === m ? '本筆' : cell ? labels[cell.s] : isLease ? '—' : '新增';
        return (
          '<label><input type="checkbox" value="' +
          d +
          '" ' +
          (locked ? 'disabled' : '') +
          '><span>' +
          (i + 1) +
          '月</span><small>' +
          esc(text) +
          '</small></label>'
        );
      })
      .join('');
    return (
      '<details class="wdup248"><summary>複製到其他月份</summary><div class="wbatch248"><p class="wmeta">複製狀態，保留各月原有的繳款日、提醒日和備註。已完成及不適用月份不變。「新增」只新增這個項目。</p><button id="wrest248" type="button" class="btn small">勾選其餘月份</button><div>' +
      cells +
      '</div></div>' +
      (x.key === 'b勞退（含自提）'
        ? '<label class="wcheck"><input type="checkbox" id="wcopyamt248">複製繳款單總額，只填空白欄位</label>' +
          '<label class="wcheck"><input type="checkbox" id="wcopyself248">另複製員工自提額，只填空白欄位</label>' +
          '<p class="wmeta">自提額已含在總額內。請逐月確認自提額相同，且目的月份有足夠的繳款單總額。</p>'
        : x.bill
          ? '<label class="wcheck"><input type="checkbox" id="wcopyamt248">同額月份一併填入金額，只填空白欄位</label>'
          : '') +
      '<div class="wsummary248" id="wcopyinfo248" role="status"></div></details>'
    );
  }
  function copyPlan(c, m, x) {
    const list = [...document.querySelectorAll('.wdup248 .wbatch248 input:checked:not(:disabled)')].map(
      (b) => b.value,
    );
    // Empty inputs have no value. Both numeric and string zero are intentional entries.
    const blank = (value) => value == null || value === '';
    const amount = $('#wamt')?.value,
      employee = $('#wself247')?.value;
    const copyAmount = $('#wcopyamt248')?.checked && !blank(amount);
    const copyEmployee = x.key === 'b勞退（含自提）' && $('#wcopyself248')?.checked && !blank(employee);
    return list.map((d) => {
      const before = record(c, d).items?.[x.key] || {};
      const v = { ...before, s: +$('#wstatus').value, name: x.name };
      const filled =
        copyAmount &&
        blank(before.amount) &&
        (blank(before.employee) || Number(before.employee) <= Number(amount));
      if (filled) v.amount = amount;
      const selfFilled =
        copyEmployee && blank(before.employee) && !blank(v.amount) && Number(employee) <= Number(v.amount);
      if (selfFilled) v.employee = employee;
      return { d, v, filled, selfFilled };
    });
  }
  function wireCopy(c, m, x) {
    $('#modalRoot .modal-foot').prepend($('#wcopyinfo248'));
    const preview = () => {
      const plan = copyPlan(c, m, x),
        s = +$('#wstatus').value;
      const months = (rows) => rows.map((t) => Number(t.d.slice(-2))).join('、') + ' 月';
      const lines = [];
      if (plan.length) {
        lines.push('另將 ' + months(plan) + '設為「' + (x.bill && s === 3 ? '已繳' : labels[s]) + '」');
        if (x.key === 'b勞退（含自提）') {
          for (const [label, flag, field, box] of [
            ['總額', 'filled', '#wamt', '#wcopyamt248'],
            ['員工自提', 'selfFilled', '#wself247', '#wcopyself248'],
          ]) {
            const changed = plan.filter((t) => t[flag]);
            const skipped = plan.filter((t) => !t[flag]);
            if (!$(box).checked) lines.push(label + '不複製');
            else if (!$(field).value) lines.push(label + '未填，不複製');
            else {
              if (changed.length) lines.push(label + ' $' + money247($(field).value) + ' → ' + months(changed));
              if (skipped.length) lines.push(label + '略過 ' + months(skipped) + '（已有值或總額不符）');
            }
          }
        } else if (x.bill) lines.push('填入 ' + plan.filter((t) => t.filled).length + ' 筆金額');
      }
      $('#wcopyinfo248').textContent = lines.join('\n');
      $('#modalRoot [data-modal-value="1"]').textContent = plan.length
        ? '儲存 ' + (plan.length + 1) + ' 個月'
        : '儲存';
    };
    $('#wrest248').onclick = () => {
      const boxes = [...document.querySelectorAll('.wdup248 .wbatch248 input:not(:disabled)')];
      const on = !boxes.every((b) => b.checked);
      boxes.forEach((b) => (b.checked = on));
      preview();
    };
    $('.wform').addEventListener('input', preview);
    preview();
  }

  function monthCard(c, m, all, linked, done, n, flags) {
    const yr = m.slice(0, 4);
    const ledger = collectYear(c, yr).filter(
      (l) => l.bill && (l.cells.some((v) => v && v.s !== 4) || l.cells[+m.slice(-2) - 1]),
    );
    const docs = all.filter((v) => !v.bill);
    function chip(x) {
      if (!x) return '<span class="wmeta">本月未列</span>';
      const text = x.s === 3 ? (x.bill ? '已繳' : '已收') : labels[x.s];
      return (
        '<button data-w="item" data-k="' +
        esc(x.key) +
        '" class="wchip ws' +
        esc(x.s) +
        '" title="' +
        esc([x.name, x.date, x.note].filter(Boolean).join(' · ')) +
        '">' +
        (x.bill ? '' : esc(x.name) + ' · ') +
        text +
        (x.amount ? ' $' + money247(x.amount) : '') +
        '</button>'
      );
    }
    const rows = ledger
      .map((l) => {
        const cells = l.cells,
          received = spanText(cells, (x) => x?.s === 2 || x?.s === 3),
          paid = spanText(cells, (x) => x?.s === 3),
          missing = spanText(cells, (x) => x?.s === 1),
          pending = spanText(cells, (x) => x?.s === 2);
        return (
          '<div class="wspan"><b>' +
          esc(l.name) +
          '</b>' +
          chip(cells[+m.slice(-2) - 1]) +
          '<div class="wranges248"><span>已收 ' +
          received +
          '</span><span class="wpaid">已繳 ' +
          paid +
          '</span>' +
          (missing === '—' ? '' : '<span class="wmissing">缺 ' + missing + '</span>') +
          (pending === '—' ? '' : '<span class="wpending">待繳 ' + pending + '</span>') +
          '</div></div>'
        );
      })
      .join('');
    const buttons =
      (flags[2] ? '<button class="btn small primary" data-w="copy">複製催件</button>' : '') +
      (ledger.length || docs.length ? '<button class="btn small" data-w="client-year">年度核對 ↗</button>' : '') +
      '<button class="btn small" data-w="extra">＋ 本月</button><button class="btn small" data-w="config">固定設定</button>';
    return (
      '<article class="wrow compact248" data-id="' +
      esc(c.id) +
      '"><header><div><span class="wmeta">' +
      esc(c.code) +
      ' ' +
      esc(clientBusinessStatus(c)) +
      '</span> <strong>' +
      esc(c.name) +
      '</strong> <small class="wmeta">' +
      (n ? done + ' / ' + n + ' 完成' : '本月無追蹤項目') +
      '</small></div><div class="wx">' +
      buttons +
      '</div></header>' +
      (rows
        ? '<div class="wcoverage"><div class="wspan wheading248"><span>繳款書</span><span>' +
          Number(m.slice(-2)) +
          ' 月狀態</span><span>' +
          esc(leaseYear224(yr)) +
          ' 收繳紀錄</span></div>' +
          rows +
          '</div>'
        : '') +
      (docs.length
        ? '<div class="wdocs248"><span class="wmeta">單據</span>' + docs.map(chip).join('') + '</div>'
        : '') +
      leaseLinks(linked) +
      '</article>'
    );
  }
  function cellHTML(line, i, yr) {
    const x = line.cells[i],
      m = yearMonth(yr, i);
    if (!x) return '<td class="wblank">·</td>';
    const label = x.s === 3 ? (line.bill ? '已繳' : '已收') : labels[x.s];
    const description = [line.name, i + 1 + ' 月', label, x.amount ? '$' + money247(x.amount) : '', x.date, x.note]
      .filter(Boolean)
      .join(' · ');
    return (
      '<td><button data-w="annual-cell" data-m="' +
      m +
      '" class="wc247 ws' +
      esc(x.s) +
      '" title="' +
      esc(description) +
      '" aria-label="' +
      esc(description) +
      '">' +
      (x.s === 3 && !line.bill ? '齊' : marks[x.s] || '待') +
      '</button></td>'
    );
  }
  function lineHTML(line, yr) {
    const t = totals(line, start, end);
    const full = start === 1 && end === 12;
    const employee = line.cells
      .slice(start - 1, end)
      .filter((x) => x?.s === 3 && x.employee !== '' && x.employee != null);
    const selfText = employee.length
      ? '<span class="wmeta">其中自提 $' +
        money247(employee.reduce((a, x) => a + Number(x.employee), 0)) +
        '（' +
        employee.length +
        ' 個月已填）</span>'
      : '';
    const amount = line.bill
      ? '<span>已繳 $' + money247(t.sum) + (t.missing ? ' · ' + t.missing + ' 筆未填金額' : '') + '</span>'
      : '';
    const comparison =
      !line.bill || !full
        ? ''
        : line.book == null
          ? '填帳列額'
          : !t.complete
            ? '帳列 $' + money247(line.book) + ' · 待補齊'
            : t.delta === 0
              ? '帳款相符'
              : '差額 ' + (t.delta > 0 ? '+' : '') + money247(t.delta);
    return (
      '<tr data-k="' +
      esc(line.key) +
      '"><th scope="row">' +
      esc(line.name) +
      '<small>' +
      (line.bill ? '已繳' : '收齊') +
      ' ' +
      t.done +
      ' / ' +
      t.active +
      ' 月</small></th>' +
      Array.from({ length: end - start + 1 }, (_, j) => cellHTML(line, start - 1 + j, yr)).join('') +
      '<td class="wamt247">' +
      amount +
      selfText +
      (comparison
        ? '<button data-w="book" class="' +
          (t.complete && t.delta != null ? (t.delta ? 'wmissing' : 'wpaid') : '') +
          '">' +
          comparison +
          '</button>'
        : '') +
      (!line.bill ? spanText(line.cells, (x) => x?.s === 3, start, end) : '') +
      '</td></tr>'
    );
  }
  function yearView(clients, yr) {
    if (scope === 'overview') issuesOnly = false;
    const entries = clients
      .filter((c) => !focus || c.id === focus)
      .map((c) => ({ c, lines: collectYear(c, yr).filter((x) => (scope === 'bill' ? x.bill : !x.bill)) }));
    const options = [...new Set(entries.flatMap((r) => r.lines.map((l) => l.name)))].sort((a, b) =>
      a.localeCompare(b, 'zh-TW'),
    );
    if (!options.includes(kind)) kind = '';
    const months = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    const rangeOptions = (n) =>
      Array.from(
        { length: 12 },
        (_, i) =>
          '<option value="' + (i + 1) + '" ' + (n === i + 1 ? 'selected' : '') + '>' + (i + 1) + ' 月</option>',
      ).join('');
    const full = start === 1 && end === 12;
    const visible = entries
      .map(({ c, lines }) => ({
        c,
        lines: lines.filter((l) => {
          if (kind && kind !== l.name) return false;
          const t = totals(l, start, end);
          if (!issuesOnly) return l.cells.slice(start - 1, end).some(Boolean) || (full && l.book != null);
          return (
            t.active > t.done ||
            !!(l.bill && (t.missing || (full && l.book != null && (!t.complete || t.delta !== 0))))
          );
        }),
      }))
      .filter((x) => x.lines.length);
    $('#winfo').textContent = leaseYear224(yr) + ' · ' + visible.length + ' 家 · 點月份可直接登記';
    $('#wtools247').innerHTML =
      '<div class="wx"><div class="wseg">' +
      ['bill', 'document', 'overview']
        .map(
          (t, i) =>
            '<button data-w="scope" data-scope="' +
            t +
            '" aria-pressed="' +
            (scope === t) +
            '">' +
            ['繳款書', '對應單據', '客戶總覽'][i] +
            '</button>',
        )
        .join('') +
      '</div>' +
      (focus ? '<button class="btn" data-w="all-clients">顯示全部客戶</button>' : '') +
      (scope === 'overview'
        ? ''
        : '<select id="wkind" aria-label="項目" class="select"><option value="">全部項目</option>' +
          options.map((o) => '<option ' + (kind === o ? 'selected' : '') + '>' + esc(o) + '</option>').join('') +
          '</select>' +
          '<div class="wx"><select id="wfrom" aria-label="起月" class="select">' +
          rangeOptions(start) +
          '</select> 至 <select id="wto" aria-label="迄月" class="select">' +
          rangeOptions(end) +
          '</select></div>' +
          '<label class="wissue"><input type="checkbox" id="wissues" ' +
          (issuesOnly ? 'checked' : '') +
          '> 只看未齊或差異</label>') +
      '</div>' +
      (scope === 'overview'
        ? ''
        : '<div class="wlegend"><span>待　待確認</span><span class="wmissing">缺　缺件</span>' +
          (scope === 'bill'
            ? '<span class="wpending">收　已收未繳</span><span class="wpaid">繳　已繳</span>'
            : '<span class="wpaid">齊　已收</span>') +
          '<span>免　不適用</span><span>·　無項目</span></div>');
    if (scope === 'overview') return;
    const heads =
      '<tr><th scope="col">' +
      (scope === 'bill' ? '繳款書' : '單據') +
      '</th>' +
      months.map((i) => '<th scope="col">' + i + '月</th>').join('') +
      '<th scope="col">' +
      (scope === 'bill' ? (full ? '年度核對' : '區間已繳額') : '已收月份') +
      '</th></tr>';
    $('#wlist').innerHTML =
      (scope === 'bill'
        ? '<p class="wmeta">' +
          (full
            ? '點「填帳列額」比對全年金額。差額為已繳合計減帳列額，未填金額不列入合計。'
            : '區間只統計已填金額。選 1 至 12 月可比對全年帳列額。') +
          '</p>'
        : '') +
      (visible
        .map(
          ({ c, lines }) =>
            '<article class="waudit" data-id="' +
            esc(c.id) +
            '"><h3><small>' +
            esc(c.code) +
            '</small> ' +
            esc(c.name) +
            ' <button class="btn small" data-w="batch">' +
            (full ? '全年勾選' : '區間勾選') +
            '</button></h3>' +
            '<div class="wscroll" tabindex="0" role="region" aria-label="' +
            esc(c.name) +
            '逐月核對"><table aria-label="' +
            esc(c.name) +
            ' ' +
            yr +
            '"><thead>' +
            heads +
            '</thead><tbody>' +
            lines.map((l) => lineHTML(l, yr)).join('') +
            '</tbody></table></div></article>',
        )
        .join('') || '<div class="wempty">沒有符合的項目。可調整條件，或回月表設定收件類別。</div>');
  }
  function book(c, yr, key) {
    const line = collectYear(c, yr).find((x) => x.key === key),
      t = totals(line, 1, 12);
    dialog(
      c.name + ' · ' + line.name,
      '<div class="wmeta">' +
        esc(leaseYear224(yr)) +
        ' 已繳 ' +
        t.done +
        ' / ' +
        t.active +
        ' 月，已登記 $' +
        money247(t.sum) +
        (t.missing ? '，另有 ' + t.missing + ' 筆未填金額' : '') +
        '</div>' +
        field('wbook', '全年帳列已繳金額（元，留空移除）', line.book, 'number') +
        '<div class="wmeta">依月表所屬月份加總，不以繳款日跨年搬移。' +
        (key === 'b勞退（含自提）' ? '請核對整張勞退繳款單，勿將自提額再加一次。' : '') +
        '</div>',
      () => {
        const value = $('#wbook').value;
        persist((d) => {
          const a = (((d.audit ??= {})[yr] ??= {})[c.id] ??= {});
          if (value === '') delete a[key];
          else a[key] = value;
        });
      },
    );
  }

  function draw() {
    const m = month.value;
    if (!m) return;
    const q = query.value.trim().toLowerCase(),
      clients = state.clients
        .filter((c) => (c.code + ' ' + c.name).toLowerCase().includes(q))
        .sort((a, b) => String(a.code).localeCompare(String(b.code), 'zh-TW', { numeric: true }));
    const rows = clients.map((c) => stats(c, m)),
      shown = rows.filter((x) => x.flags[filter]);
    $('#wy').textContent = annual ? '返回月表' : '年度核對';
    $('#wcounts').style.display = annual ? 'none' : '';
    host.classList.toggle('annual247', annual);
    host.querySelector('.page-title').textContent = annual ? '年度核對' : '每月扣繳';
    host.querySelector('[data-w=now]').textContent = annual ? '今年' : '本月';
    const year = +m.slice(0, 4);
    $('#wyear247').innerHTML = annual
      ? Array.from(
          { length: 21 },
          (_, i) =>
            '<option value="' +
            (year - 10 + i) +
            '" ' +
            (i === 10 ? 'selected' : '') +
            '>' +
            esc(leaseYear224(String(year - 10 + i))) +
            '</option>',
        ).join('')
      : '';
    $('#wtools247').hidden = !annual;
    host.querySelector('[data-w="prev"]').setAttribute('aria-label', annual ? '上一年' : '上個月');
    host.querySelector('[data-w="next"]').setAttribute('aria-label', annual ? '下一年' : '下個月');
    if (annual) {
      yearView(clients, m.slice(0, 4));
      if (scope !== 'overview') return;
    }
    $('#wcounts').innerHTML = filters
      .map(
        (t, i) =>
          '<button data-w="filter" data-i="' +
          i +
          '" aria-pressed="' +
          (i === filter) +
          '">' +
          t +
          '<strong>' +
          rows.filter((x) => x.flags[i]).length +
          '</strong></button>',
      )
      .join('');
    $('#winfo').textContent = annual
      ? m.slice(0, 4) + ' 年 · 完成數／適用數'
      : fmt(m) + ' · ' + shown.length + ' 家 · 點項目登記，僅催收「缺件」';
    $('#wlist').innerHTML =
      (annual ? rows.filter((r) => !focus || r.c.id === focus) : shown)
        .map(({ c, linked, all, n, done, flags }) => {
          const id = esc(c.id),
            head =
              '<span class="wmeta">' +
              esc(c.code || '') +
              ' ' +
              esc(clientBusinessStatus(c)) +
              '</span> <strong>' +
              esc(c.name) +
              '</strong>';
          if (annual)
            return (
              '<div class="wyear" data-id="' +
              id +
              '">' +
              head +
              '<div class="wmonths">' +
              Array.from({ length: 12 }, (_, i) => {
                const d = m.slice(0, 5) + String(i + 1).padStart(2, '0'),
                  x = stats(c, d);
                return (
                  '<button class="wmonth ws' +
                  (x.flags[4] ? 3 : x.flags[2] ? 1 : x.flags[3] ? 2 : 0) +
                  '" data-w="jump" data-m="' +
                  d +
                  '">' +
                  (i + 1) +
                  '月<small>' +
                  (x.n ? x.done + '/' + x.n : '—') +
                  '</small></button>'
                );
              }).join('') +
              '</div></div>'
            );
          return monthCard(c, m, all, linked, done, n, flags);
        })
        .join('') ||
      '<div class="wempty">' +
        (state.clients.length ? '沒有符合條件的客戶' : '請先到客戶庫新增客戶，再設定固定收件項目。') +
        '</div>';
  }
  function dialog(title, body, save) {
    showModal(
      title,
      '<div class="wform">' + body + '</div>',
      [{ text: '取消' }, { text: '儲存', cls: 'primary', value: true }],
      (ok) => {
        if (ok) save();
      },
    );
    const b = $('#modalRoot [data-modal-value="1"]');
    b.addEventListener(
      'click',
      (e) => {
        for (const el of document.querySelectorAll('.wform input,.wform textarea'))
          if (!el.reportValidity()) {
            e.stopImmediatePropagation();
            break;
          }
      },
      true,
    );
  }
  async function persist(change) {
    const offsets = new Map(
      [...host.querySelectorAll('.waudit')].map((row) => [
        row.dataset.id,
        row.querySelector('.wscroll').scrollLeft,
      ]),
    );
    const old = state.settings.monthly246,
      d = structuredClone(old || {});
    change(d);
    try {
      const store = tx('settings', 'readwrite'),
        tr = store.transaction;
      await new Promise((resolve, reject) => {
        tr.oncomplete = resolve;
        tr.onabort = () => reject(tr.error);
        const req = store.get(state.settings.id);
        req.onsuccess = () => {
          const v = req.result;
          if (!v || JSON.stringify(v.monthly246) !== JSON.stringify(old)) {
            tr.abort();
            return;
          }
          store.put({ ...v, monthly246: d, updatedAt: nowISO() });
        };
      });
      state.settings.monthly246 = d;
      state.settings.updatedAt = nowISO();
      draw();
      for (const row of host.querySelectorAll('.waudit'))
        row.querySelector('.wscroll').scrollLeft = offsets.get(row.dataset.id) || 0;
      const notice = $('#wsaved247');
      notice.textContent = '已儲存';
      clearTimeout(notice.timer247);
      notice.timer247 = setTimeout(() => (notice.textContent = ''), 1800);
      return true;
    } catch (e) {
      toast('未儲存，請確認空間或其他分頁變更後重新載入');
    }
  }
  function edit(c, m, change) {
    return persist((d) => {
      const r = (((d.months ??= {})[m] ??= {})[c.id] ??= {});
      change(r);
    });
  }
  const field = (id, t, v = '', type = 'text') =>
    '<label>' +
    t +
    '<input class="input" type="' +
    type +
    '" id="' +
    id +
    '" value="' +
    esc(v ?? '') +
    '" ' +
    (type === 'number' ? 'min="0" step="1"' : '') +
    '></label>';
  function config(c, m, once) {
    const p = once ? record(c, m) : profile(c, m),
      keys = (once ? p.extra : p.keys) || [];
    dialog(
      c.name + ' · ' + (once ? '本月加收' : '固定設定'),
      '<div class="wmeta">' +
        fmt(m) +
        (once ? '，只套用這個月。' : '起沿用，直到下次設定。已登記的資料會保留。') +
        '</div>' +
        (once ? '' : '<div class="wmeta">租賃依「租約與合約」的個人房東設定帶入。公司與自有不自動列入。</div>') +
        '<h3>收件類別</h3><div class="wx">' +
        groups
          .map(
            ([id, t]) =>
              '<label class="wcheck"><input type="checkbox" value="' +
              id +
              '" ' +
              (keys.includes(id) ? 'checked' : '') +
              '>' +
              t +
              '</label>',
          )
          .join('') +
        '</div>' +
        (!once
          ? '<label class="wcheck"><input type="checkbox" id="wnotax" ' +
            (p.skip?.includes('salary') ? 'checked' : '') +
            '>薪資只收薪資表</label>'
          : '') +
        field('wdocs', '自訂單據（多項用頓號分開）', p.docs) +
        field('wbills', '自訂繳款書（多項用頓號分開）', p.bills),
      () => {
        const a = { docs: $('#wdocs').value, bills: $('#wbills').value },
          list = [...document.querySelectorAll('.wform input[type=checkbox]:checked:not(#wnotax)')].map(
            (x) => x.value,
          );
        if (once) return edit(c, m, (r) => Object.assign(r, a, { extra: list }));
        const cfg = { ...a, keys: list, skip: $('#wnotax').checked ? ['salary'] : [] };
        persist((d) => {
          ((d.clients ??= {})[c.id] ??= {})[m] = cfg;
        });
      },
    );
  }
  function detail(c, m, x) {
    dialog(
      x.name + ' · ' + c.name,
      '<div class="wmeta">' +
        fmt(m) +
        (x.key === 'b勞退（含自提）' ? ' · 整張繳款單登記一次。自提部分請對照薪資表和勞退計算名冊。' : '') +
        (x.sources ? ' · 可共用繳款書，來源為' + esc(x.sources) : '') +
        '</div><label>處理狀態<select class="select" id="wstatus">' +
        labels
          .map((s, i) =>
            !x.bill && i === 2
              ? ''
              : '<option value="' +
                i +
                '" ' +
                (x.s === i ? 'selected' : '') +
                '>' +
                (i === 3 && x.bill ? '已繳（完成）' : s) +
                '</option>',
          )
          .join('') +
        '</select></label>' +
        (x.bill
          ? '<div class="wx">' +
            field(
              'wamt',
              x.key === 'b勞退（含自提）' ? '整張繳款單金額（選填）' : '金額（選填）',
              x.amount,
              'number',
            ) +
            field('wdate', '繳款日（選填）', x.date, 'date') +
            '</div>' +
            (x.key === 'b勞退（含自提）'
              ? field('wself247', '其中員工自提額（選填，已含在總額內）', x.employee, 'number')
              : '') +
            field('wdue', '日曆提醒日（選填）', x.due, 'date')
          : '') +
        field('wnote', '備註（選填）', x.note) +
        copyMonths(c, m, x),
      () => {
        const v = {
          name: x.name,
          s: +$('#wstatus').value,
          note: $('#wnote').value,
          amount: $('#wamt')?.value,
          employee: $('#wself247')?.value,
          date: $('#wdate')?.value,
          due: $('#wdue')?.value,
        };
        const plan = copyPlan(c, m, x);
        persist((d) => {
          writeEntry(d, c, m, x.key, v);
          for (const row of plan) writeEntry(d, c, row.d, x.key, row.v);
        });
      },
    );
    wireCopy(c, m, x);
    if ($('#wself247')) {
      const total = $('#wamt'),
        part = $('#wself247');
      const validate = () => {
        part.setCustomValidity(
          total.value !== '' && Number(part.value) > Number(total.value) ? '自提額不能高於整張繳款單金額' : '',
        );
      };
      total.oninput = part.oninput = validate;
      validate();
    }
  }
  host.onclick = async (e) => {
    const b = e.target.closest('[data-w]');
    if (!b) return;
    const action = b.dataset.w,
      m = month.value,
      c = state.clients.find((x) => x.id === b.closest('[data-id]')?.dataset.id);
    if (action === 'batch') return batchYear(c, m.slice(0, 4), b.closest('.waudit'));
    if (action === 'print') return openOutput248();
    if (action === 'links')
      return showModal(
        '繳款書與明細 · 需連網',
        '<div class="wform"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.etax.nat.gov.tw/etwmain/etw144w">財政部 · 繳款書列印 ↗</a><a class="btn" target="_blank" rel="noopener noreferrer" href="https://eservice.nhi.gov.tw/2nd/">健保署 · 補充保費 ↗</a><a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.bli.gov.tw/0012980.html">勞保局 · 勞退繳款單與計算名冊 ↗</a><span class="wmeta">另開官方網站，不會帶入工作台資料。</span></div>',
        [{ text: '關閉' }],
      );
    if (action === 'client-year') {
      focus = c.id;
      annual = true;
      scope = 'bill';
      kind = '';
      start = 1;
      end = 12;
      issuesOnly = false;
      draw();
      $('.main').scrollTop = 0;
      return;
    }
    if (action === 'all-clients') {
      focus = '';
      query.value = '';
      draw();
      return;
    }
    if (action === 'scope') {
      scope = b.dataset.scope;
      kind = '';
      issuesOnly = false;
      draw();
      return;
    }
    if (action === 'book') return book(c, m.slice(0, 4), b.closest('tr').dataset.k);
    if (action === 'annual-cell') {
      const d = b.dataset.m;
      return detail(
        c,
        d,
        items(c, d).find((x) => x.key === b.closest('tr').dataset.k),
      );
    }
    if (action === 'now') month.value = localDate().slice(0, 7);
    else if (!m) return toast('請選擇月份');
    else if (action === 'filter') filter = +b.dataset.i;
    else if (action === 'prev' || action === 'next') {
      const d = new Date(m + '-01T12:00:00');
      d.setMonth(d.getMonth() + (action === 'next' ? 1 : -1) * (annual ? 12 : 1));
      month.value = localDate(d).slice(0, 7);
    } else if (action === 'year') {
      annual = !annual;
      focus = '';
      scope = 'bill';
      kind = '';
      issuesOnly = false;
      start = 1;
      end = 12;
    } else if (action === 'jump') {
      annual = false;
      focus = '';
      filter = 0;
      month.value = b.dataset.m;
    } else if (action === 'lease') return review(b.dataset.lease, m);
    else if (action === 'config' || action === 'extra') return config(c, m, action === 'extra');
    else if (action === 'item')
      return detail(
        c,
        m,
        items(c, m).find((x) => x.key === b.dataset.k),
      );
    else if (action === 'template') {
      switchView('templates');
      if (state.view !== 'templates') return;
      $('#wnMode248').value = annual ? 'year' : 'month';
      $('#wnMonth248').value = m;
      setTemplateTab('wh248');
      const origin =
        focus ||
        (host.querySelectorAll('#wlist [data-id]').length === 1 &&
          host.querySelector('#wlist [data-id]')?.dataset.id);
      if (origin) {
        $('#wnClient248').value = origin;
        noticePreview248();
      }
      return;
    } else if (action === 'copy') return copy248(message248(c, m, m, data().text || baseText));
    draw();
  };
  $('#wyear247').onchange = (e) => {
    month.value = e.target.value + month.value.slice(4);
    draw();
  };
  query.oninput = () => {
    focus = '';
    draw();
  };
  $('#wtools247').onchange = (e) => {
    const el = e.target;
    if (el.id === 'wfrom') {
      start = +el.value;
      end = Math.max(start, end);
    }
    if (el.id === 'wto') {
      end = +el.value;
      start = Math.min(start, end);
    }
    if (el.id === 'wkind') kind = el.value;
    if (el.id === 'wissues') issuesOnly = el.checked;
    draw();
  };
  month.onchange = () => {
    if (!/^\d{4}-\d{2}$/.test(month.value)) month.value = localDate().slice(0, 7);
    draw();
  };
  // Partial exports exclude the office-wide monthly register. Never clear it during a partial import.
  const mergeBeforeMonthly = mergeBackup;
  mergeBackup = async function (backup) {
    if (backup.kind === 'partial')
      for (const settings of backup.data?.settings || []) {
        delete settings.monthly246;
        if (state.settings.monthly246) settings.monthly246 = clone(state.settings.monthly246);
      }
    return mergeBeforeMonthly(backup);
  };
  // One template backs the quick-copy action and the notification workspace.
  function message248(c, from, to, template) {
    const lines = [];
    for (let m = from; m <= to;) {
      for (const x of items(c, m).filter((x) => x.s === 1)) {
        lines.push(
          lines.length + 1 + '. ' + (to !== from ? fmt(m) + ' ' : '') + x.name + (x.bill ? '繳款書' : ''),
        );
      }
      const i = Number(m.slice(-2));
      if (i === 12) break;
      m = yearMonth(m.slice(0, 4), i);
    }
    if (!lines.length) return '';
    const t = template.trim() || baseText;
    const missing = lines.join('\n');
    return (
      t.replace(
        /\{(客戶|月份|缺件)\}/g,
        (_, k) => ({ 客戶: c.name, 月份: fmt(from) + (from === to ? '' : ' 至 ' + fmt(to)), 缺件: missing })[k],
      ) + (t.includes('{缺件}') ? '' : '\n' + missing)
    );
  }
  async function copy248(msg) {
    if (!msg) return;
    try {
      await navigator.clipboard.writeText(msg);
      toast('已複製扣繳催件內容');
    } catch {
      showModal('請複製催件內容', '<textarea id="wfallback" class="input" rows="10">' + esc(msg) + '</textarea>');
      $('#wfallback').select();
    }
  }
  const pane = $('#templateWh248');
  let draft248 = null;
  function noticeRows248() {
    const d = $('#wnMonth248').value;
    if (!d) return [];
    const full = $('#wnMode248').value === 'year';
    const from = full ? d.slice(0, 4) + '-01' : d,
      to = full ? d.slice(0, 4) + '-12' : d;
    return state.clients
      .map((c) => ({ c, msg: message248(c, from, to, $('#wnText248').value) }))
      .filter((r) => r.msg);
  }
  function noticePreview248(refresh = false) {
    const select = $('#wnClient248');
    if (refresh) {
      const keep = select.value,
        rows = noticeRows248();
      select.innerHTML = rows.length
        ? rows
            .map(({ c }) => '<option value="' + esc(c.id) + '">' + esc(c.code) + ' · ' + esc(c.name) + '</option>')
            .join('')
        : '<option value="">沒有缺件客戶</option>';
      if (rows.some((r) => r.c.id === keep)) select.value = keep;
    }
    const c = clientById(select.value),
      d = $('#wnMonth248').value,
      full = $('#wnMode248').value === 'year';
    const msg =
      c && d
        ? message248(c, full ? d.slice(0, 4) + '-01' : d, full ? d.slice(0, 4) + '-12' : d, $('#wnText248').value)
        : '';
    $('#wnPreview248').textContent = msg || '這段期間沒有標為缺件的單據。';
    $('#wnCopy248').disabled = !msg;
    $('#wnSave248').disabled = draft248 === null;
    $('#wnMark248').textContent = draft248 === null ? '已與月表同步' : '尚未儲存';
  }
  function renderWhNotice() {
    pane.hidden = state.templateTab !== 'wh248';
    if (pane.hidden) return;
    $('#wnText248').value = draft248 ?? data().text ?? baseText;
    if (!$('#wnText248').value) $('#wnText248').value = baseText;
    if (!$('#wnMonth248').value) $('#wnMonth248').value = month.value;
    noticePreview248(true);
  }
  const templatesBefore248 = renderTemplates;
  renderTemplates = function () {
    templatesBefore248();
    renderWhNotice();
  };
  $('#wnText248').oninput = () => {
    draft248 = $('#wnText248').value;
    noticePreview248();
  };
  $('#wnMonth248').onchange = $('#wnMode248').onchange = () => {
    if (!$('#wnMonth248').value) $('#wnMonth248').value = month.value;
    $('#wnMonth248').value && noticePreview248(true);
  };
  $('#wnClient248').onchange = () => noticePreview248();
  $('#wnSave248').onclick = async () => {
    const t = $('#wnText248').value.trim() || baseText;
    if (await persist((d) => (d.text = t))) {
      draft248 = null;
      renderWhNotice();
    }
  };
  $('#wnReset248').onclick = () => {
    draft248 = baseText;
    renderWhNotice();
  };
  $('#wnCopy248').onclick = () => copy248($('#wnPreview248').textContent);
  $('#wnBack248').onclick = () => {
    month.value = $('#wnMonth248').value || month.value;
    annual = false;
    filter = 2;
    query.value = '';
    switchView('wh');
  };

  // Use the existing A4 pagination, saved layouts, client selector and print output.
  let printSelection248 = null;
  function printRows248(full) {
    const result = [],
      d = $('#whPrintDate248').value || month.value,
      yr = d.slice(0, 4);
    const mode = $('#whPrintPart248').value,
      selected = $('#pdfRecordClient232').value;
    const missingOnly = $('#whPrintMissing248').value === 'missing';
    const clients = state.clients
      .filter((c) =>
        selected
          ? c.id === selected
          : !printSelection248 || !$('#whSelection248').checked || printSelection248.has(c.id),
      )
      .sort((a, b) => compareClient243(a.code, b.code));
    for (const c of clients) {
      function push(x, values) {
        const id = String(result.length).padStart(10, '0');
        result.push({ record: { clientId: c.id, id, title: id }, date: d, values });
      }
      const list = full ? collectYear(c, yr) : items(c, d);
      for (const x of list) {
        if (mode !== 'both' && x.bill !== (mode === 'bill')) continue;
        const type = x.bill ? '繳款書' : '單據';
        if (!full) {
          if (missingOnly && x.s !== 1) continue;
          push(x, [
            type,
            x.name,
            x.bill && x.s === 3 ? '已繳' : labels[x.s],
            x.amount ? money247(x.amount) : '—',
            x.date ? fmtDate(x.date) : '—',
            x.employee ? money247(x.employee) : '—',
          ]);
        } else {
          const gap = spanText(x.cells, (v) => v?.s === 1);
          if (missingOnly && gap === '—') continue;
          const t = totals(x, 1, 12);
          const paid = spanText(x.cells, (v) => v?.s === 3),
            received = spanText(x.cells, (v) => v?.s === 2 || v?.s === 3);
          const total = !x.bill ? '—' : money247(t.sum) + (t.missing ? '（' + t.missing + ' 筆未填）' : '');
          const balance =
            !x.bill || x.book == null
              ? '—'
              : money247(x.book) + ' / ' + (t.complete ? money247(t.delta) : '待補齊');
          push(x, [type, x.name, received, x.bill ? paid : '—', gap, total, balance]);
        }
      }
    }
    return result;
  }
  for (const full of [false, true]) {
    const key = full ? 'whYear248' : 'whMonth248';
    const headings = [
      '代號',
      '客戶',
      '類別',
      '核對項目',
      ...(full
        ? ['已收月份', '已繳月份', '缺件月份', '已繳合計', '帳列額 / 差額']
        : ['收繳狀態', '單據金額', '繳款日', '其中自提']),
    ];
    for (const h of headings) PDF_LAYOUT_KNOWN_KEYS212.add('c:' + h);
    recordPrints232[key] = {
      headings,
      get title() {
        const d = $('#whPrintDate248').value || month.value;
        return (
          (full ? leaseYear224(d.slice(0, 4)) + ' 扣繳年度核對' : fmt(d) + ' 扣繳收件明細') +
          ($('#whPrintMissing248').value === 'missing' ? ' · 只列缺件' : '')
        );
      },
      rows: () => printRows248(full),
    };
  }
  const isWhPrint = () => ['whYear248', 'whMonth248'].includes($('#pdfScope').value);
  $('#whPrintDate248').value = month.value;
  const toggleBefore248 = togglePdfFields;
  togglePdfFields = function () {
    toggleBefore248();
    $('#whPrint248').hidden = !isWhPrint();
    $('#whPrintDateLabel248').textContent =
      $('#pdfScope').value === 'whYear248' ? '核對年度（取所選年份）' : '給付月份';
  };
  $('#whPrintDate248').onchange = () => {
    if (!$('#whPrintDate248').value) $('#whPrintDate248').value = month.value;
  };
  function openOutput248() {
    if (!host.querySelector('#wlist [data-id]')) return toast('目前沒有可列印的客戶');
    switchView('pdf');
    if (state.view !== 'pdf') return;
    const el = $('#pdfScope'),
      target = annual ? 'whYear248' : 'whMonth248';
    el.value = target;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (el.value !== target) return;
    const single =
      annual && focus
        ? focus
        : host.querySelectorAll('#wlist [data-id]').length === 1
          ? host.querySelector('#wlist [data-id]').dataset.id
          : '';
    const selectedIds = new Set([...host.querySelectorAll('#wlist [data-id]')].map((el) => el.dataset.id));
    const limited = selectedIds.size > 1 && selectedIds.size < state.clients.length;
    $('#whSelection248').hidden = !limited;
    $('#whSelection248').checked = limited;
    $('#whSelection248').closest('label').hidden = !limited;
    printSelection248 = limited ? selectedIds : null;
    $('#pdfRecordClient232').value = single;
    $('#whPrintDate248').value = month.value;
    $('#whPrintPart248').value = annual && scope !== 'overview' ? scope : 'both';
    $('#whPrintMissing248').value = !annual && filter === 2 ? 'missing' : 'all';
    $('#whPrintDate248').dispatchEvent(new Event('change', { bubbles: true }));
    pdfLayoutRender212();
  }

  const prev = switchView;
  switchView = function (v) {
    prev(v);
    if (state.view === 'wh') draw();
    if (state.view === 'pdf' && isWhPrint()) renderPdf();
  };
  const before = renderAll;
  renderAll = function () {
    before();
    if (state.view === 'wh') draw();
  };
  const cal = calendarAllItems;
  calendarAllItems = function () {
    const out = cal();
    for (const [m, rows] of Object.entries(data().months || {}))
      for (const [id, r] of Object.entries(rows))
        for (const [key, v] of Object.entries(r.items || {})) {
          if (!v.due || v.s >= 3) continue;
          const c = clientById(id);
          if (c)
            out.push({
              id: 'wh:' + m + id + key,
              source: 'wh',
              date: v.due,
              time: '',
              clientId: id,
              content: fmt(m) + ' · ' + key.slice(1) + '繳款書（' + labels[v.s] + '）',
              reminderEnabled: false,
            });
        }
    return out;
  };
  const card = noteCardHtml;
  noteCardHtml = function (n) {
    return n.source === 'wh'
      ? '<div class="note-card work-linked"><div>扣繳</div><div><strong>' +
          esc(clientById(n.clientId)?.name) +
          '</strong><div class="note-content">' +
          esc(n.content) +
          '</div></div></div>'
      : card(n);
  };
})();
