/* Control room: the four plain questions, the cash cycle and the year strip. */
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
      units: r.rows[m].closeU, max: Math.max(1, ...r.rows.map((x) => x.closeU)),
    }));
    return {
      products, units: total(products.map((p) => p.units)),
      stockValue: mo.closingInv[m], debtors: mo.debtors[m], creditors: mo.creditors[m],
      profitMonth: mo.netProfit[m], profitToDate: total(mo.netProfit.slice(0, m + 1)), profitYear: res.totals.netProfit,
      cash: mo.cash[m], od: mo.od[m], status: cashStatus(mo.od[m], odLimit),
    };
  }

  // Fractions of one turn. The full circle is the longer of (stock + collection days) and supplier days.
  function ringArcs({ dio, dso, dpo }) {
    if ([dio, dso, dpo].some((x) => x === null || !isFinite(x))) return null;
    const span = Math.max(dio + dso, dpo, 1);
    const f = (x) => Math.min(1, Math.max(0, x / span));
    return {
      stock: [0, f(dio)], collect: [f(dio), f(dio + dso)], supplier: [0, f(dpo)],
      gap: dio + dso > dpo ? [f(dpo), f(dio + dso)] : null,
    };
  }

  /* ---------------- screen ---------------- */
  const ICONS = {
    shoe: '<path d="M6 40c0-9 3-20 8-20 4 0 4 7 11 7 5 0 6-6 10-4 6 8 14 10 22 12 4 1 5 4 5 8H6z"/><path d="M6 47h56" /><path d="M28 28l5 6M34 25l5 7"/>',
    tee: '<path d="M22 8l-16 9 6 12 7-3v30h26V26l7 3 6-12-16-9c-2 8-18 8-20 0z"/>',
    hoodie: '<path d="M22 14c0-14 20-14 20 0l16 10-4 28-8-2V58H18V50l-8 2-4-28z"/><path d="M22 14c3 12 17 12 20 0M24 46h16"/>',
    jogger: '<path d="M19 8h26l6 50H39l-7-30-7 30H13z"/><path d="M19 15h26"/>',
    box: '<path d="M8 20l24-12 24 12v28L32 60 8 48z"/><path d="M8 20l24 12 24-12M32 32v28"/>',
  };
  const icon = (kind) => `<svg viewBox="0 0 68 64" aria-hidden="true">${ICONS[kind]}</svg>`;

  const STOPS = {
    cash: ['💰', 'Cash', 'Money in the bank. It pays suppliers, staff and ads. When it runs short, the overdraft fills the gap.'],
    stock: ['👟', 'Stock', 'Cash turned into shoes and clothes on the shelf. It earns nothing until someone buys it.'],
    debtors: ['🧾', 'Waiting to be paid', 'Sold, but the money has not arrived: cash on delivery, marketplaces and shop partners pay later.'],
    creditors: ['🤝', 'We owe suppliers', 'Goods received but not yet paid for. This is the supplier lending to us for free.'],
  };

  const state = { month: 6, stop: 'cash' };
  let timer = null;
  let ctx = null;
  let host = null;
  const q = (s) => host.querySelector(s);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tween(el, to, fmt) {
    const from = Number(el.dataset.v || 0);
    cancelAnimationFrame(el._raf);
    el.dataset.v = to;
    el.setAttribute('aria-label', fmt(to));
    if (still() || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 450);
      el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  const arc = (cls, r) => `<circle class="arc ${cls}" cx="160" cy="160" r="${r}" pathLength="100" stroke-dasharray="0 100"/>`;
  function setArc(cls, range) {
    const el = q(`.arc.${cls}`);
    const len = range ? (range[1] - range[0]) * 100 : 0;
    el.style.strokeDasharray = `${len} ${100 - len}`;
    el.style.strokeDashoffset = range ? -range[0] * 100 : 0;
    el.style.opacity = len ? 1 : 0;
  }

  function card(key, question, tab) {
    return `<article class="answer a-${key}"><h3>${question}</h3><p class="big" data-big="${key}"></p>
      <div class="extra" data-extra="${key}"></div><a href="#${tab}">Show the working →</a></article>`;
  }

  function build() {
    const { res, esc } = ctx;
    host.innerHTML = `<div class="room">
      <header class="hero">
        <p class="eyebrow">${esc(ctx.company)}</p>
        <h2>What is happening to our money in <span data-month></span>?</h2>
        <div class="player">
          <button type="button" class="play" data-play></button>
          <div class="scrub">
            <input type="range" min="0" max="11" step="1" aria-label="Month">
            <div class="ticks" aria-hidden="true">${MONTHS.map((m) => `<span>${m}</span>`).join('')}</div>
          </div>
        </div>
      </header>
      <p class="verdict-bar" role="status"></p>
      <div class="answers">
        ${card('stock', 'How much stock do we have?', 'flow')}
        ${card('locked', 'How much money is stuck in stock?', 'flow')}
        ${card('profit', 'How much profit are we making?', 'cash')}
        ${card('cash', 'Do we have enough cash?', 'cash')}
      </div>
      <section class="panel">
        <h3>The shelves</h3>
        <div class="shelves">${res.skuRuns.map((r) => `<figure class="shelf k-${kindOf(r.sku.name)}">
          <div class="bin"><div class="fill"></div>${icon(kindOf(r.sku.name))}</div>
          <figcaption><b></b><span>${esc(r.sku.name)}</span></figcaption></figure>`).join('')}</div>
      </section>
      <section class="panel cycle">
        <div class="ring">
          <svg viewBox="0 0 320 320" role="img" aria-labelledby="ringText">
            <g transform="rotate(-90 160 160)">
              <circle class="track" cx="160" cy="160" r="135"/><circle class="track" cx="160" cy="160" r="104"/>
              ${arc('stock', 135)}${arc('collect', 135)}${arc('supplier', 104)}${arc('gap', 104)}
              <g class="orbit"><circle cx="295" cy="160" r="7"/></g>
            </g>
          </svg>
          <div class="core"><b data-ccc></b><span>days our cash<br>is locked up</span></div>
        </div>
        <div class="story">
          <h3>The cash cycle</h3>
          <p id="ringText"></p>
          <div class="stops">${Object.entries(STOPS).map(([k, s]) => `<button type="button" data-stop="${k}"><span>${s[0]} ${s[1]}</span><b></b></button>`).join('')}</div>
          <p class="explain"></p>
          <p class="caveat" hidden></p>
        </div>
      </section>
      <section class="panel">
        <h3>The year at a glance</h3>
        <p class="muted small">Green bar: cash in the bank. Orange or red bar: money borrowed. Click a month.</p>
        <div class="year">${MONTHS.map((m, i) => `<button type="button" data-m="${i}"><span class="bars"><i class="c"></i><i class="o"></i></span>${m}</button>`).join('')}</div>
      </section>
    </div>`;

    q('input[type=range]').oninput = (e) => { stop(); state.month = +e.target.value; update(); };
    q('[data-play]').onclick = () => (timer ? stop() : play());
    host.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { stop(); state.month = +b.dataset.m; update(); }; });
    host.querySelectorAll('[data-stop]').forEach((b) => { b.onclick = () => { state.stop = b.dataset.stop; update(); }; });
  }

  function update() {
    const { res, short, odLimit } = ctx;
    const m = state.month;
    const v = monthView(res, m, odLimit);
    const T = res.ccc.textbook;
    const days = (x) => (x === null || !isFinite(x) ? '—' : x.toFixed(0));
    const count = (x) => Math.round(x).toLocaleString('en-IN');
    const extra = (k, html) => { q(`[data-extra="${k}"]`).innerHTML = html; };

    q('[data-month]').textContent = MONTHS[m];
    q('input[type=range]').value = m;
    q('input[type=range]').setAttribute('aria-valuetext', MONTHS[m]);
    q('[data-play]').textContent = timer ? '❚❚ Pause' : '▶ Play the year';

    const bar = q('.verdict-bar');
    bar.className = `verdict-bar ${v.status}`;
    bar.textContent = v.status === 'safe' ? `Yes. No borrowing needed: ${short(v.cash)} in the bank.`
      : v.status === 'borrowing' ? `Only with help: we have borrowed ${short(v.od)} of the ${short(odLimit)} the bank allows.`
        : `No. We need to borrow ${short(v.od)}, but the bank only allows ${short(odLimit)}. Bills would go unpaid.`;

    tween(q('[data-big="stock"]'), v.units, count);
    tween(q('[data-big="locked"]'), v.stockValue, short);
    tween(q('[data-big="profit"]'), v.profitToDate, short);
    tween(q('[data-big="cash"]'), v.cash, short);
    extra('stock', 'pairs and pieces in the warehouse at month end');
    extra('locked', `Customers owe us <b>${short(v.debtors)}</b><br>We owe suppliers <b>${short(v.creditors)}</b>`);
    extra('profit', `April to ${MONTHS[m]}. This month <b class="${v.profitMonth < 0 ? 'bad-t' : 'good'}">${short(v.profitMonth)}</b><br>Full year ${short(v.profitYear)}. Profit is not the same as cash.`);
    const used = odLimit > 0 ? v.od / odLimit : v.od > 0.5 ? 1 : 0;
    extra('cash', `Borrowed <b>${short(v.od)}</b> of ${short(odLimit)}<div class="meter ${v.status}"><i style="width:${Math.min(100, used * 100)}%"></i></div>`);
    q('.a-cash').dataset.status = v.status;

    host.querySelectorAll('.shelf').forEach((el, i) => {
      const p = v.products[i];
      el.querySelector('.fill').style.height = `${(p.units / p.max) * 100}%`;
      el.querySelector('b').textContent = count(p.units);
    });

    const arcs = ringArcs(T);
    ['stock', 'collect', 'supplier', 'gap'].forEach((k) => setArc(k, arcs && arcs[k]));
    q('[data-ccc]').textContent = days(T.ccc);
    q('#ringText').innerHTML = `Over the full year, stock sits <b class="c-stock">${days(T.dio)} days</b>, then customers take <b class="c-collect">${days(T.dso)} days</b> to pay. Suppliers wait <b class="c-supplier">${days(T.dpo)} days</b> for their money. We fund the <b class="c-gap">gap</b> ourselves.`;
    const amounts = { cash: v.cash, stock: v.stockValue, debtors: v.debtors, creditors: v.creditors };
    host.querySelectorAll('[data-stop]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.stop === state.stop);
      b.querySelector('b').textContent = short(amounts[b.dataset.stop]);
    });
    q('.explain').textContent = STOPS[state.stop][2];
    const caveat = q('.caveat');
    caveat.hidden = !(ctx.plan === 'bulk' && T.ccc !== null && ctx.baseCcc !== null && T.ccc <= ctx.baseCcc);
    caveat.textContent = caveat.hidden ? '' : `Careful: the bulk plan’s year-end cycle (${T.ccc.toFixed(1)} days) looks no worse than buying monthly (${ctx.baseCcc.toFixed(1)}). By 31 March the festive stock is gone, so this number misses the crunch. Trust the cash answer above.`;

    const top = Math.max(1, odLimit, ...res.monthly.cash, ...res.monthly.od);
    host.querySelectorAll('[data-m]').forEach((b, i) => {
      const x = monthView(res, i, odLimit);
      b.setAttribute('aria-pressed', i === m);
      b.setAttribute('aria-label', `${MONTHS[i]}: cash ${short(x.cash)}, borrowed ${short(x.od)}`);
      b.title = b.getAttribute('aria-label');
      b.querySelector('.c').style.height = `${(Math.max(0, x.cash) / top) * 100}%`;
      const o = b.querySelector('.o');
      o.style.height = `${(x.od / top) * 100}%`;
      o.classList.toggle('over', x.status === 'over');
    });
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
    if (b) b.textContent = '▶ Play the year';
  }

  // options: { res, plan, odLimit, baseCcc, company, short, esc }
  function render(el, options) {
    host = el;
    ctx = options;
    const signature = JSON.stringify([ctx.company, ctx.res.skuRuns.map((r) => r.sku.name)]);
    if (!q('.room') || host.dataset.signature !== signature) {
      stop();
      build();
      host.dataset.signature = signature;
    }
    update();
  }

  return { monthView, ringArcs, kindOf, render, stop };
});
