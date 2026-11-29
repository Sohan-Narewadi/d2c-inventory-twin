/* =====================================================================
   D2C Inventory Twin — user interface
   Reads inputs, calls the pure Engine, and renders every working step.
   ===================================================================== */
(function () {
  'use strict';
  const E = window.Engine;
  const M = E.MONTHS;
  const STORE_KEY = 'd2c-inventory-twin:input:v1';

  /* ---------------- state ---------------- */
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let input = loadInput();
  let plan = 'base';
  let tab = 'home';
  let R = null;                 // { val, cmp, cs }
  let inputsRendered = false;
  let resetArmed = false;
  const ui = { flowSku: 0, costSku: 0, ledgerAcct: 'Bank', journalMonth: 'all', open: new Set(), sel: {} };

  function loadInput() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.skus && parsed.global && parsed.channels) return parsed;
      }
    } catch (e) { /* storage blocked: fall back to sample */ }
    return clone(window.SAMPLE_INPUT);
  }
  function saveInput() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(input)); } catch (e) { /* ignore */ }
  }

  /* ---------------- formatting ---------------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function inr(v, dp = 0) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    const tiny = 0.5 * Math.pow(10, -dp);
    const s = Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return v < -tiny ? `(${s})` : s;
  }
  const rs = (v, dp = 0) => (v === null || !isFinite(v) ? '—' : `₹${inr(v, dp)}`);
  function short(v) {
    if (v === null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    const sign = v < 0 ? '−' : '';
    if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`;
    if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} L`;
    return `${sign}₹${Math.round(a).toLocaleString('en-IN')}`;
  }
  const num = (v, dp = 2) => (v === null || v === undefined || !isFinite(v) ? '—' : v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
  const td = (v, dp = 0, cls = '') => `<td class="${v !== null && v < -0.5 * Math.pow(10, -dp) ? 'neg ' : ''}${cls}">${inr(v, dp)}</td>`;
  const sum = E.sum;

  /* ---------------- compute ---------------- */
  function recompute() {
    const val = E.validate(input);
    showBanners(val);
    if (!val.ok) { R = R ? { ...R, val } : { val }; return; }
    R = { val, cmp: E.compare(input), cs: E.costSheets(input) };
  }
  const cur = () => (plan === 'bulk' ? R.cmp.bulk : R.cmp.base);

  function showBanners(val) {
    const eb = document.getElementById('errorBanner');
    const wb = document.getElementById('warnBanner');
    if (val.errors.length) {
      eb.hidden = false;
      eb.innerHTML = `<b>Fix these inputs (results are paused until they are valid):</b><ul>${val.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`;
    } else eb.hidden = true;
    if (val.warnings.length) {
      wb.hidden = false;
      wb.innerHTML = `<b>Check:</b><ul>${val.warnings.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`;
    } else wb.hidden = true;
  }

  /* ---------------- tabs ---------------- */
  function showTab(name) {
    if (!document.getElementById(`tab-${name}`)) name = 'home';
    tab = name;
    document.body.classList.toggle('on-home', name === 'home');
    window.scrollTo(0, 0);
    document.querySelectorAll('.tab').forEach((s) => { s.hidden = s.id !== `tab-${name}`; });
    document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === name));
    renderCurrent();
  }
  function renderCurrent() {
    if (tab !== 'home') window.Landing.stop();
    if (tab !== 'room' || !R || !R.cmp || !R.val.ok) window.Room.stop();
    if (tab === 'home') { renderHome(); return; }
    if (tab === 'inputs') { if (!inputsRendered) renderInputs(); return; }
    const host = document.getElementById(`tab-${tab}`);
    if (!R || !R.cmp || (tab === 'room' && !R.val.ok)) {
      host.innerHTML = '<div class="card"><h3>Results paused</h3><p class="muted">Some inputs are invalid. Open the <a href="#inputs">Inputs</a> tab and fix the items listed in the red box above.</p></div>';
      return;
    }
    if (tab === 'room') renderRoom(); else window.Screens[tab](host);
  }

  function renderHome() {
    const ok = R && R.cmp && R.val.ok;
    const data = ok ? input : window.SAMPLE_INPUT;
    window.Landing.render(document.getElementById('tab-home'), { input: data, res: ok ? R.cmp.base : E.compare(data).base, E, short, esc });
  }

  function renderRoom() {
    window.Room.render(document.getElementById('tab-room'), {
      res: cur(), plan, odLimit: input.global.odLimit, baseCcc: R.cmp.base.ccc.textbook.ccc,
      company: input.company.name, sheets: R.cs.sheets, short, esc,
    });
  }

  /* =================================================================
     INPUTS
     ================================================================= */
  const nIn = (path, value, step = 'any') => `<input type="number" step="${step}" data-path="${path}" value="${value}">`;
  const tIn = (path, value) => `<input type="text" data-path="${path}" value="${esc(value)}">`;
  const sIn = (path, value, options) => `<select data-path="${path}">${options.map((o) => `<option value="${o[0]}" ${o[0] === value ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
  const monthOpts = M.map((m, i) => [String(i), m]);

  let refreshPlayground = () => {};

  function renderInputs() {
    inputsRendered = true;
    const g = input.global;
    const op = input.opening;
    const page = document.getElementById('tab-inputs');
    page.innerHTML = `<div data-playground></div><details class="nums" data-fold="advanced" ${ui.open.has('advanced') ? 'open' : ''}><summary>Edit every number</summary><div data-advanced></div></details>`;
    // rebuilt after an edit below, so the sliders start from the new numbers
    refreshPlayground = () => window.Screens.playground(page.querySelector('[data-playground]'));
    refreshPlayground();
    const host = page.querySelector('[data-advanced]');
    host.innerHTML = `
      <div class="section-head">
        <div><p class="muted">Changes here apply at once and are saved in this browser.</p></div>
        <div class="toolbar">
          <button class="btn" id="btnAddSku" type="button">+ Add SKU</button>
          <button class="btn" id="btnExport" type="button">Export inputs (JSON)</button>
          <label class="btn" for="fileImport">Import inputs (JSON)</label>
          <input type="file" id="fileImport" accept="application/json,.json" hidden>
          <button class="btn" id="btnReset" type="button">Reset to sample data</button>
        </div>
      </div>

      <div class="card">
        <h3>Company and policies</h3>
        <div class="fields">
          <div class="field"><label>Company</label><input type="text" data-path="company.name" value="${esc(input.company.name)}"></div>
          <div class="field"><label>Period</label><input type="text" data-path="company.period" value="${esc(input.company.period)}"></div>
          <div class="field"><label>Exchange rate (₹ per US$)</label>${nIn('global.fxRate', g.fxRate)}</div>
          <div class="field"><label>Stock cover policy (months of next month's demand)</label>${nIn('global.coverMonths', g.coverMonths, '0.25')}</div>
          <div class="field"><label>Minimum cash balance (₹)</label>${nIn('global.minCash', g.minCash, '10000')}</div>
          <div class="field"><label>Overdraft interest (% p.a.)</label>${nIn('global.odRatePct', g.odRatePct, '0.25')}</div>
          <div class="field"><label>Sanctioned overdraft limit (₹)</label>${nIn('global.odLimit', g.odLimit, '100000')}</div>
          <div class="field"><label>Warehouse overhead apportionment basis</label>${sIn('global.warehouseBasis', g.warehouseBasis, [['volume', 'Storage volume (m³)'], ['units', 'Units handled']])}</div>
        </div>
      </div>

      <div class="card">
        <h3>SKUs: purchase terms, landed cost elements and selling price</h3>
        <div class="table-wrap"><table class="inp-table">
          <thead><tr><th>Code</th><th class="l">Name</th><th class="l">Source</th><th class="l">Currency</th><th>Purchase price</th><th>Freight / unit ₹</th><th>Insurance %</th><th>BCD %</th><th>SWS % of BCD</th><th>Clearing / unit ₹</th><th>Inland freight ₹</th><th>Selling price ₹</th><th>Packaging ₹</th><th>Delivery ₹</th><th>m³ / unit</th><th>Opening units</th><th></th></tr></thead>
          <tbody>${input.skus.map((s, i) => `<tr>
            <td>${tIn(`skus.${i}.code`, s.code)}</td><td>${tIn(`skus.${i}.name`, s.name)}</td>
            <td>${sIn(`skus.${i}.source`, s.source, [['Import', 'Import'], ['Domestic', 'Domestic']])}</td>
            <td>${sIn(`skus.${i}.currency`, s.currency, [['USD', 'US$'], ['INR', '₹']])}</td>
            <td>${nIn(`skus.${i}.purchasePrice`, s.purchasePrice)}</td><td>${nIn(`skus.${i}.freightPerUnit`, s.freightPerUnit)}</td>
            <td>${nIn(`skus.${i}.insurancePct`, s.insurancePct)}</td><td>${nIn(`skus.${i}.bcdPct`, s.bcdPct)}</td><td>${nIn(`skus.${i}.swsPct`, s.swsPct)}</td>
            <td>${nIn(`skus.${i}.clearingPerUnit`, s.clearingPerUnit)}</td><td>${nIn(`skus.${i}.inlandFreightPerUnit`, s.inlandFreightPerUnit)}</td>
            <td>${nIn(`skus.${i}.sellPrice`, s.sellPrice)}</td><td>${nIn(`skus.${i}.packagingPerUnit`, s.packagingPerUnit)}</td><td>${nIn(`skus.${i}.deliveryPerUnit`, s.deliveryPerUnit)}</td>
            <td>${nIn(`skus.${i}.cbmPerUnit`, s.cbmPerUnit, '0.0005')}</td><td>${nIn(`skus.${i}.openingUnits`, s.openingUnits, '1')}</td>
            <td><button class="btn small" type="button" data-remove-sku="${i}" title="Remove SKU" ${input.skus.length < 2 ? 'disabled' : ''}>✕</button></td>
          </tr>`).join('')}</tbody>
        </table></div>
        <p class="small muted">Insurance is on (price + freight). Assessable value for customs = CIF. BCD = Basic Customs Duty; SWS = Social Welfare Surcharge (charged on BCD). Set duty fields to 0 for domestic goods.</p>
      </div>

      <div class="card">
        <h3>Monthly demand forecast (units) = sales budget</h3>
        <div class="table-wrap"><table class="inp-table">
          <thead><tr><th>SKU</th>${M.map((m) => `<th>${m}</th>`).join('')}<th>Total</th></tr></thead>
          <tbody>${input.skus.map((s, i) => `<tr><td>${esc(s.code)}</td>${s.demand.map((d, m) => `<td>${nIn(`skus.${i}.demand.${m}`, d, '1')}</td>`).join('')}<td>${inr(sum(s.demand))}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>

      <div class="grid two">
        <div class="card">
          <h3>Sales channels and collection pattern</h3>
          <div class="table-wrap"><table class="inp-table">
            <thead><tr><th>Channel</th><th>Share %</th><th>% in month</th><th>% after 1 m</th><th>% after 2 m</th><th>Fee % of price</th></tr></thead>
            <tbody>${input.channels.map((c, i) => `<tr><td>${tIn(`channels.${i}.name`, c.name)}</td><td>${nIn(`channels.${i}.sharePct`, c.sharePct)}</td>
              ${c.profilePct.map((p, k) => `<td>${nIn(`channels.${i}.profilePct.${k}`, p)}</td>`).join('')}<td>${nIn(`channels.${i}.feePct`, c.feePct)}</td></tr>`).join('')}</tbody>
          </table></div>
          <p class="small muted">The share-weighted pattern decides cash sales (collected in the month) and credit sales (go to debtors).</p>
        </div>
        <div class="card">
          <h3>Supplier payment pattern (goods value)</h3>
          <div class="table-wrap"><table class="inp-table">
            <thead><tr><th>Supplier type</th><th>% in month of receipt</th><th>% after 1 m</th><th>% after 2 m</th></tr></thead>
            <tbody>${Object.keys(input.supplierTerms).map((k) => `<tr><td>${esc(k)}</td>${input.supplierTerms[k].map((p, j) => `<td>${nIn(`supplierTerms.${k}.${j}`, p)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table></div>
          <p class="small muted">Freight, insurance, customs duty and clearing are paid in cash in the month the goods arrive.</p>
          <h4>Opening position (1 April)</h4>
          <div class="fields">
            <div class="field"><label>Cash at bank (₹)</label>${nIn('opening.cash', op.cash)}</div>
            <div class="field"><label>Debtors collected in Apr (₹)</label>${nIn('opening.debtorsDue.0', op.debtorsDue[0])}</div>
            <div class="field"><label>Debtors collected in May (₹)</label>${nIn('opening.debtorsDue.1', op.debtorsDue[1])}</div>
            <div class="field"><label>Creditors paid in Apr (₹)</label>${nIn('opening.creditorsDue.0', op.creditorsDue[0])}</div>
            <div class="field"><label>Creditors paid in May (₹)</label>${nIn('opening.creditorsDue.1', op.creditorsDue[1])}</div>
            <div class="field"><label>Fixed assets: gross block (₹)</label>${nIn('opening.fixedAssets.gross', op.fixedAssets.gross)}</div>
            <div class="field"><label>Accumulated depreciation (₹)</label>${nIn('opening.fixedAssets.accDep', op.fixedAssets.accDep)}</div>
            <div class="field"><label>Depreciation (SLM % p.a. on gross)</label>${nIn('opening.fixedAssets.depRatePct', op.fixedAssets.depRatePct)}</div>
          </div>
          <p class="small muted">Opening stock = opening units × landed cost. Capital is the balancing figure of the opening Balance Sheet.</p>
        </div>
      </div>

      <div class="card">
        <h3>Fixed operating expenses (₹ per month, paid in the same month)</h3>
        <div class="table-wrap"><table class="inp-table">
          <thead><tr><th>Expense</th><th class="l">Cost-sheet group</th>${M.map((m) => `<th>${m}</th>`).join('')}<th>Total</th></tr></thead>
          <tbody>${input.expenses.map((e, i) => `<tr><td>${tIn(`expenses.${i}.label`, e.label)}</td>
            <td>${sIn(`expenses.${i}.group`, e.group, [['warehouse', 'Warehouse'], ['admin', 'Administration'], ['selling', 'Selling (fixed)']])}</td>
            ${e.monthly.map((v, m) => `<td>${nIn(`expenses.${i}.monthly.${m}`, v, '1000')}</td>`).join('')}<td>${inr(sum(e.monthly))}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>

      <div class="card">
        <h3>Festive bulk-buy scenario</h3>
        <div class="fields">
          <div class="field"><label>Bulk order placed and received in</label>${sIn('festive.buyMonth', String(input.festive.buyMonth), monthOpts)}</div>
          <div class="field"><label>Stock covers sales up to</label>${sIn('festive.coverToMonth', String(input.festive.coverToMonth), monthOpts)}</div>
          <div class="field"><label>Volume discount on supplier price (%)</label>${nIn('festive.discountPct', input.festive.discountPct, '0.5')}</div>
        </div>
      </div>`;
  }

  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
  }
  const INT_PATHS = /^(festive\.(buyMonth|coverToMonth))$/;

  function onFieldChange(el) {
    const path = el.dataset.path;
    if (!path) return;
    let val;
    if (el.type === 'number' || el.type === 'range') {
      val = el.value.trim() === '' ? NaN : Number(el.value);
      el.classList.toggle('invalid', !isFinite(val));
    } else if (INT_PATHS.test(path)) {
      val = parseInt(el.value, 10);
    } else val = el.value;
    setPath(input, path, val);
    saveInput();
    recompute();
    if (tab !== 'inputs') inputsRendered = false;
    else { refreshInputTotals(); if (R && R.cmp) refreshPlayground(); }
    if (tab !== 'inputs') renderCurrent();
    updateHeader();
  }
  function refreshInputTotals() {
    // light refresh of row totals on the inputs page without stealing focus
    const host = document.getElementById('tab-inputs');
    host.querySelectorAll('table').forEach((tbl) => {
      tbl.querySelectorAll('tbody tr').forEach((tr) => {
        const inputs = [...tr.querySelectorAll('input[type=number]')];
        const last = tr.lastElementChild;
        if (!last || last.querySelector('input,button')) return;
        const vals = inputs.filter((i) => /\.(demand|monthly)\.\d+$/.test(i.dataset.path)).map((i) => Number(i.value) || 0);
        if (vals.length === 12) last.textContent = inr(sum(vals));
      });
    });
  }

  /* ---------------- what the screens may use ---------------- */
  window.Screens.init({
    E, M, ui, short, rs, num, inr, td, esc, sum,
    input: () => input,
    R: () => R,
    result: () => cur(),
    rerender: () => renderCurrent(),
    // Slider choices become the site's inputs only when the reader says so.
    commit(next) {
      const val = E.validate(next);
      if (!val.ok) { showBanners(val); return; }
      input = next;
      saveInput(); recompute(); inputsRendered = false; updateHeader(); renderCurrent();
    },
  });

  /* ---------------- header & events ---------------- */
  function updateHeader() {
    document.getElementById('companyLine').textContent = `${input.company.name} · ${input.company.period}`;
    document.querySelectorAll('.plan-toggle button').forEach((b) => b.classList.toggle('active', b.dataset.plan === plan));
  }

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('[data-path]')) onFieldChange(el);
    if (el.id === 'fileImport' && el.files && el.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data.skus || !data.global || !data.channels || !data.expenses || !data.opening || !data.festive || !data.supplierTerms) throw new Error('missing sections');
          input = data;
          saveInput(); recompute(); renderInputs(); updateHeader();
        } catch (err) {
          const eb = document.getElementById('errorBanner');
          eb.hidden = false;
          eb.textContent = `Could not import that file: ${err.message}. Export a file from this tool to see the expected format.`;
        }
      };
      reader.readAsText(el.files[0]);
      el.value = '';
    }
  });

  document.addEventListener('click', (e) => {
    const t = e.target;
    const card = t.closest('[data-card]');
    if (card) { const [screen, key] = card.dataset.card.split(':'); ui.sel[screen] = key; renderCurrent(); }
    if (t.matches('.plan-toggle button')) { plan = t.dataset.plan; updateHeader(); renderCurrent(); }
    if (t.id === 'btnReset') {
      if (!resetArmed) { resetArmed = true; t.textContent = 'Click again to confirm reset'; t.classList.add('primary'); setTimeout(() => { resetArmed = false; if (document.body.contains(t)) { t.textContent = 'Reset to sample data'; t.classList.remove('primary'); } }, 4000); return; }
      resetArmed = false;
      input = clone(window.SAMPLE_INPUT);
      saveInput(); recompute(); renderInputs(); updateHeader();
    }
    if (t.id === 'btnExport') {
      const blob = new Blob([JSON.stringify(input, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'd2c-inventory-twin-inputs.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (t.id === 'btnAddSku') {
      const last = input.skus[input.skus.length - 1];
      const copy = clone(last);
      copy.code = `NEW-${input.skus.length + 1}`;
      copy.name = 'New SKU';
      input.skus.push(copy);
      saveInput(); recompute(); renderInputs();
    }
    if (t.dataset && t.dataset.removeSku !== undefined && input.skus.length > 1) {
      input.skus.splice(+t.dataset.removeSku, 1);
      ui.flowSku = 0; ui.costSku = 0;
      saveInput(); recompute(); renderInputs();
    }
  });

  document.addEventListener('toggle', (e) => {
    const key = e.target.dataset && e.target.dataset.fold;
    if (key) ui.open[e.target.open ? 'add' : 'delete'](key);
  }, true);

  window.addEventListener('beforeprint', () => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));

  /* ---------------- boot ---------------- */
  recompute();
  updateHeader();
  showTab(location.hash.slice(1) || 'home');
})();
