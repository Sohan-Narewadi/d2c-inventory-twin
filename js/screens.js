/* The working screens: big question cards, a graphic answer, and the numbers on request. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Screens = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- pure logic ---------------- */
  // The simple sliders, applied to a copy of the inputs.
  function applyLevers(input, l) {
    const out = JSON.parse(JSON.stringify(input));
    out.global.fxRate = l.fx;
    out.skus.forEach((s) => {
      s.demand = s.demand.map((d) => Math.max(0, Math.round(d * (1 + l.demandPct / 100))));
      s.sellPrice = Math.round(s.sellPrice * (1 + l.pricePct / 100) * 100) / 100;
      s.purchasePrice = Math.round(s.purchasePrice * (1 + l.costPct / 100) * 100) / 100;
    });
    // Move sales share from the slowest-paying channel to the fastest.
    const wait = (c) => c.profilePct[1] + 2 * c.profilePct[2];
    const order = [...out.channels].sort((a, b) => wait(a) - wait(b));
    const moved = Math.min(l.shift, order[order.length - 1].sharePct);
    order[order.length - 1].sharePct -= moved;
    order[0].sharePct += moved;
    if (l.longTerms) out.supplierTerms.Import = [0, 50, 50];
    return out;
  }

  // Start bar, one falling bar per deduction (a null value draws a subtotal), then what is left.
  function waterfall(start, steps) {
    const bars = [{ label: 'start', from: 0, to: start }];
    let at = start;
    steps.forEach(([label, value]) => {
      if (value === null) { bars.push({ label, from: 0, to: at, subtotal: true }); return; }
      bars.push({ label, from: at, to: at - value });
      at -= value;
    });
    bars.push({ label: 'left', from: 0, to: at });
    return bars;
  }

  /* ---------------- charts (HTML, hover or focus a mark to read it) ---------------- */
  let api;
  const tip = (text) => `tabindex="0" data-tip="${api.esc(text)}" aria-label="${api.esc(text)}"`;

  // series: [{ name, cls, values }]. One unit per chart, so one axis.
  function columns(labels, series, { stacked = false, fmt = api.short, limit = null, limitLabel = '' } = {}) {
    const totals = labels.map((_, i) => (stacked ? series.reduce((t, s) => t + Math.max(0, s.values[i] || 0), 0) : Math.max(...series.map((s) => s.values[i] || 0))));
    const top = Math.max(1e-9, limit || 0, ...totals);
    const at = (x) => `${(Math.max(0, x || 0) / top) * 100}%`;
    return `<div class="legend">${series.map((s) => `<span><i class="${s.cls}"></i>${s.name}</span>`).join('')}</div>
      <div class="chart"><div class="axis" aria-hidden="true"><span>${fmt(top)}</span><span>${fmt(top / 2)}</span><span>${fmt(0)}</span></div>
      <div class="plotarea">${limit !== null ? `<div class="limit" style="bottom:calc(26px + ${(limit / top) * 220}px)"><span>${limitLabel}</span></div>` : ''}
      ${labels.map((label, i) => `<div class="bar-group ${stacked ? 'stacked' : ''}" ${tip(`${label}: ${series.map((s) => `${s.name} ${fmt(s.values[i] || 0)}`).join(', ')}`)}>
        ${series.map((s) => `<i class="${s.cls}" style="height:${at(s.values[i])}"></i>`).join('')}<span>${label}</span></div>`).join('')}</div></div>`;
  }

  // rows: [{ label, value, text, cls }]. Negative values run left of the zero line.
  function bars(rows) {
    const lo = Math.min(0, ...rows.map((r) => r.value));
    const hi = Math.max(0, ...rows.map((r) => r.value));
    const span = hi - lo || 1;
    return `<div class="hbars">${rows.map((r) => `<div class="hbar"><span>${api.esc(r.label)}</span>
      <div class="track"><i class="${r.cls || (r.value < 0 ? 'neg' : 's2')}" style="left:${((Math.min(0, r.value) - lo) / span) * 100}%;width:${(Math.abs(r.value) / span) * 100}%"></i></div>
      <b>${r.text}</b></div>`).join('')}</div>`;
  }

  function falls(start, steps, fmt, first, last) {
    const w = waterfall(start, steps);
    const lo = Math.min(0, ...w.map((s) => s.to));
    const span = Math.max(...w.map((s) => Math.max(s.from, s.to))) - lo || 1;
    const names = [first, ...steps.map((s) => s[0]), last];
    return `<div class="falls">${w.map((s, i) => {
      const end = i === 0 || i === w.length - 1;
      const value = end || s.subtotal ? s.to : s.from - s.to;
      const cls = i === 0 || s.subtotal ? 's1' : i === w.length - 1 ? (s.to < 0 ? 'neg' : 's2') : 'cut';
      return `<div class="hbar ${s.subtotal || i === w.length - 1 ? 'band' : ''}"><span>${end || s.subtotal ? '' : '<em>less</em> '}${api.esc(names[i])}</span><div class="track"><i class="${cls}" style="left:${((Math.min(s.from, s.to) - lo) / span) * 100}%;width:${(Math.abs(s.to - s.from) / span) * 100}%"></i></div><b>${fmt(value)}</b></div>`;
    }).join('')}</div>`;
  }

  /* ---------------- building blocks ---------------- */
  const head = (title, line) => `<div class="screen-head"><h2>${title}</h2><p>${line}</p></div>`;
  const numbers = (key, body) => `<details class="nums" data-fold="${key}" ${api.ui.open.has(key) ? 'open' : ''}><summary>Show the numbers</summary><div>${body}</div></details>`;
  // Question cards. The chosen card's answer is drawn below; the others are not built.
  function cards(screen, list) {
    const chosen = list.find((c) => c.key === api.ui.sel[screen]) || list[0];
    return `<div class="qcards">${list.map((c) => `<button type="button" class="qcard ${c.tone || ''}" data-card="${screen}:${c.key}" aria-pressed="${c === chosen}">
      <span class="q">${c.q}</span><b>${c.big}</b><small>${c.small}</small>${c.mark ? `<span class="mark ${c.mark[0]}">${c.mark[0] === 'ok' ? '✓' : '!'} ${c.mark[1]}</span>` : ''}</button>`).join('')}</div>
      <section class="tile answer-panel"><h3>${chosen.q}</h3>${chosen.body()}</section>`;
  }
  const chips = (attr, items, current) => `<div class="chips">${items.map((label, i) => `<button type="button" ${attr}="${i}" aria-pressed="${i === current}">${api.esc(label)}</button>`).join('')}</div>`;
  const table = (heads, rows) => `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const tr = (cells, cls = '') => `<tr class="${cls}">${cells.join('')}</tr>`;
  const cell = (v) => `<td>${v}</td>`;
  const equation = (parts) => `<div class="equation">${parts.map((p) => (typeof p === 'string' ? `<em>${p}</em>` : `<div><b>${p[0]}</b><span>${p[1]}</span></div>`)).join('')}</div>`;
  const days = (x) => (x === null || !isFinite(x) ? '?' : x.toFixed(1));

  /* ---------------- cash cycle ---------------- */
  function flow(host) {
    const { M, short, num, td, sum, input, esc } = api;
    const res = api.result();
    const mo = res.monthly;
    const c = res.ccc;
    const T = c.textbook;
    const A = c.monthlyAvg;
    const i = Math.min(api.ui.flowSku, res.skuRuns.length - 1);
    const sr = res.skuRuns[i];
    host.innerHTML = head('Cash cycle', 'How money travels from our bank, into stock, and back.') + cards('flow', [
      { key: 'cycle', q: 'How long is our cash away?', big: `${days(T.ccc)} days`, small: 'cash conversion cycle',
        body: () => `${equation([[days(T.dio), 'days on the shelf'], '+', [days(T.dso), 'days to get paid'], '−', [days(T.dpo), 'days suppliers wait'], '=', [days(T.ccc), 'days we fund']])}
          ${bars([['Stock on shelf', T.dio, 's1'], ['Waiting to be paid', T.dso, 's1'], ['Suppliers wait for us', T.dpo, 's2'], ['Our money is away', T.ccc, 'warn']].map(([label, v, cls]) => ({ label, value: v || 0, text: `${days(v)} d`, cls })))}
          <p class="note">Year-end balances. Averaging all 13 month-ends gives ${days(A.ccc)} days, which catches the festive build-up.</p>
          ${numbers('cycle', table(['Measure', 'Year-end method', 'Monthly average'], [
            ['Average stock', short(T.avgInv), short(A.avgInv)], ['Average customers owing', short(T.avgDeb), short(A.avgDeb)], ['Average suppliers owed', short(T.avgCred), short(A.avgCred)],
            ['Stock turnover', `${num(T.itr, 2)}×`, `${num(A.itr, 2)}×`], ['Stock days', days(T.dio), days(A.dio)], ['Customer days', days(T.dso), days(A.dso)], ['Supplier days', days(T.dpo), days(A.dpo)], ['Cycle', days(T.ccc), days(A.ccc)],
          ].map((r) => tr(r.map(cell))))
          + `<p class="note">Stock days = average stock ÷ cost of goods sold (${short(c.cogs)}) × 365. Customer days use credit sales (${short(c.creditSales)}); supplier days use credit purchases (${short(c.creditPurchases)}).</p>`)}` },
      { key: 'buy', q: 'Are we buying the right amount?', big: `${num(sum(res.skuRuns.map((r) => sum(r.rows.map((x) => x.buyU)))), 0)}`, small: 'items ordered this year',
        body: () => `${chips('data-sku', res.skuRuns.map((r) => r.sku.name), i)}
          ${columns(M, [{ name: 'Customers want', cls: 's1', values: sr.rows.map((r) => r.demand) }, { name: 'We order', cls: 's2', values: sr.rows.map((r) => r.buyU) }], { fmt: (x) => num(x, 0) })}
          <p class="note">Order = what customers want + stock to keep for next month − stock already there.</p>
          ${numbers('buy', table(['Month', 'Opening', 'Sold', 'Ordered', 'Closing', 'Cost each', 'Average cost', 'Cost of goods sold', 'Closing value'],
            sr.rows.map((r) => tr([cell(M[r.month]), td(r.openU), td(r.demand), td(r.buyU, 0, r.isBulkBuy ? 'bulkcell' : ''), td(r.closeU), td(r.unitLanded, 2), td(r.avgCost, 2), td(r.cogs), td(r.closeV)]))))}` },
      { key: 'in', q: 'When do customers pay us?', big: short(res.ccc.closeDebtors), small: 'still owed to us on 31 March',
        body: () => `${columns(M, [{ name: 'Sold', cls: 's1', values: mo.sales }, { name: 'Money received', cls: 's2', values: mo.collections }])}
          <p class="note">${num(res.P[0] * 100, 0)}% arrives in the month of sale, ${num(res.P[1] * 100, 0)}% a month later, ${num(res.P[2] * 100, 0)}% two months later.</p>
          ${numbers('in', table(['Month', 'Sales', 'Cash sales', 'Credit sales', 'Received', 'Still owed'],
            M.map((m, k) => tr([cell(m), td(mo.sales[k]), td(mo.cashSales[k]), td(mo.creditSales[k]), td(mo.collections[k]), td(mo.debtors[k])]))))}` },
      { key: 'out', q: 'When do we pay suppliers?', big: short(res.ccc.closeCreditors), small: 'still to pay on 31 March',
        body: () => `${columns(M, [{ name: 'Goods received', cls: 's1', values: mo.supplierV }, { name: 'Paid', cls: 's2', values: mo.cashPurchases.map((x, k) => x + mo.creditorSettlements[k]) }])}
          <p class="note">Imported goods: ${esc(input().supplierTerms.Import.join(' / '))}% now, next month, the month after. Local goods: ${esc(input().supplierTerms.Domestic.join(' / '))}%.</p>
          ${numbers('out', table(['Month', 'Supplier value', 'Paid on receipt', 'Bought on credit', 'Paid later', 'Still owed'],
            M.map((m, k) => tr([cell(m), td(mo.supplierV[k]), td(mo.cashPurchases[k]), td(mo.creditPurchases[k]), td(mo.creditorSettlements[k]), td(mo.creditors[k])]))))}` },
    ]);
    host.querySelectorAll('[data-sku]').forEach((b) => { b.onclick = () => { api.ui.flowSku = +b.dataset.sku; api.rerender(); }; });
  }

  /* ---------------- cost per item, with a what-if calculator ---------------- */
  function cost(host) {
    const { E, rs, num, short, td, esc, input } = api;
    const cs = api.R().cs;
    const i = Math.min(api.ui.costSku, cs.sheets.length - 1);
    const saved = cs.sheets[i];
    const sku = saved.sku;
    const imported = sku.currency === 'USD';
    const levers = [
      ['sellPrice', 'Selling price (₹)', Math.round(sku.sellPrice * 0.5), Math.round(sku.sellPrice * 1.8), 1],
      ['purchasePrice', imported ? 'Supplier price (US$)' : 'Supplier price (₹)', Math.max(1, Math.round(sku.purchasePrice * 0.5)), Math.round(sku.purchasePrice * 1.8), imported ? 0.5 : 5],
      ['freightPerUnit', 'Freight per item (₹)', 0, Math.max(50, Math.round(sku.freightPerUnit * 3)), 1],
      ...(sku.bcdPct > 0 ? [['bcdPct', 'Customs duty (%)', 0, 70, 1]] : []),
      ['deliveryPerUnit', 'Delivery per order (₹)', 0, Math.max(100, Math.round(sku.deliveryPerUnit * 3)), 1],
    ];
    const money = (v) => (v <= -0.5 ? `−${rs(-v, 0)}` : rs(Math.max(0, v), 0));
    const parts = (s) => [
      ['Supplier price', s.lc.priceINR], ['Freight and insurance', s.lc.freight + s.lc.insurance], ['Customs, port, transport', s.lc.duty + s.lc.clearing + s.lc.inland], ['Landed cost', null],
      ['Packaging, delivery, fees', s.varSelling], ['Share of rent, salaries, ads', s.wh + s.ad + s.mk],
    ];
    const pools = Object.values(cs.pools);
    host.innerHTML = `${head('Cost per item', 'What one item really costs, and what is left over. Drag a slider to try a change.')}
      ${chips('data-sku', cs.sheets.map((x) => x.sku.name), i)}
      <div class="calc-grid">
        <section class="tile levers"><h3>Try a change</h3>
          ${levers.map(([k, label, min, max, step]) => `<label>${label}<output></output><input type="range" data-lever="${k}" min="${min}" max="${max}" step="${step}" value="${sku[k]}"></label>`).join('')}
          <div class="row"><button type="button" class="btn primary" data-save>Use these everywhere</button><button type="button" class="btn" data-undo>Undo</button></div>
        </section>
        <section class="tile result" aria-live="polite"></section>
      </div>
      ${cards('cost', [
        { key: 'winners', q: 'Which products make money?', big: `${cs.sheets.filter((x) => x.profit >= 0).length} of ${cs.sheets.length}`, small: 'earn after every cost',
          body: () => `${bars(cs.sheets.map((x) => ({ label: x.sku.name, value: x.profit, text: money(x.profit) })))}
            <p class="note">A loss here can still help: if selling price is above the item's own costs, it pays part of the rent and salaries.</p>
            ${numbers('winners', table(['Product', 'Items a year', 'Landed cost', 'Total cost', 'Price', 'Profit', 'Profit %', 'Contribution', 'P/V %'],
              cs.sheets.map((x) => tr([cell(esc(x.sku.name)), td(x.units), td(x.lc.landed, 2), td(x.costOfSales, 2), td(x.sku.sellPrice, 2), td(x.profit, 2), cell(`${num(x.profitPct, 1)}%`), td(x.contribution, 2), cell(`${num(x.pvRatio, 1)}%`)]))))}` },
        { key: 'shared', q: 'Who carries the shared costs?', big: short(pools.reduce((t, p) => t + p.total, 0)), small: 'rent, salaries, ads a year',
          body: () => `<div class="pools">${pools.map((p) => `<div><h4>${esc(p.label)}</h4><p class="note">${short(p.total)}, split by ${esc(p.basis.toLowerCase())}</p>
              ${bars(cs.sheets.map((x, k) => ({ label: x.sku.code, value: p.shares[k] * 100, text: `${num(p.shares[k] * 100, 0)}%`, cls: 's1' })))}</div>`).join('')}</div>
            ${numbers('shared', table(['Cost pool', 'Product', 'Basis', 'Share', 'Amount', 'Per item'],
              pools.flatMap((p) => cs.sheets.map((x, k) => tr([cell(esc(p.label)), cell(esc(x.sku.code)), td(p.weights[k], p.weights[k] < 1000 ? 2 : 0), cell(`${num(p.shares[k] * 100, 2)}%`), td(p.amounts[k]), td(p.perUnit[k], 2)])))))}` },
        { key: 'sheet', q: 'Can I see the full cost sheet?', big: money(saved.costOfSales), small: `total cost of one ${esc(sku.name)}`,
          body: () => {
            const lc = saved.lc;
            const line = (label, per, cls = '') => tr([cell(label), td(per, 2), td(per * saved.units)], cls);
            return table(['Cost sheet', 'Per item (₹)', `Year (${api.inr(saved.units)} items)`], [
              line('Supplier price', lc.priceINR), line('Freight', lc.freight), line('Insurance', lc.insurance), line('Basic customs duty', lc.bcd), line('Social welfare surcharge', lc.sws),
              line('Clearing and port', lc.clearing), line('Transport to warehouse', lc.inland), line('Landed cost', lc.landed, 'hl'),
              line('Warehouse overheads', saved.wh), line('Administration overheads', saved.ad), line('Cost ready for sale', saved.readyCost, 'sub'),
              line('Packaging', sku.packagingPerUnit), line('Delivery', sku.deliveryPerUnit), line('Payment and marketplace fees', saved.fee), line('Marketing', saved.mk),
              line('Cost of sales', saved.costOfSales, 'hl'), line(saved.profit >= 0 ? 'Profit' : 'Loss', saved.profit), line('Selling price', sku.sellPrice, 'total')]);
          } },
      ])}`;

    const result = host.querySelector('.result');
    const sliders = [...host.querySelectorAll('[data-lever]')];
    const draft = () => {
      const next = JSON.parse(JSON.stringify(input()));
      sliders.forEach((s) => { next.skus[i][s.dataset.lever] = Number(s.value); });
      return next;
    };
    const draw = () => {
      sliders.forEach((s) => { s.parentElement.querySelector('output').textContent = Number(s.value).toLocaleString('en-IN'); });
      const s = E.costSheets(draft()).sheets[i];
      const change = s.profit - saved.profit;
      result.innerHTML = `<div class="verdict-line"><div><span>${s.profit >= 0 ? 'You keep' : 'You lose'} on each one</span><b class="${s.profit < 0 ? 'bad-t' : 'good'}">${money(Math.abs(s.profit))}</b></div>
        <span class="pill ${Math.abs(change) < 0.5 ? '' : change > 0 ? 'safe' : 'over'}">${Math.abs(change) < 0.5 ? 'as saved' : `${change > 0 ? '▲' : '▼'} ${money(Math.abs(change))} than saved`}</span></div>
        ${falls(s.sku.sellPrice, parts(s), money, 'Selling price', s.profit >= 0 ? 'Profit' : 'Loss')}`;
    };
    sliders.forEach((s) => { s.oninput = draw; });
    host.querySelector('[data-undo]').onclick = () => { sliders.forEach((s) => { s.value = sku[s.dataset.lever]; }); draw(); };
    host.querySelector('[data-save]').onclick = () => api.commit(draft());
    host.querySelectorAll('[data-sku]').forEach((b) => { b.onclick = () => { api.ui.costSku = +b.dataset.sku; api.rerender(); }; });
    draw();
  }

  /* ---------------- cash and accounts ---------------- */
  function tAccount(title, left, right, heads = ['Dr', 'Cr']) {
    const { sum, inr, esc } = api;
    const total = Math.max(sum(left.filter((r) => r[2] !== 'ind').map((r) => r[1])), sum(right.filter((r) => r[2] !== 'ind').map((r) => r[1])));
    const side = (rows) => rows.map((r) => `<div class="row ${r[2] || ''}"><span class="${r[2] === 'ind' ? 'ind' : ''}">${esc(r[0])}</span><span>${inr(r[1], 2)}</span></div>`).join('');
    return `<h4>${esc(title)}</h4><div class="tform">${[[heads[0], left], [heads[1], right]].map(([h, rows]) => `<div><h4><span>${h}</span><span>₹</span></h4>${side(rows)}<div class="row tot"><span>Total</span><span>${inr(total, 2)}</span></div></div>`).join('')}</div>`;
  }

  function ledger(res, acct) {
    const { M, sum, inr, esc } = api;
    const posts = res.ledger.accounts.get(acct) || [];
    const bal = res.ledger.balance(acct);
    const dr = posts.filter((p) => p.dr);
    const cr = posts.filter((p) => p.cr);
    const tot = Math.max(sum(dr.map((p) => p.dr)) + Math.max(0, -bal), sum(cr.map((p) => p.cr)) + Math.max(0, bal));
    const line = (p, amt) => `<div class="row"><span>${p.month < 0 ? 'Open' : M[p.month]} · ${esc(p.narration)}</span><span>${inr(amt, 2)}</span></div>`;
    const side = (title, list, key, carried) => `<div><h4><span>${title}</span><span>₹</span></h4>${list.map((p) => line(p, p[key])).join('')}${carried > 0.004 ? `<div class="row res"><span>Balance c/d</span><span>${inr(carried, 2)}</span></div>` : ''}<div class="row tot"><span>Total</span><span>${inr(tot, 2)}</span></div></div>`;
    return `<div class="tform scroll">${side(`Dr: ${esc(acct)}`, dr, 'dr', -bal)}${side('Cr', cr, 'cr', bal)}</div>`;
  }

  function cash(host) {
    const { M, short, num, td, esc, sum, input } = api;
    const res = api.result();
    const mo = res.monthly;
    const cb = res.cashBudget;
    const g = input().global;
    const fa = res.finalAccounts;
    const L = res.liquidity;
    const yb = fa.bs;
    const T = res.ccc.textbook;
    const ratio = (x) => (x === null || !isFinite(x) ? '?' : num(x, 2));
    const monthly = (name, values, fmt) => columns(M, [{ name, cls: 's1', values }], { fmt });
    const pct = (a, b) => a.map((x, k) => (b[k] > 0 ? (x / b[k]) * 100 : 0));
    const acct = res.ledger.names.includes(api.ui.ledgerAcct) ? api.ui.ledgerAcct : res.ledger.names[0];
    const score = cards('score', [
      { key: 'current', q: 'Can we pay our bills?', big: ratio(L.currentRatio), small: 'current ratio', tone: L.band.tone, mark: L.currentRatio === null ? null : L.currentRatio < 1.2 ? ['watch', 'too tight'] : L.currentRatio > 3 ? ['watch', 'idle money'] : ['ok', 'on track'],
        body: () => `${equation([[short(L.ca), 'stock + owed to us + cash'], '÷', [short(L.cl), 'suppliers + overdraft'], '=', [ratio(L.currentRatio), esc(L.band.text)]])}
          ${columns(M, [{ name: 'Current ratio at month end (1.2 to 3 is comfortable)', cls: 's1', values: res.bs.map((b) => b.currentRatio || 0) }], { fmt: (x) => num(x, 1), limit: 1.2, limitLabel: 'minimum 1.2' })}` },
      { key: 'quick', q: 'And without selling stock?', big: ratio(L.quickRatio), small: 'quick ratio', mark: L.quickRatio === null ? null : L.quickRatio >= 1 ? ['ok', 'on track'] : ['watch', 'too tight'],
        body: () => `${equation([[short(L.ca - L.inventory), 'owed to us + cash'], '÷', [short(L.cl), 'suppliers + overdraft'], '=', [ratio(L.quickRatio), 'quick ratio']])}
          ${monthly('Quick ratio at month end', res.bs.map((b) => b.quickRatio || 0), (x) => num(x, 1))}` },
      { key: 'gross', q: 'What is left after the goods?', big: `${num(L.grossMarginPct, 1)}%`, small: 'gross margin',
        body: () => `${equation([[short(fa.trading.grossProfit), 'gross profit'], '÷', [short(fa.trading.sales), 'sales'], '=', [`${num(L.grossMarginPct, 1)}%`, 'of every ₹100']])}
          ${monthly('Gross margin %', pct(mo.grossProfit, mo.sales), (x) => `${num(x, 0)}%`)}` },
      { key: 'net', q: 'And after everything?', big: `${num(L.netMarginPct, 1)}%`, small: 'net margin', mark: fa.pl.netProfit > 0 ? ['ok', 'in profit'] : ['watch', 'loss'], tone: L.netMarginPct < 0 ? 'bad' : '',
        body: () => `${equation([[short(fa.pl.netProfit), 'net profit'], '÷', [short(fa.trading.sales), 'sales'], '=', [`${num(L.netMarginPct, 1)}%`, 'of every ₹100']])}
          ${columns(M, [{ name: 'Profit', cls: 's2', values: mo.netProfit.map((x) => Math.max(0, x)) }, { name: 'Loss', cls: 'neg', values: mo.netProfit.map((x) => Math.max(0, -x)) }])}` },
      { key: 'turn', q: 'How fast does stock sell?', big: `${num(T.itr, 1)}×`, small: 'stock turnover a year',
        body: () => `${equation([[short(res.ccc.cogs), 'cost of goods sold'], '÷', [short(T.avgInv), 'average stock'], '=', [`${num(T.itr, 2)}×`, 'times a year']])}
          ${monthly('Stock held at month end', mo.closingInv, short)}` },
    ]);
    const line = (label, values, cls = '') => tr([cell(esc(label)), ...values.map((v) => td(v)), td(sum(values))], cls);
    const story = cards('books', [
      { key: 'budget', q: 'When does money come and go?', big: short(mo.cash[11]), small: 'cash at year end',
        body: () => `<p class="answer-line ${res.totals.monthsOverLimit.length ? 'bad' : 'good'}">${res.totals.monthsOverLimit.length
          ? `Cash runs short in <b>${M[res.totals.monthsOverLimit[0]]}</b>: the bank limit is not enough.`
          : res.totals.monthsInOD ? `We borrow from <b>${M[mo.od.findIndex((x) => x > 0.5)]}</b>, always within the bank limit.` : 'No borrowing needed all year.'}</p>
          ${columns(M, [{ name: 'In the bank', cls: 's2', values: mo.cash }, { name: 'Borrowed', cls: 's1', values: mo.od }], { limit: g.odLimit, limitLabel: 'bank limit' })}
          ${numbers('budget', table(['Cash budget (₹)', ...M, 'Total'], [
            ...cb.receipts.map((r) => line(r.label, r.values)), line('Total receipts', cb.months.map((x) => x.totalReceipts), 'sub'),
            ...cb.payments.map((r) => line(r.label, r.values)), line('Interest on overdraft', cb.months.map((x) => x.interest)), line('Total payments', cb.months.map((x) => x.totalPayments), 'sub'),
            line('Overdraft drawn', cb.months.map((x) => x.odDrawn)), line('Overdraft repaid', cb.months.map((x) => x.odRepaid)),
            tr([cell('Opening cash'), ...cb.months.map((x) => td(x.opening)), cell('')]), tr([cell('Closing cash'), ...cb.months.map((x) => td(x.closing)), cell('')], 'hl'),
            tr([cell('Overdraft balance'), ...cb.months.map((x) => td(x.odClosing, 0, x.odClosing > g.odLimit + 0.5 ? 'flag' : '')), cell('')])]))}` },
      { key: 'pl', q: 'Did we make money?', big: short(fa.pl.netProfit), small: 'net profit for the year', tone: fa.pl.netProfit < 0 ? 'bad' : '',
        body: () => {
          const ex = [...fa.pl.expenses].sort((a, b) => b.amount - a.amount);
          const shown = ex.slice(0, 4).map((e) => [e.label, e.amount]);
          return `${falls(fa.trading.sales, [['Cost of goods sold', fa.trading.cogs], ...shown, ['Everything else', sum(ex.slice(4).map((e) => e.amount))]], short, 'Sales', fa.pl.netProfit >= 0 ? 'Net profit' : 'Net loss')}
            ${numbers('pl', tAccount('Trading Account', [['To Opening stock', fa.trading.openingStock], ['To Purchases', fa.trading.purchases], ...(fa.trading.grossProfit >= 0 ? [['To Gross profit c/d', fa.trading.grossProfit, 'res']] : [])],
              [['By Sales', fa.trading.sales], ['By Closing stock', fa.trading.closingStock], ...(fa.trading.grossProfit < 0 ? [['By Gross loss c/d', -fa.trading.grossProfit, 'res']] : [])])
            + tAccount('Profit and Loss Account', [...(fa.trading.grossProfit < 0 ? [['To Gross loss b/d', -fa.trading.grossProfit]] : []), ...fa.pl.expenses.map((e) => [`To ${e.label}`, e.amount]), ...(fa.pl.netProfit >= 0 ? [['To Net profit', fa.pl.netProfit, 'res']] : [])],
              [...(fa.trading.grossProfit >= 0 ? [['By Gross profit b/d', fa.trading.grossProfit]] : []), ...(fa.pl.netProfit < 0 ? [['By Net loss', -fa.pl.netProfit, 'res']] : [])]))}`;
        } },
      { key: 'bs', q: 'What do we own and owe?', big: short(yb.totalAssets), small: 'total on each side',
        body: () => `<div class="pools"><div><h4>We own</h4>${bars([['Equipment', yb.faNet], ['Stock', yb.inventory], ['Owed to us', yb.debtors], ['Cash', yb.cash]].map(([label, v]) => ({ label, value: v, text: short(v), cls: 's2' })))}</div>
            <div><h4>Who paid for it</h4>${bars([['Owners', res.capital + fa.pl.netProfit], ['Suppliers', yb.creditors], ['Bank', yb.od]].map(([label, v]) => ({ label, value: v, text: short(v), cls: 's1' })))}</div></div>
          ${numbers('bs', tAccount('Balance Sheet as at 31 March', [['Capital (opening)', res.capital, 'ind'], [`Net ${fa.pl.netProfit >= 0 ? 'profit' : 'loss'}`, Math.abs(fa.pl.netProfit), 'ind'], ['Capital (closing)', res.capital + fa.pl.netProfit], ['Sundry creditors', yb.creditors], ['Bank overdraft', yb.od]],
            [['Fixed assets (net)', yb.faNet], ['Closing stock', yb.inventory], ['Sundry debtors', yb.debtors], ['Cash at bank', yb.cash]], ['Liabilities', 'Assets']))}` },
      { key: 'tb', q: 'Do the books balance?', big: Math.abs(res.trialBalance.totalDr - res.trialBalance.totalCr) < 0.5 ? 'Yes' : 'No', small: 'trial balance',
        body: () => `${equation([[short(res.trialBalance.totalDr), 'total debits'], '=', [short(res.trialBalance.totalCr), 'total credits']])}
          ${numbers('tb', table(['Account', 'Debit (₹)', 'Credit (₹)'], res.trialBalance.rows.map((r) => tr([cell(esc(r.account)), r.dr ? td(r.dr, 2) : cell(''), r.cr ? td(r.cr, 2) : cell('')]))))}` },
      { key: 'journal', q: 'What happened, in order?', big: `${res.journal.length}`, small: 'journal entries',
        body: () => {
          const shown = res.journal.filter((j) => String(j.month) === api.ui.journalMonth);
          const list = shown.length ? shown : res.journal.filter((j) => j.month === 0);
          return `<div class="chips">${['Open', ...M].map((m, k) => `<button type="button" data-jm="${k - 1}" aria-pressed="${list[0] && list[0].month === k - 1}">${m}</button>`).join('')}</div>
            <div class="entries">${list.map((j) => `<article><p>${esc(j.narration)}</p>${j.lines.map((l) => `<div class="${l.dr ? 'dr' : 'cr'}"><span>${l.dr ? 'Dr' : 'Cr'} ${esc(l.acct)}</span><b>${api.inr(l.dr || l.cr, 2)}</b></div>`).join('')}</article>`).join('')}</div>`;
        } },
      { key: 'ledger', q: 'What happened to one account?', big: `${res.ledger.names.length}`, small: 'ledger accounts',
        body: () => `<div class="chips">${res.ledger.names.map((n) => `<button type="button" data-acct="${esc(n)}" aria-pressed="${n === acct}">${esc(n)}</button>`).join('')}</div>
          <div class="verdict-line"><div><span>Balance of ${esc(acct)}</span><b>${short(Math.abs(res.ledger.balance(acct)))} ${res.ledger.balance(acct) >= 0 ? 'Dr' : 'Cr'}</b></div></div>
          ${numbers('ledger', ledger(res, acct))}` },
    ]);
    host.innerHTML = `${head('Cash and accounts', 'Is the business healthy? Tap a card to see why.')}<h3 class="group-title">Health scores</h3>${score}<h3 class="group-title">The story of the money</h3>${story}`;
    host.querySelectorAll('[data-jm]').forEach((b) => { b.onclick = () => { api.ui.journalMonth = b.dataset.jm; api.rerender(); }; });
    host.querySelectorAll('[data-acct]').forEach((b) => { b.onclick = () => { api.ui.ledgerAcct = b.dataset.acct; api.rerender(); }; });
  }

  /* ---------------- festive plan ---------------- */
  function twin(host) {
    const { M, short, num, rs, input } = api;
    const c = api.R().cmp;
    const b = c.base;
    const u = c.bulk;
    const F = input().festive;
    const limit = input().global.odLimit;
    const over = u.totals.monthsOverLimit;
    const plan = (title, r, cls) => `<article class="tile plan ${cls}"><h3>${title}</h3>
      <div><span>Profit for the year</span><b>${short(r.totals.netProfit)}</b></div>
      <div><span>Most borrowed</span><b class="${r.totals.peakOD > limit ? 'bad-t' : ''}">${short(r.totals.peakOD)}</b></div>
      <div><span>Most stock held</span><b>${short(Math.max(...r.monthly.closingInv))}</b></div>
      <span class="pill ${r.totals.monthsOverLimit.length ? 'over' : 'safe'}">${r.totals.monthsOverLimit.length ? `Over the bank limit in ${r.totals.monthsOverLimit.map((m) => M[m]).join(', ')}` : 'Stays within the bank limit'}</span></article>`;
    const slider = (path, label, value, min, max, shown) => `<label>${label}<output>${shown}</output><input type="range" data-path="${path}" min="${min}" max="${max}" step="1" value="${value}"></label>`;
    const minCR = (r) => Math.min(...r.bs.map((x) => (x.currentRatio === null ? Infinity : x.currentRatio)));
    const metrics = [['Saved on purchases', 0, c.purchaseSaving, rs], ['Gross profit', b.totals.grossProfit, u.totals.grossProfit, rs], ['Overdraft interest', b.totals.interest, u.totals.interest, rs],
      ['Net profit', b.totals.netProfit, u.totals.netProfit, rs], ['Lowest cash before borrowing', b.totals.lowestBeforeFinancing, u.totals.lowestBeforeFinancing, rs],
      ['Peak overdraft', b.totals.peakOD, u.totals.peakOD, rs], ['Stock turnover (monthly average)', b.ccc.monthlyAvg.itr, u.ccc.monthlyAvg.itr, (x) => num(x, 2)],
      ['Cycle days (monthly average)', b.ccc.monthlyAvg.ccc, u.ccc.monthlyAvg.ccc, days], ['Cycle days (year-end)', b.ccc.textbook.ccc, u.ccc.textbook.ccc, days], ['Lowest current ratio', minCR(b), minCR(u), (x) => num(x, 2)]];
    host.innerHTML = `${head('Festive plan', 'Buy every month, or buy the festive stock early at a discount?')}
      <div class="answer-line ${over.length ? 'bad' : 'good'}">${over.length
        ? `Buying early adds <b>${short(u.totals.netProfit - b.totals.netProfit)}</b> of profit, but needs <b>${short(u.totals.peakOD)}</b> when the bank allows ${short(limit)}.`
        : `Buying early changes profit by <b>${short(u.totals.netProfit - b.totals.netProfit)}</b> and stays within the bank limit.`}</div>
      <div class="calc-grid">
        <section class="tile levers"><h3>Change the big order</h3>
          ${slider('festive.buyMonth', 'Order in', F.buyMonth, 0, 11, M[F.buyMonth])}
          ${slider('festive.coverToMonth', 'Stock lasts until', F.coverToMonth, 0, 11, M[F.coverToMonth])}
          ${slider('festive.discountPct', 'Discount (%)', F.discountPct, 0, 25, F.discountPct)}
          ${slider('global.odLimit', 'Bank limit (₹)', limit, 0, 15000000, short(limit))}
        </section>
        <div class="plans">${plan('Buy monthly', b, '')}${plan('Festive bulk buy', u, 'alt')}</div>
      </div>
      <section class="tile"><h3>Borrowing, month by month</h3>
        ${columns(M, [{ name: 'Buy monthly', cls: 's2', values: b.monthly.od }, { name: 'Bulk buy', cls: 's1', values: u.monthly.od }], { limit, limitLabel: 'bank limit' })}
        ${numbers('twin', table(['Measure', 'Buy monthly', 'Bulk buy'], metrics.map(([label, x, y, f]) => tr([cell(label), cell(f(x)), cell(f(y))]))))}
      </section>
      <h3 class="group-title">Ways to fix a cash crunch</h3>
      <div class="ideas">${[['Split the delivery', 'Keep the bulk price, receive and pay in three parts.'], ['Order later, pay later', 'A shorter window plus 60-day terms cuts the peak sharply.'],
        ['Arrange money first', 'Raise the overdraft limit, or borrow against shop invoices.'], ['Get paid sooner', 'Push prepaid offers over cash on delivery and shop credit.'],
        ['Bulk only fast sellers', 'Tees and joggers move quickly; keep sneakers monthly.'], ['Take pre-orders', 'Collect from customers before paying the supplier.']]
        .map(([t, d]) => `<article class="tile"><h4>${t}</h4><p>${d}</p></article>`).join('')}</div>`;
  }

  /* ---------------- proof ---------------- */
  function checks(host) {
    const { E, num, esc } = api;
    const cases = E.verifications();
    const cmp = api.R().cmp;
    const passed = cases.filter((c) => c.pass).length;
    const list = cases.map((c) => ({ key: c.id, q: esc(c.title), big: c.pass ? '✓ Matches' : '✗ Differs', small: `hand-solved problem ${esc(c.id)}`, tone: c.pass ? '' : 'bad',
      body: () => `<p class="note">${esc(c.given)}</p>${table(['Step', 'Working', 'This tool', 'By hand'], c.steps.map((s) => tr([cell(esc(s.label)), `<td class="work">${esc(s.formula)}</td>`, cell(num(s.value, 2)), cell(`${num(s.expected, 2)} ${s.pass ? '✓' : '✗'}`)])))}` }));
    host.innerHTML = `${head('Proof it is right', `${passed} of ${cases.length} hand-solved problems match the engine behind every screen.`)}
      ${cards('checks', list)}
      <div class="plans">${[['Buy monthly', cmp.base], ['Festive bulk buy', cmp.bulk]].map(([title, res]) => `<article class="tile"><h3>${title}: books check</h3>
        ${res.checks.map((k) => `<div class="check"><span class="ic ${k.ok ? 'ok' : 'no'}">${k.ok ? '✓' : '✗'}</span><div title="${esc(k.detail)}">${esc(k.label)}</div></div>`).join('')}</article>`).join('')}</div>`;
  }

  /* ---------------- your numbers: sliders in, results out ---------------- */
  function playground(host) {
    const { E, short, input } = api;
    const g = input().global;
    const start = { demandPct: 0, pricePct: 0, costPct: 0, fx: g.fxRate, shift: 0, longTerms: false };
    const rows = [['demandPct', 'Customers want', -50, 50, (v) => `${v > 0 ? '+' : ''}${v}%`], ['pricePct', 'Our selling prices', -20, 20, (v) => `${v > 0 ? '+' : ''}${v}%`],
      ['costPct', 'Supplier prices', -20, 30, (v) => `${v > 0 ? '+' : ''}${v}%`], ['fx', '₹ per US dollar', Math.min(70, Math.floor(g.fxRate)), Math.max(100, Math.ceil(g.fxRate)), (v) => `₹${v}`],
      ['shift', 'Sales moved to customers who pay at once', 0, 15, (v) => `${v} points`]];
    host.innerHTML = `${head('Your numbers', 'Move a slider and watch the year change. Nothing is saved until you choose to.')}
      <div class="calc-grid">
        <section class="tile levers"><h3>What if...</h3>
          ${rows.map(([k, label, min, max]) => `<label>${label}<output></output><input type="range" data-what="${k}" min="${min}" max="${max}" step="1" value="${start[k]}"></label>`).join('')}
          <label class="switch"><input type="checkbox" data-what="longTerms"> Shoe supplier lets us pay over 60 days</label>
          <div class="row"><button type="button" class="btn primary" data-save>Use these everywhere</button><button type="button" class="btn" data-undo>Undo</button></div>
        </section>
        <section class="results" aria-live="polite"></section>
      </div>`;
    const fields = [...host.querySelectorAll('[data-what]')];
    const levers = () => Object.fromEntries(fields.map((f) => [f.dataset.what, f.type === 'checkbox' ? f.checked : Number(f.value)]));
    const measure = (data) => {
      const r = E.compare(data).base;
      return [['Profit for the year', r.totals.netProfit, short, 1], ['Cash at year end', r.monthly.cash[11], short, 1], ['Most borrowed', r.totals.peakOD, short, -1],
        ['Customers owe us at year end', r.ccc.closeDebtors, short, -1], ['Sales for the year', r.totals.sales, short, 1], ['Most stock held', Math.max(...r.monthly.closingInv), short, 0]];
    };
    const draw = () => {
      rows.forEach(([k, , , , fmt]) => { const f = fields.find((x) => x.dataset.what === k); f.parentElement.querySelector('output').textContent = fmt(Number(f.value)); });
      const now = measure(input());
      const next = applyLevers(input(), levers());
      const valid = E.validate(next);
      const results = host.querySelector('.results');
      if (!valid.ok) { results.innerHTML = `<article class="tile"><p class="bad-t">${api.esc(valid.errors[0])}</p></article>`; return; }
      results.innerHTML = measure(next).map(([label, value, fmt, good], i) => {
        const was = now[i][1];
        const diff = value - was;
        const top = Math.max(Math.abs(value), Math.abs(was), 1e-9);
        const tone = Math.abs(diff) < 0.05 || !good ? '' : diff * good > 0 ? 'safe' : 'over';
        return `<article class="tile"><span>${label}</span><b>${fmt(value)}</b>
          <div class="ba"><i style="width:${(Math.abs(was) / top) * 100}%"></i><em>now ${fmt(was)}</em></div>
          <div class="ba after"><i style="width:${(Math.abs(value) / top) * 100}%"></i><em>what if</em></div>
          <span class="pill ${tone}">${Math.abs(diff) < 0.05 ? 'no change' : diff > 0 ? '▲ higher' : '▼ lower'}</span></article>`;
      }).join('');
    };
    fields.forEach((f) => { f.oninput = draw; });
    host.querySelector('[data-undo]').onclick = () => { fields.forEach((f) => { if (f.type === 'checkbox') f.checked = false; else f.value = start[f.dataset.what]; }); draw(); };
    host.querySelector('[data-save]').onclick = () => api.commit(applyLevers(input(), levers()));
    draw();
  }

  function init(given) { api = given; }

  return { applyLevers, waterfall, init, flow, cost, cash, twin, checks, playground };
});
