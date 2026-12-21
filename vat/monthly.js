(function monthlyWithholding() {
  const host = $('#view-wh'),
    month = $('#wm'),
    query = $('#wquery');
  month.value = localDate().slice(0, 7);
  let filter = 0,
    annual = false;
  const groups = [
    ['salary', '薪資', '薪資表', '薪資扣繳'],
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
  function draw() {
    const m = month.value;
    if (!m) return;
    const q = query.value.trim().toLowerCase(),
      clients = state.clients
        .filter((c) => (c.code + ' ' + c.name).toLowerCase().includes(q))
        .sort((a, b) => String(a.code).localeCompare(String(b.code), 'zh-TW', { numeric: true }));
    const rows = clients.map((c) => stats(c, m)),
      shown = rows.filter((x) => x.flags[filter]);
    $('#wy').textContent = annual ? '返回月表' : '全年總覽';
    $('#wcounts').style.display = annual ? 'none' : '';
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
      (annual ? rows : shown)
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
              '<div class="wyear">' +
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
          const lines = [false, true]
            .map((b) => {
              const list = all.filter((x) => x.bill === b);
              return !list.length
                ? ''
                : '<div class="wline"><span class="wlabel">' +
                    (b ? '繳款書' : '單據') +
                    '</span><div class="wchips">' +
                    list
                      .map(
                        (x) =>
                          '<button data-w="item" data-k="' +
                          esc(x.key) +
                          '" class="wchip ws' +
                          esc(x.s) +
                          '" title="' +
                          esc([x.sources, x.date, x.note].filter(Boolean).join(' · ')) +
                          '">' +
                          esc(x.name) +
                          (x.old ? '（已登記）' : '') +
                          (x.amount ? ' $' + Number(x.amount).toLocaleString() : '') +
                          '<b>' +
                          esc(labels[x.s]) +
                          '</b></button>',
                      )
                      .join('') +
                    '</div></div>';
            })
            .join('');
          return (
            '<article class="wrow" data-id="' +
            id +
            '"><div><span class="wmeta">' +
            esc(c.code || '') +
            ' ' +
            esc(clientBusinessStatus(c)) +
            '</span><h3>' +
            esc(c.name) +
            '</h3>' +
            (n
              ? '<progress max="' +
                n +
                '" value="' +
                done +
                '"></progress><span class="wmeta">' +
                done +
                ' / ' +
                n +
                ' 完成</span>'
              : '') +
            '</div><div>' +
            leaseLinks(linked) +
            (lines || '<span class="wmeta">本月無追蹤項目</span>') +
            '</div><div class="wactions">' +
            (flags[2] ? '<button class="btn primary" data-w="copy">複製催件</button>' : '') +
            '<button class="btn" data-w="extra">＋ 本月</button><button class="btn" data-w="config">固定設定</button></div></article>'
          );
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
      toast('扣繳紀錄已儲存');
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
    esc(v || '') +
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
        (x.sources ? ' · 可共用繳款書，來源為' + esc(x.sources) : '') +
        '</div><label>處理狀態<select class="select" id="wstatus">' +
        labels
          .map((s, i) =>
            !x.bill && i === 2
              ? ''
              : '<option value="' + i + '" ' + (x.s === i ? 'selected' : '') + '>' + s + '</option>',
          )
          .join('') +
        '</select></label>' +
        (x.bill
          ? '<div class="wx">' +
            field('wamt', '金額（選填）', x.amount, 'number') +
            field('wdate', '繳款日（選填）', x.date, 'date') +
            '</div>' +
            field('wdue', '日曆提醒日（選填）', x.due, 'date')
          : '') +
        field('wnote', '備註（選填）', x.note),
      () => {
        const v = {
          name: x.name,
          s: +$('#wstatus').value,
          note: $('#wnote').value,
          amount: $('#wamt')?.value,
          date: $('#wdate')?.value,
          due: $('#wdue')?.value,
        };
        edit(c, m, (r) => {
          (r.items ??= {})[x.key] = v;
        });
      },
    );
  }
  host.onclick = async (e) => {
    const b = e.target.closest('[data-w]');
    if (!b) return;
    const action = b.dataset.w,
      m = month.value,
      c = state.clients.find((x) => x.id === b.closest('[data-id]')?.dataset.id);
    if (action === 'now') month.value = localDate().slice(0, 7);
    else if (!m) return toast('請選擇月份');
    else if (action === 'filter') filter = +b.dataset.i;
    else if (action === 'prev' || action === 'next') {
      const d = new Date(m + '-01T12:00:00');
      d.setMonth(d.getMonth() + (action === 'next' ? 1 : -1) * (annual ? 12 : 1));
      month.value = localDate(d).slice(0, 7);
    } else if (action === 'year') annual = !annual;
    else if (action === 'jump') {
      annual = false;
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
    else if (action === 'template')
      return dialog(
        '每月扣繳 · 催件範本',
        '<label>可用 {客戶}、{月份}、{缺件}，清空可恢復預設<textarea class="input" id="wtext" rows="7">' +
          esc(data().text || baseText) +
          '</textarea></label>',
        () => {
          const t = $('#wtext').value.trim();
          persist((d) => (d.text = t));
        },
      );
    else if (action === 'copy') {
      const missing = items(c, m)
          .filter((x) => x.s === 1)
          .map((x, i) => i + 1 + '. ' + x.name + (x.bill ? '繳款書' : ''))
          .join('\n'),
        t = data().text || baseText;
      const msg =
        t.replace(/\{(客戶|月份|缺件)\}/g, (_, k) => ({ 客戶: c.name, 月份: fmt(m), 缺件: missing })[k]) +
        (t.includes('{缺件}') ? '' : '\n' + missing);
      try {
        await navigator.clipboard.writeText(msg);
        toast('已複製缺件清單');
      } catch {
        showModal(
          '請複製催件內容',
          '<textarea id="wfallback" class="input" rows="10">' + esc(msg) + '</textarea>',
        );
        $('#wfallback').select();
      }
      return;
    }
    draw();
  };
  query.oninput = draw;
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
  const prev = switchView;
  switchView = function (v) {
    prev(v);
    if (state.view === 'wh') draw();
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
