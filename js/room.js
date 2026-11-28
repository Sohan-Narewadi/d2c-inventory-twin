/* Control room: a one-screen dashboard of the month. Stat tiles, money chart, product bubbles, cash gauge, cycle, table. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Room = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  const total = (a) => a.reduce((s, x) => s + x, 0);

  /* ---------------- pure view logic ---------------- */
  const kindOf = (name) => (/shoe|sneaker/i.test(name) ? 'shoe' : /\btees?\b|t-shirt/i.test(name) ? 'tee'
    : /hoodie/i.test(name) ? 'hoodie' : /jogger|pant/i.test(name) ? 'jogger' : 'box');

  const cashStatus = (od, limit) => (od > limit + 0.5 ? 'over' : od > 0.5 ? 'borrowing' : 'safe');

  function monthView(res, m, odLimit) {
    const mo = res.monthly;
    const products = res.skuRuns.map((r) => ({
      code: r.sku.code, name: r.sku.name, kind: kindOf(r.sku.name),
      units: r.rows[m].closeU, max: Math.max(1, ...r.rows.map((x) => x.closeU)), stockValue: r.rows[m].closeV,
      sold: r.rows[m].soldU, sales: r.rows[m].sales, salesToDate: total(r.rows.slice(0, m + 1).map((x) => x.sales)),
    }));
    return {
      products, units: total(products.map((p) => p.units)),
      stockValue: mo.closingInv[m], debtors: mo.debtors[m], creditors: mo.creditors[m],
      sales: mo.sales[m], profitMonth: mo.netProfit[m], profitToDate: total(mo.netProfit.slice(0, m + 1)), profitYear: res.totals.netProfit,
      cash: mo.cash[m], od: mo.od[m], status: cashStatus(mo.od[m], odLimit),
    };
  }

  // Places circles one by one on a spiral, each at the first spot that touches no earlier circle.
  function packCircles(radii) {
    const placed = [];
    radii.forEach((r) => {
      let x = 0;
      let y = 0;
      for (let t = 0; placed.some((p) => p.r && r && Math.hypot(p.x - x, p.y - y) < p.r + r); t += 0.15) {
        x = Math.cos(t) * t * 2.2;
        y = Math.sin(t) * t * 2.2;
      }
      placed.push({ x, y, r });
    });
    return placed;
  }

  /* ---------------- screen ---------------- */
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    sales: icon('<path d="M3 20h18M6 16V10M12 16V5M18 16v-3"/>'),
    profit: icon('<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'),
    stock: icon('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>'),
    cash: icon('<path d="M3 6h18v12H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM6 9v.01M18 15v.01"/>'),
    shoe: icon('<path d="M3 16V8l4-1c1 3 4 3 5 1l3 4c2 2 6 1 6 4zM3 19h18"/>'),
    tee: icon('<path d="M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3c-1 3-7 3-8 0z"/>'),
    hoodie: icon('<path d="M8 6c0-5 8-5 8 0l5 4-1 10h-3v-8 8H7v-8 8H4L3 10zM8 6c1 4 7 4 8 0"/>'),
    jogger: icon('<path d="M7 3h10l2 18h-5l-2-11-2 11H5zM7 6h10"/>'),
    box: icon('<path d="M4 7h16v13H4zM4 7l2-3h12l2 3M10 11h4"/>'),
  };
  // Each chart tab has one unit, so it needs only one axis.
  const CHARTS = {
    sales: { label: 'Sales', series: ['Costs', 'Profit'], stacked: true, of: (r) => [r.monthly.sales.map((s, i) => s - Math.max(0, r.monthly.netProfit[i])), r.monthly.netProfit.map((p) => Math.max(0, p))] },
    cash: { label: 'Cash', series: ['Borrowed', 'In the bank'], of: (r) => [r.monthly.od, r.monthly.cash] },
    stock: { label: 'Stock', series: ['Stock value', 'Customers owe'], of: (r) => [r.monthly.closingInv, r.monthly.debtors] },
  };
  const STATUS = { safe: 'Safe', borrowing: 'Borrowing', over: 'Over the limit' };

  const state = { month: 6, chart: 'sales' };
  let timer = null;
  let ctx = null;
  let host = null;
  const q = (s) => host.querySelector(s);
  const all = (s) => host.querySelectorAll(s);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tween(el, to, fmt) {
    const from = Number(el.dataset.v || 0);
    cancelAnimationFrame(el._raf);
    el.dataset.v = to;
    if (still() || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 400);
      el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  const stat = (key, label, tab) => `<a class="tile stat" href="#${tab}" title="Show the working">
    <span class="ico">${ICONS[key]}</span><span class="lbl">${label}</span>
    <span class="row"><b data-stat="${key}"></b><span class="delta" data-delta="${key}"></span></span></a>`;

  function build() {
    const { res, esc } = ctx;
    const node = (k, label) => `<li><span class="lbl">${label}</span><b data-loop="${k}"></b><small data-days="${k}"></small></li>`;
    host.innerHTML = `<div class="dash">
      <div class="tile dash-head">
        <div><span class="hello">Hello 👋</span><h2>Here is <span data-month></span></h2></div>
        <div class="months" role="group" aria-label="Month">${MONTHS.map((m, i) => `<button type="button" data-m="${i}">${m}</button>`).join('')}</div>
        <button type="button" class="play" data-play></button>
      </div>

      <div class="dash-main">
        <div class="stats">
          ${stat('sales', 'Sales this month', 'flow')}
          ${stat('profit', 'Profit this month', 'cash')}
          ${stat('stock', 'Money in stock', 'flow')}
          ${stat('cash', 'Cash in bank', 'cash')}
        </div>

        <section class="tile">
          <div class="tile-head"><h3>Money report</h3>
            <div class="seg" role="group" aria-label="Chart">${Object.entries(CHARTS).map(([k, c]) => `<button type="button" data-chart="${k}">${c.label}</button>`).join('')}</div></div>
          <div class="headline"><b data-headline></b><span data-sub></span><span class="legend"><i class="s1"></i><em data-s="0"></em><i class="s2"></i><em data-s="1"></em></span></div>
          <div class="plot">
            <div class="yaxis" aria-hidden="true"><span></span><span></span><span></span></div>
            <div class="cols">${MONTHS.map((m, i) => `<button type="button" class="col" data-m="${i}"><span class="stack"><i class="s1"></i><i class="s2"></i></span><span class="x">${m}</span></button>`).join('')}</div>
            <div class="tip" hidden></div>
          </div>
        </section>

        <section class="tile">
          <div class="tile-head"><h3>The cash loop</h3><a href="#flow">Full-year working</a></div>
          <ol class="loop">${node('cash', 'Cash')}${node('stock', 'Stock')}${node('sale', 'Sold')}${node('wait', 'Waiting to be paid')}</ol>
          <p class="ccc"><b data-ccc></b> days our money is away <small data-ccc-sum></small></p>
          <p class="caveat" hidden>A year-end number misses the festive crunch. Check Cash health.</p>
        </section>

        <section class="tile">
          <div class="tile-head"><h3>Products this month</h3><a href="#cost">Cost per pair</a></div>
          <div class="table-wrap"><table>
            <thead><tr><th>Product</th><th>Sold</th><th>Sales</th><th>In stock</th><th>Profit each</th><th>Status</th></tr></thead>
            <tbody>${res.skuRuns.map((r) => `<tr><td><span class="ico">${ICONS[kindOf(r.sku.name)]}</span>${esc(r.sku.name)}</td><td></td><td></td><td><span class="mini"><i></i></span><span></span></td><td></td><td><span class="pill"></span></td></tr>`).join('')}</tbody>
          </table></div>
        </section>
      </div>

      <div class="dash-side">
        <section class="tile">
          <div class="tile-head"><h3>Top products</h3><small data-upto></small></div>
          <svg class="bubbles" role="img"></svg>
          <ul class="keys">${res.skuRuns.map((r, i) => `<li><i class="b${i % 5}"></i>${esc(r.sku.name)}</li>`).join('')}</ul>
        </section>

        <section class="tile health">
          <div class="tile-head"><h3>Cash health</h3><span class="pill" data-status></span></div>
          <svg viewBox="0 0 200 112" role="img" data-gauge><path class="track" d="M14 100a86 86 0 01172 0" pathLength="100"/><path class="fill" d="M14 100a86 86 0 01172 0" pathLength="100"/></svg>
          <p class="g-value"><b data-od></b><span data-limit></span></p>
          <div class="pair"><div><span class="lbl">Bank limit left</span><b data-room></b></div><div><span class="lbl">We owe suppliers</span><b data-owe></b></div></div>
        </section>

        <section class="tile">
          <div class="tile-head"><h3>Profit so far</h3><a href="#cash">Accounts</a></div>
          <p class="big" data-ytd></p>
          <div class="meter"><i data-ytd-bar></i></div>
          <p class="muted" data-year></p>
        </section>
      </div>
    </div>`;

    all('[data-m]').forEach((b) => { b.onclick = () => { stop(); state.month = +b.dataset.m; update(); }; });
    all('[data-chart]').forEach((b) => { b.onclick = () => { state.chart = b.dataset.chart; update(); }; });
    q('[data-play]').onclick = () => (timer ? stop() : play());
    all('.col').forEach((b, i) => {
      b.onpointerenter = b.onfocus = () => tip(i);
      b.onpointerleave = b.onblur = () => { q('.tip').hidden = true; };
    });
  }

  function tip(i) {
    const { res, short } = ctx;
    const c = CHARTS[state.chart];
    const data = c.of(res);
    const box = q('.tip');
    const first = state.chart === 'sales'
      ? `<p>Sales <b>${short(res.monthly.sales[i])}</b></p><p>Profit <b>${short(res.monthly.netProfit[i])}</b></p>`
      : c.series.map((s, k) => `<p>${s} <b>${short(data[k][i])}</b></p>`).join('');
    box.innerHTML = `<strong>${MONTHS[i]}</strong>${first}`;
    box.hidden = false;
    const col = all('.col')[i];
    box.style.left = `${Math.min(col.offsetLeft + col.offsetWidth, q('.plot').clientWidth - box.offsetWidth - 4)}px`;
  }

  function update() {
    const { res, short, odLimit, sheets } = ctx;
    const m = state.month;
    const v = monthView(res, m, odLimit);
    const prev = m ? monthView(res, m - 1, odLimit) : null;
    const count = (x) => Math.round(x).toLocaleString('en-IN');

    q('[data-month]').textContent = `${MONTHS[m]} at a glance`;
    q('[data-play]').textContent = timer ? '❚❚ Pause' : '▶ Play year';
    all('[data-m]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === m));

    // Stat tiles with the change from last month. Money tied up in stock is neither good nor bad on its own.
    [['sales', 'sales', 1], ['profit', 'profitMonth', 1], ['stock', 'stockValue', 0], ['cash', 'cash', 1]].forEach(([key, field, upIsGood]) => {
      tween(q(`[data-stat="${key}"]`), v[field], short);
      const d = q(`[data-delta="${key}"]`);
      const change = prev && Math.abs(prev[field]) > 0.5 ? ((v[field] - prev[field]) / Math.abs(prev[field])) * 100 : null;
      d.hidden = change === null;
      if (change === null) return;
      const flat = Math.abs(change) < 0.05;
      // a percentage of a near-zero or negative month means nothing, so show rupees then
      const size = prev[field] < 0 || Math.abs(change) > 300 ? short(Math.abs(v[field] - prev[field])) : `${Math.abs(change).toFixed(1)}%`;
      d.textContent = `${flat ? '' : change > 0 ? '▲ ' : '▼ '}${size}`;
      d.className = `delta ${!upIsGood || flat ? '' : change > 0 ? 'up' : 'down'}`;
    });

    // Money chart
    const c = CHARTS[state.chart];
    const data = c.of(res);
    const top = Math.max(1, ...MONTHS.map((_, i) => (c.stacked ? data[0][i] + data[1][i] : Math.max(data[0][i], data[1][i]))));
    q('.cols').className = `cols ${c.stacked ? 'stacked' : 'paired'}`;
    all('[data-chart]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.chart === state.chart));
    all('[data-s]').forEach((e) => { e.textContent = c.series[+e.dataset.s]; });
    all('.col').forEach((col, i) => {
      col.querySelector('i.s1').style.height = `${(data[0][i] / top) * 100}%`;
      col.querySelector('i.s2').style.height = `${(data[1][i] / top) * 100}%`;
      col.setAttribute('aria-label', `${MONTHS[i]}: ${c.series[0]} ${short(data[0][i])}, ${c.series[1]} ${short(data[1][i])}`);
    });
    [...q('.yaxis').children].forEach((s, i) => { s.textContent = short(top * (1 - i / 2)); });
    const head = { sales: [v.sales, 'sales'], cash: [v.cash, 'in the bank'], stock: [v.stockValue, 'held as stock'] }[state.chart];
    q('[data-headline]').textContent = short(head[0]);
    q('[data-sub]').textContent = `${head[1]} in ${MONTHS[m]}`;
    q('.tip').hidden = true;

    // Cash loop
    const T = res.ccc.textbook;
    const days = (x) => (x === null || !isFinite(x) ? '?' : x.toFixed(1));
    const loop = { cash: v.cash, stock: v.stockValue, sale: v.sales, wait: v.debtors };
    Object.entries(loop).forEach(([k, x]) => { q(`[data-loop="${k}"]`).textContent = short(x); });
    q('[data-days="cash"]').textContent = 'in the bank';
    q('[data-days="stock"]').textContent = `${days(T.dio)} days on shelf`;
    q('[data-days="sale"]').textContent = `${count(total(v.products.map((p) => p.sold)))} items`;
    q('[data-days="wait"]').textContent = `${days(T.dso)} days to collect`;
    q('[data-ccc]').textContent = days(T.ccc);
    q('[data-ccc-sum]').textContent = `full year: ${days(T.dio)} + ${days(T.dso)} - ${days(T.dpo)} supplier days`;
    q('.caveat').hidden = !(ctx.plan === 'bulk' && T.ccc !== null && ctx.baseCcc !== null && T.ccc <= ctx.baseCcc);

    // Product table
    all('.dash tbody tr').forEach((tr, i) => {
      const p = v.products[i];
      const each = sheets[i].profit;
      const margin = sheets[i].profitPct;
      const cell = tr.children;
      cell[1].textContent = count(p.sold);
      cell[2].textContent = short(p.sales);
      cell[3].querySelector('i').style.width = `${(p.units / p.max) * 100}%`;
      cell[3].lastElementChild.textContent = count(p.units);
      cell[4].textContent = short(each);
      const pill = cell[5].firstElementChild;
      pill.textContent = each < 0 ? 'Loses money' : margin < 10 ? 'Thin margin' : 'Earns well';
      pill.className = `pill ${each < 0 ? 'over' : margin < 10 ? 'borrowing' : 'safe'}`;
    });

    // Bubbles: area follows sales from April to the chosen month
    const values = v.products.map((p) => p.salesToDate);
    const order = values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
    const biggest = Math.max(1, values[order[0]]);
    const circles = packCircles(order.map((i) => Math.sqrt(values[i] / biggest) * 60));
    const xs = circles.flatMap((p) => [p.x - p.r, p.x + p.r]);
    const ys = circles.flatMap((p) => [p.y - p.r, p.y + p.r]);
    const svg = q('.bubbles');
    svg.setAttribute('viewBox', `${Math.min(...xs) - 2} ${Math.min(...ys) - 2} ${Math.max(...xs) - Math.min(...xs) + 4} ${Math.max(...ys) - Math.min(...ys) + 4}`);
    svg.setAttribute('aria-label', order.map((i) => `${v.products[i].name} ${short(values[i])}`).join(', '));
    svg.innerHTML = circles.map((p, k) => {
      const i = order[k];
      return `<g transform="translate(${p.x} ${p.y})"><circle class="b${i % 5}" r="${Math.max(0, p.r - 1)}"><title>${ctx.esc(v.products[i].name)}: ${short(values[i])}</title></circle>${p.r > 26 ? `<text dy="4" class="b${i % 5}">${short(values[i])}</text>` : ''}</g>`;
    }).join('');
    q('[data-upto]').textContent = `Apr to ${MONTHS[m]} sales`;

    // Gauge: share of the overdraft limit in use
    const used = odLimit > 0 ? v.od / odLimit : v.od > 0.5 ? 1 : 0;
    const fill = q('.health .fill');
    fill.style.strokeDasharray = `${Math.min(100, used * 100)} 100`;
    fill.style.opacity = used > 0 ? 1 : 0;
    q('.health').dataset.state = v.status;
    const status = q('[data-status]');
    status.textContent = STATUS[v.status];
    status.className = `pill ${v.status}`;
    tween(q('[data-od]'), v.od, short);
    q('[data-limit]').textContent = `borrowed of ${short(odLimit)}`;
    q('[data-gauge]').setAttribute('aria-label', `Borrowed ${short(v.od)} of ${short(odLimit)}: ${STATUS[v.status]}`);
    q('[data-room]').textContent = short(Math.max(0, odLimit - v.od));
    q('[data-owe]').textContent = short(v.creditors);

    tween(q('[data-ytd]'), v.profitToDate, short);
    const share = v.profitYear > 0 ? Math.max(0, Math.min(1, v.profitToDate / v.profitYear)) : 0;
    q('[data-ytd-bar]').style.width = `${share * 100}%`;
    q('[data-year]').textContent = `April to ${MONTHS[m]}. Full year ${short(v.profitYear)}.`;
  }

  function play() {
    if (state.month === 11) state.month = 0;
    timer = setInterval(() => {
      state.month += 1;
      if (state.month >= 11) stop();
      update();
    }, 1100);
    update();
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    const b = host && q('[data-play]');
    if (b) b.textContent = '▶ Play year';
  }

  // options: { res, plan, odLimit, baseCcc, sheets, company, short, esc }
  function render(el, options) {
    host = el;
    ctx = options;
    const signature = JSON.stringify([ctx.res.skuRuns.map((r) => r.sku.name)]);
    if (!q('.dash') || host.dataset.signature !== signature) {
      stop();
      build();
      host.dataset.signature = signature;
    }
    update();
  }

  return { monthView, packCircles, kindOf, render, stop };
});
