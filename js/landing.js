/* Landing page: live mini dashboard, the year in numbers, the particle cash loop, an order game, then the screens. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Landing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- pure game logic ---------------- */
  // Every combination of order month, months covered and supplier terms, run through the engine.
  function gamePlans(input, E) {
    const plans = {};
    let best = null;
    const base = E.compare(input).base.totals.netProfit;
    for (const buy of [4, 5, 6]) {
      for (const cover of [7, 8]) {
        for (const terms of ['usual', 'long']) {
          const trial = JSON.parse(JSON.stringify(input));
          trial.festive.buyMonth = buy;
          trial.festive.coverToMonth = cover;
          if (terms === 'long') trial.supplierTerms.Import = [0, 50, 50];
          if (!E.validate(trial).ok) continue;
          const res = E.compare(trial).bulk;
          const key = `${buy}-${cover}-${terms}`;
          const extra = res.totals.netProfit - base;
          const wins = res.totals.peakOD <= input.global.odLimit + 0.5 && extra > 0;
          plans[key] = { extra, peak: res.totals.peakOD, od: res.monthly.od, wins };
          if (wins && (!best || extra > plans[best].extra)) best = key;
        }
      }
    }
    return { plans, best };
  }

  /* ---------------- particle shapes ---------------- */
  // Each shape is drawn on a 200x200 canvas and sampled, so a particle has one home per shape.
  const DRAW = {
    rupee(c) { c.font = '800 190px system-ui, "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('₹', 100, 108); },
    shoe(c) {
      // high-top side view: collar, laces and side stripe are cut out so it reads as a sneaker
      c.fill(new Path2D('M14 140 L14 66 C14 52 30 46 42 54 C52 66 66 66 76 52 L92 46 L130 98 C150 108 188 108 194 132 L194 140 Z'));
      c.fill(new Path2D('M10 146 L196 146 C196 162 186 170 170 170 L28 170 C16 170 10 160 10 146 Z'));
      c.globalCompositeOperation = 'destination-out';
      c.lineCap = 'round';
      c.lineWidth = 7;
      [[78, 66, 100, 58], [88, 80, 110, 72], [98, 94, 120, 86]].forEach(([x, y, p, q]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(p, q); c.stroke(); });
      c.lineWidth = 9;
      c.beginPath(); c.moveTo(20, 122); c.quadraticCurveTo(80, 138, 150, 112); c.stroke();
      c.globalCompositeOperation = 'source-over';
    },
    bag(c) {
      c.fill(new Path2D('M42 68 L158 68 L170 180 L30 180 Z'));
      c.lineWidth = 13; c.beginPath(); c.arc(100, 68, 32, Math.PI, 0); c.stroke();
    },
    glass(c) {
      c.fillRect(46, 16, 108, 14); c.fillRect(46, 170, 108, 14);
      c.fill(new Path2D('M58 36 L142 36 L104 98 L142 164 L58 164 L96 98 Z'));
    },
  };

  function sample(draw, n) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 200;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.fillStyle = c.strokeStyle = '#fff';
    draw(c);
    const data = c.getImageData(0, 0, 200, 200).data;
    const on = [];
    for (let y = 0; y < 200; y += 2) for (let x = 0; x < 200; x += 2) if (data[(y * 200 + x) * 4 + 3] > 128) on.push([(x - 100) / 100, (y - 100) / 100]);
    return Array.from({ length: n }, () => {
      const p = on[(Math.random() * on.length) | 0] || [0, 0];
      return [p[0] + (Math.random() - 0.5) * 0.02, p[1] + (Math.random() - 0.5) * 0.02];
    });
  }

  const COLORS = ['#5d9420', '#5562bd', '#d98a0b', '#c2456a'];
  const SCENES = ['ring', 'rupee', 'shoe', 'bag', 'glass', 'loop'];
  const TINT = { rupee: 0, shoe: 1, bag: 2, glass: 3 };

  /* ---------------- screen ---------------- */
  let host = null;
  let raf = 0;
  let observer = null;
  let cleanup = [];
  let preview = 0;
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function swarm(canvas, labels, core) {
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    let cx = 0;
    let cy = 0;
    let R = 0;
    let scene = 'ring';
    const N = window.innerWidth < 800 ? 900 : 2200;
    const homes = {};
    Object.keys(DRAW).forEach((k) => { homes[k] = sample(DRAW[k], N); });
    const mouse = { x: -1e4, y: -1e4 };
    // Start scattered so the first frames show the loop forming.
    const dots = Array.from({ length: N }, (_, i) => ({
      x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, vx: 0, vy: 0,
      u: i / N, j: (Math.random() - 0.5) + (Math.random() - 0.5), k: Math.random(),
    }));

    function size() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const narrow = W < 800;
      cx = narrow ? W / 2 : W * 0.7;
      cy = narrow ? H * 0.28 : H * 0.5;
      R = narrow ? Math.min(W * 0.36, H * 0.2) : Math.min(W * 0.22, H * 0.36);
      const at = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      core.style.left = `${cx}px`;
      core.style.top = `${cy}px`;
      labels.forEach((el, i) => {
        el.style.left = `${cx + at[i][0] * R * 1.05}px`;
        el.style.top = `${cy + at[i][1] * R * 0.92}px`;
      });
      if (still()) frame(0);
    }

    function target(d, i, t) {
      if (scene === 'ring' || scene === 'loop') {
        const u = (d.u + t * (0.00002 + d.k * 0.000012)) % 1;
        const a = u * Math.PI * 2 - Math.PI / 2;
        const color = Math.floor(((u + 0.125) % 1) * 4);
        if (scene === 'ring') {
          const r = R * (1 + d.j * 0.11);
          return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.82, color];
        }
        const s = R * 1.08;
        return [cx + Math.sin(a) * s + d.j * 9, cy + Math.sin(a) * Math.cos(a) * s * 0.95 + d.j * 9, color];
      }
      const p = homes[scene][i];
      const wob = Math.sin(t * 0.0016 + d.k * 20) * 1.6;
      return [cx + p[0] * R + wob, cy + p[1] * R + wob, TINT[scene]];
    }

    function frame(t) {
      const calm = still();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = calm ? '#e9ece2' : 'rgba(233, 236, 226, 0.55)';
      ctx.fillRect(0, 0, W, H);
      const buckets = [[], [], [], []];
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const [tx, ty, color] = target(d, i, calm ? 0 : t);
        if (calm) { d.x = tx; d.y = ty; } else {
          d.vx = (d.vx + (tx - d.x) * (0.012 + d.k * 0.012)) * 0.82;
          d.vy = (d.vy + (ty - d.y) * (0.012 + d.k * 0.012)) * 0.82;
          const dx = d.x - mouse.x;
          const dy = d.y - mouse.y;
          const q = dx * dx + dy * dy;
          if (q < 8100 && q > 0.01) {
            const push = (1 - Math.sqrt(q) / 90) * 3.2;
            d.vx += (dx / Math.sqrt(q)) * push;
            d.vy += (dy / Math.sqrt(q)) * push;
          }
          d.x += d.vx;
          d.y += d.vy;
        }
        buckets[color].push(d);
      }
      buckets.forEach((list, c) => {
        ctx.fillStyle = COLORS[c];
        for (const d of list) ctx.fillRect(d.x, d.y, 1.8 + d.k * 1.8, 1.8 + d.k * 1.8);
      });
      if (scene === 'ring' && !calm) {
        const u = (t * 0.00009) % 1;
        const a = u * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * R;
        const y = cy + Math.sin(a) * R * 0.82;
        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowColor = ctx.fillStyle = COLORS[Math.floor(((u + 0.125) % 1) * 4)];
        ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.font = '800 21px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('₹', x, y + 1);
      }
    }

    function loop(t) {
      frame(t);
      raf = requestAnimationFrame(loop);
    }

    const move = (e) => { const b = canvas.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; };
    const leave = () => { mouse.x = mouse.y = -1e4; };
    const burst = (e) => {
      if (e.target.closest('a, button')) return;
      move(e);
      dots.forEach((d) => {
        const a = Math.atan2(d.y - mouse.y, d.x - mouse.x);
        d.vx += Math.cos(a) * (6 + d.k * 14);
        d.vy += Math.sin(a) * (6 + d.k * 14);
      });
    };
    const story = canvas.closest('.lp-story');
    story.addEventListener('pointermove', move);
    story.addEventListener('pointerleave', leave);
    story.addEventListener('pointerdown', burst);
    window.addEventListener('resize', size);
    cleanup.push(() => window.removeEventListener('resize', size));

    // Only animate while the story is on screen.
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !still()) raf = requestAnimationFrame(loop);
    });
    seen.observe(story);
    cleanup.push(() => seen.disconnect());

    size();
    return (next) => { scene = next; if (still()) frame(0); };
  }

  const OPEN = '<a class="lp-cta" href="#room">Open the dashboard</a>';

  function build({ input, res, E, short, esc }) {
    const T = res.ccc.textbook;
    const days = (x) => (x === null || !isFinite(x) ? '?' : Math.round(x));
    const one = (x) => (x === null || !isFinite(x) ? '?' : x.toFixed(1));
    const sku = res.skuRuns[0].sku;
    const sheets = E.costSheets(input).sheets.slice(0, 3);
    const twin = E.compare(input);
    const passed = res.checks.filter((c) => c.ok).length;
    const story = (title, stat, text) => `<h3>${title}</h3><p class="lp-stat">${stat}</p><p>${text}</p>`;
    const chapters = [
      ['ring', `<h2>One loop runs the whole brand.</h2><p>Cash buys stock, stock gets sold, the money comes back. Scroll to follow it.</p>`],
      ['rupee', story('It starts as cash', short(input.opening.cash), 'in the bank on 1 April. Cash pays for everything, but sitting still it earns nothing.')],
      ['shoe', story('Cash becomes sneakers', `${days(T.dio)} days`, `is how long stock waits on the shelf. ${short(res.totals.purchases)} of goods bought this year.`)],
      ['bag', story('Someone buys a pair', short(sku.sellPrice), `for one ${esc(sku.name)}. Across all products, ${short(res.totals.sales)} of sales in a year.`)],
      ['glass', story('Sold is not the same as paid', `${days(T.dso)} days`, 'until the money lands. Shops and marketplaces pay later.')],
      ['loop', story('Then it goes round again', `${days(T.ccc)} days`, `Cash Conversion Cycle: shelf days (${one(T.dio)}) plus waiting days (${one(T.dso)}), minus supplier days (${one(T.dpo)}). It comes to ${one(T.ccc)} before rounding each part.`)],
    ];
    const lever = (name, title, options) => `<fieldset><legend>${title}</legend>${options.map(([v, l], i) => `<label><input type="radio" name="${name}" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>`;
    const figure = (value, label) => `<div><b>${value}</b><span>${label}</span></div>`;

    host.innerHTML = `<div class="lp">
      <div class="lp-top"><span class="lp-brand"><i></i>D2C Inventory Twin</span>
        <nav aria-label="On this page"><button type="button" data-to=".lp-story">Cash loop</button><button type="button" data-to=".lp-game">Order game</button><button type="button" data-to=".lp-inside">What is inside</button></nav>${OPEN}</div>

      <header class="lp-hero">
        <div class="lp-pitch">
          <p class="lp-kicker">Sample brand: StrideKart (fictional)</p>
          <h1>Know where your money is.</h1>
          <p>Stock, cash, profit and borrowing for a sneaker brand, one month at a time.</p>
          <div class="lp-actions">${OPEN}<button type="button" class="lp-ghost" data-to=".lp-story">See the cash loop</button></div>
        </div>
        <div class="lp-preview tile">
          <div class="tile-head"><h3 data-p-title></h3><span class="pill" data-p-status></span></div>
          <div class="lp-mini">${['Sales', 'Money in stock', 'Cash in bank'].map((l) => `<div><span class="lbl">${l}</span><b></b></div>`).join('')}</div>
          <div class="lp-bars" role="group" aria-label="Sales by month. Pick a month.">${E.MONTHS.map((m, i) => `<button type="button" data-p="${i}" aria-label="${m}"><i></i><span>${m[0]}</span></button>`).join('')}</div>
          <p class="lp-borrow"><span data-p-borrow></span><span class="meter"><i></i></span></p>
        </div>
      </header>

      <section class="lp-band" aria-label="The year in numbers">
        ${figure(short(res.totals.sales), 'sales in the year')}
        ${figure(short(res.totals.netProfit), 'net profit')}
        ${figure(`${one(T.ccc)} days`, 'cash conversion cycle')}
        ${figure(short(res.totals.peakOD), 'most borrowed at once')}
      </section>

      <section class="lp-story">
        <div class="lp-stage">
          <canvas aria-hidden="true"></canvas>
          <p class="lp-core"><b>${days(T.ccc)}</b>days before our<br>rupee comes home</p>
          <div class="lp-labels">${[['Cash', 1], ['Stock', 2], ['Sale', 3], ['Waiting', 4]].map(([l, i]) => `<button type="button" data-go="${i}">${l}</button>`).join('')}</div>
          <nav class="lp-dots" aria-label="Story steps">${['Start', 'Cash', 'Stock', 'Sale', 'Waiting', 'Repeat'].map((l, i) => `<button type="button" data-go="${i}"><span>${l}</span></button>`).join('')}</nav>
        </div>
        <div class="lp-chapters">${chapters.map(([scene, html]) => `<article class="lp-chapter" data-scene="${scene}"><div class="lp-copy">${html}</div></article>`).join('')}</div>
      </section>

      <section class="lp-game">
        <h2>Can you afford the festive order?</h2>
        <p>Buying early in bulk is cheaper. Earn extra profit without borrowing more than the bank allows (${short(input.global.odLimit)}).</p>
        <div class="lp-board">
          <div class="lp-levers tile">
            ${lever('buy', 'Place the big order in', [['4', 'August'], ['5', 'September'], ['6', 'October']])}
            ${lever('cover', 'Buy enough to last until', [['8', 'December'], ['7', 'November']])}
            ${lever('terms', 'Pay the shoe supplier', [['usual', 'The usual way'], ['long', 'Later, over 60 days']])}
          </div>
          <div class="lp-result tile" aria-live="polite">
            <p class="lp-verdict"></p>
            <div class="lp-figures"><div><b data-extra></b><span>extra profit compared with buying monthly</span></div><div><b data-peak></b><span>most we have to borrow</span></div></div>
            <div class="lp-od" role="img"><div class="lp-limit"><span>bank limit</span></div>${E.MONTHS.map((m) => `<div><i></i><span>${m}</span></div>`).join('')}</div>
            <p class="lp-score"></p>
          </div>
        </div>
      </section>

      <section class="lp-inside">
        <h2>Then open the working.</h2>
        <div class="lp-bento">
          <a class="tile wide" href="#flow"><h3>Order flow and cash cycle</h3><b class="lp-big">${one(T.ccc)} days</b>
            <span class="lp-chain"><i>Stock ${one(T.dio)}</i><i>+ Waiting ${one(T.dso)}</i><i>- Suppliers ${one(T.dpo)}</i></span></a>
          <a class="tile wide" href="#cost"><h3>Cost of every item</h3>${sheets.map((s) => `<span class="lp-line">${esc(s.sku.name)}<em class="pill ${s.profit < 0 ? 'over' : 'safe'}">${s.profit < 0 ? 'loses' : 'earns'} ${short(Math.abs(s.profit))}</em></span>`).join('')}</a>
          <a class="tile" href="#cash"><h3>Books and ratios</h3><b class="lp-big">${passed} of ${res.checks.length}</b><span>accounting checks pass, from journal to balance sheet.</span></a>
          <a class="tile" href="#twin"><h3>Festive twin</h3><b class="lp-big">${short(twin.bulk.totals.peakOD)}</b><span>borrowing needed if the brand buys festive stock in bulk.</span></a>
          <a class="tile accent" href="#inputs"><h3>Your numbers</h3><b class="lp-big">Change them</b><span>Prices, demand and payment terms. Everything recalculates.</span></a>
        </div>
        <div class="lp-end"><h2>See this month.</h2>${OPEN}</div>
      </section>
    </div>`;
    host.querySelectorAll('[data-to]').forEach((b) => {
      b.onclick = () => host.querySelector(b.dataset.to).scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
    });
  }

  // The hero is a small working copy of the dashboard. It steps through the year until someone picks a month.
  function wirePreview({ input, res, E, short }) {
    const box = host.querySelector('.lp-preview');
    const top = Math.max(1, ...res.monthly.sales);
    const label = { safe: 'Safe', borrowing: 'Borrowing', over: 'Over the limit' };
    let m = 6;
    const show = () => {
      const v = window.Room.monthView(res, m, input.global.odLimit);
      box.querySelector('[data-p-title]').textContent = `${E.MONTHS[m]} at a glance`;
      const status = box.querySelector('[data-p-status]');
      status.textContent = label[v.status];
      status.className = `pill ${v.status}`;
      [v.sales, v.stockValue, v.cash].forEach((x, i) => { box.querySelectorAll('.lp-mini b')[i].textContent = short(x); });
      box.querySelectorAll('[data-p]').forEach((b, i) => {
        b.setAttribute('aria-pressed', i === m);
        b.querySelector('i').style.height = `${(res.monthly.sales[i] / top) * 100}%`;
      });
      box.querySelector('[data-p-borrow]').textContent = `Borrowed ${short(v.od)} of ${short(input.global.odLimit)}`;
      const limit = input.global.odLimit;
      box.querySelector('.meter i').style.width = `${Math.min(100, limit > 0 ? (v.od / limit) * 100 : v.od > 0.5 ? 100 : 0)}%`;
    };
    box.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { clearInterval(preview); m = +b.dataset.p; show(); }; });
    show();
    if (!still()) preview = setInterval(() => { m = (m + 1) % 12; show(); }, 1600);
  }

  function wireStory() {
    const chapters = [...host.querySelectorAll('.lp-chapter')];
    const dots = [...host.querySelectorAll('.lp-dots button')];
    const labels = [...host.querySelectorAll('.lp-labels button')];
    const setScene = swarm(host.querySelector('canvas'), labels, host.querySelector('.lp-core'));
    const show = (i) => {
      setScene(SCENES[i]);
      host.querySelector('.lp-labels').classList.toggle('off', i !== 0);
      host.querySelector('.lp-core').classList.toggle('off', i !== 0);
      dots.forEach((d, k) => d.setAttribute('aria-current', k === i ? 'step' : 'false'));
    };
    // The chapter crossing the middle of the screen picks the shape.
    observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        e.target.classList.toggle('on', e.isIntersecting);
        if (e.isIntersecting) show(chapters.indexOf(e.target));
      });
    }, { rootMargin: '-50% 0px -50% 0px' });
    chapters.forEach((c) => observer.observe(c));
    host.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => chapters[+b.dataset.go].scrollIntoView({ behavior: still() ? 'auto' : 'smooth' });
    });
    show(0);
  }

  function wireGame({ input, E, short }) {
    const { plans, best } = gamePlans(input, E);
    const found = new Set();
    const winners = Object.values(plans).filter((p) => p.wins).length;
    const top = Math.max(1, input.global.odLimit * 1.15, ...Object.values(plans).map((p) => p.peak));
    const game = host.querySelector('.lp-game');
    const pick = (n) => game.querySelector(`[name="${n}"]:checked`).value;
    game.querySelector('.lp-limit').style.bottom = `calc(22px + ${input.global.odLimit / top} * (100% - 22px))`;
    let touched = false;
    const play = () => {
      const key = `${pick('buy')}-${pick('cover')}-${pick('terms')}`;
      const p = plans[key];
      const verdict = game.querySelector('.lp-verdict');
      if (!p) { verdict.textContent = 'These inputs cannot run this plan. Check the Inputs tab.'; return; }
      if (p.wins && touched) found.add(key);
      verdict.className = `lp-verdict ${p.wins ? 'win' : 'lose'}`;
      verdict.textContent = p.wins ? (key === best ? 'Best plan found. More profit, and the bank is happy.' : 'It works. Can you earn even more?')
        : p.peak > input.global.odLimit ? 'The bank says no. You run out of cash.' : 'Affordable, but it earns nothing extra.';
      game.querySelector('[data-extra]').textContent = short(p.extra);
      game.querySelector('[data-peak]').textContent = short(p.peak);
      game.querySelectorAll('.lp-od i').forEach((bar, i) => {
        bar.style.height = `${(p.od[i] / top) * 100}%`;
        bar.className = p.od[i] > input.global.odLimit + 0.5 ? 'over' : '';
      });
      game.querySelector('.lp-od').setAttribute('aria-label', `Most borrowed: ${short(p.peak)}. Bank limit: ${short(input.global.odLimit)}.`);
      game.querySelector('.lp-score').textContent = winners ? `Winning plans found: ${found.size} of ${winners}` : 'No plan stays within this bank limit.';
    };
    game.onchange = () => { touched = true; play(); };
    play();
  }

  function stop() {
    cancelAnimationFrame(raf);
    clearInterval(preview);
    if (observer) observer.disconnect();
    cleanup.forEach((f) => f());
    cleanup = [];
    observer = null;
    host = null;
  }

  // options: { input, res, E, short, esc }
  function render(el, options) {
    stop();
    host = el;
    build(options);
    wirePreview(options);
    wireStory();
    wireGame(options);
  }

  return { gamePlans, render, stop };
});
