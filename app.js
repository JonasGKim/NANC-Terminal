// ════════════════════════════════════════════════════════════════════
//  INSIDER ALPHA  ·  vanilla JS  ·  no build step
// ════════════════════════════════════════════════════════════════════

// ─── Supabase Config ───────────────────────────────────────────────
// Paste your project URL and anon key below. While these are
// placeholders the app runs on mock data with zero errors.
const SUPABASE_URL  = 'YOUR_SUPABASE_URL';
const SUPABASE_KEY  = 'YOUR_SUPABASE_ANON_KEY';

const MOCK_TRADES = [
  { ticker: 'NVDA',  company_name: 'NVIDIA Corporation',     insider_name: 'Huang, Jensen',    title: 'CEO & Founder',   transaction_type: 'Buy',  value_usd: 12_400_000, price: 410.22, shares:  30_232, trade_date: '2026-05-08', is_cluster: true  },
  { ticker: 'TSLA',  company_name: 'Tesla, Inc.',            insider_name: 'Musk, Elon',       title: 'CEO',             transaction_type: 'Buy',  value_usd:  8_750_000, price: 245.10, shares:  35_700, trade_date: '2026-05-08', is_cluster: false },
  { ticker: 'META',  company_name: 'Meta Platforms, Inc.',   insider_name: 'Zuckerberg, Mark', title: 'CEO & Chairman',  transaction_type: 'Sell', value_usd: 22_100_000, price: 502.55, shares:  43_975, trade_date: '2026-05-08', is_cluster: false },
  { ticker: 'JPM',   company_name: 'JPMorgan Chase & Co.',   insider_name: 'Dimon, James',     title: 'Chairman & CEO',  transaction_type: 'Buy',  value_usd:  5_200_000, price: 195.40, shares:  26_611, trade_date: '2026-05-07', is_cluster: true  },
  { ticker: 'AMD',   company_name: 'Advanced Micro Devices', insider_name: 'Su, Lisa',         title: 'President & CEO', transaction_type: 'Buy',  value_usd:  3_900_000, price: 162.83, shares:  23_952, trade_date: '2026-05-07', is_cluster: false },
  { ticker: 'PLTR',  company_name: 'Palantir Technologies',  insider_name: 'Karp, Alexander',  title: 'CEO',             transaction_type: 'Sell', value_usd:  6_300_000, price:  28.41, shares: 221_752, trade_date: '2026-05-07', is_cluster: false },
  { ticker: 'COST',  company_name: 'Costco Wholesale',       insider_name: 'Vachris, Ron',     title: 'CEO',             transaction_type: 'Buy',  value_usd:  1_850_000, price: 815.20, shares:   2_270, trade_date: '2026-05-06', is_cluster: false },
  { ticker: 'GOOGL', company_name: 'Alphabet Inc.',          insider_name: 'Pichai, Sundar',   title: 'CEO',             transaction_type: 'Sell', value_usd:  9_400_000, price: 178.66, shares:  52_617, trade_date: '2026-05-06', is_cluster: true  },
  { ticker: 'BRK.B', company_name: 'Berkshire Hathaway',     insider_name: 'Buffett, Warren',  title: 'Chairman & CEO',  transaction_type: 'Buy',  value_usd:  4_700_000, price: 442.10, shares:  10_631, trade_date: '2026-05-06', is_cluster: false },
  { ticker: 'AAPL',  company_name: 'Apple Inc.',             insider_name: 'Cook, Tim',        title: 'CEO',             transaction_type: 'Sell', value_usd:  7_200_000, price: 218.32, shares:  32_978, trade_date: '2026-05-05', is_cluster: false },
];

// ─── Supabase Client ───────────────────────────────────────────────
let sb = null;

function initSupabase() {
  if (!SUPABASE_URL || SUPABASE_URL === 'YOUR_SUPABASE_URL') {
    console.log(
      '%c[Insider Alpha]%c Mock mode — paste your Supabase URL + anon key in app.js to go live',
      'color: #00ff88; font-weight: bold', 'color: #71717a'
    );
    return;
  }
  try {
    sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  } catch (e) {
    console.warn('[Insider Alpha] Supabase init failed:', e.message);
  }
}

async function loadTrades() {
  if (!sb) return MOCK_TRADES;

  const { data, error } = await sb
    .from('insider_trades')
    .select('*')
    .order('trade_date', { ascending: false })
    .limit(200);

  if (error) {
    console.error('[Insider Alpha] Query failed:', error.message);
    return MOCK_TRADES;
  }

  return data?.length ? data : MOCK_TRADES;
}

// ─── Formatters ─────────────────────────────────────────────────────
const fmtUSD     = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const fmtUSDc    = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const fmtPrice   = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtShares  = new Intl.NumberFormat('en-US');
const fmtCompact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const fmtDate    = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// ─── DOM helpers ────────────────────────────────────────────────────
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const setField = (root, name, value) => {
  const el = root.querySelector(`[data-field="${name}"]`);
  if (el) el.textContent = value;
};
const setThLabel = (id, text) => {
  const label = $(`#${id} .th-label`);
  if (label) label.textContent = text;
};
const setStatColor = (sel, color) => {
  const el = $(sel);
  el.classList.remove('text-sig-green', 'text-sig-red', 'text-cluster', 'text-white');
  el.classList.add(color);
};

// ─── State ──────────────────────────────────────────────────────────
let HIRE_MODE        = false;
let LAST_TRADES      = [];
let CURRENT_TRADES   = [];
let currentSort      = { field: 'value_usd', dir: 'desc' };
let activeFilterType = 'all';

// ════════════════════════════════════════════════════════════════════
//  FILTERS  ·  sidebar controls → applyFilters → re-render
// ════════════════════════════════════════════════════════════════════
function applyFilters() {
  if (HIRE_MODE) return;

  const ticker = ($('#filter-ticker').value || '').trim().toUpperCase();
  const title  = $('#filter-title').value;
  const minVal = parseInt($('#filter-min-value').value) || 0;

  CURRENT_TRADES = LAST_TRADES.filter(t => {
    if (ticker && !t.ticker.toUpperCase().includes(ticker)) return false;

    if (title !== 'all') {
      const tt = (t.title || '').toUpperCase();
      if (title === 'ceo'      && !tt.includes('CEO'))      return false;
      if (title === 'cfo'      && !tt.includes('CFO'))      return false;
      if (title === 'director' && !tt.includes('DIRECTOR')) return false;
      if (title === 'officer'  && !tt.includes('OFFICER'))  return false;
    }

    if (activeFilterType === 'buy'     && t.transaction_type !== 'Buy')  return false;
    if (activeFilterType === 'sell'    && t.transaction_type !== 'Sell') return false;
    if (activeFilterType === 'cluster' && !t.is_cluster)                return false;

    if (t.value_usd < minVal) return false;

    return true;
  });

  updateSubtitle();
  renderStats(CURRENT_TRADES);
  renderScreener(CURRENT_TRADES);
  renderFeed(CURRENT_TRADES);
}

function updateSubtitle() {
  const labels = {
    all:     'All transactions · ranked by value',
    buy:     'Open-market purchases · ranked by value',
    sell:    'Open-market sales · ranked by value',
    cluster: 'Cluster signals · ranked by value',
  };
  $('#screener-subtitle').textContent = labels[activeFilterType] || labels.all;
}

function setupFilters() {
  $('#filter-ticker').addEventListener('input', applyFilters);
  $('#filter-title').addEventListener('change', applyFilters);

  $$('#filter-type-group .filter-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilterType = btn.dataset.filterType;
      updateFilterTypeButtons();
      applyFilters();
    });
  });

  $('#filter-min-value').addEventListener('input', () => {
    const val = parseInt($('#filter-min-value').value) || 0;
    $('#filter-min-display').textContent = val > 0
      ? `${fmtUSDc.format(val)} minimum`
      : 'All trades';
    applyFilters();
  });

  $('#filter-reset').addEventListener('click', () => {
    resetFilters();
    applyFilters();
  });

  updateFilterTypeButtons();
}

function updateFilterTypeButtons() {
  $$('#filter-type-group .filter-type-btn').forEach(btn => {
    const active = btn.dataset.filterType === activeFilterType;
    btn.classList.toggle('border-sig-green/40', active);
    btn.classList.toggle('text-sig-green',      active);
    btn.classList.toggle('border-zinc-800',    !active);
    btn.classList.toggle('text-zinc-600',       !active);
  });
}

function resetFilters() {
  $('#filter-ticker').value    = '';
  $('#filter-title').value     = 'all';
  $('#filter-min-value').value = '0';
  $('#filter-min-display').textContent = 'All trades';
  activeFilterType = 'all';
  updateFilterTypeButtons();
}

// ════════════════════════════════════════════════════════════════════
//  RENDER  ·  Stat strip
// ════════════════════════════════════════════════════════════════════
function renderStats(trades) {
  const buys     = trades.filter(t => t.transaction_type === 'Buy');
  const sells    = trades.filter(t => t.transaction_type === 'Sell');
  const buyVol   = buys.reduce((s, t) => s + t.value_usd, 0);
  const sellVol  = sells.reduce((s, t) => s + t.value_usd, 0);
  const clusters = trades.filter(t => t.is_cluster).length;

  $('#stat-1-label').textContent = 'Buying';
  $('#stat-1-value').textContent = fmtUSDc.format(buyVol);
  setStatColor('#stat-1-value', 'text-sig-green');

  $('#stat-2-label').textContent = 'Selling';
  $('#stat-2-value').textContent = fmtUSDc.format(sellVol);
  setStatColor('#stat-2-value', 'text-sig-red');

  $('#stat-3-label').textContent = 'Clusters';
  $('#stat-3-value').textContent = String(clusters);
  setStatColor('#stat-3-value', 'text-cluster');
}

// ════════════════════════════════════════════════════════════════════
//  RENDER  ·  Conviction Screener (filter-aware, no hardcoded Buy)
// ════════════════════════════════════════════════════════════════════
function renderScreener(trades) {
  const tbody = $('#screener-body');
  const tpl   = $('#screener-row-tpl');
  const empty = $('#screener-empty');
  tbody.replaceChildren();

  let ranked = [...trades];

  ranked.sort((a, b) => {
    let va = a[currentSort.field], vb = b[currentSort.field];
    if (typeof va === 'string') { va = va.toLowerCase(); vb = vb.toLowerCase(); }
    const cmp = va > vb ? 1 : va < vb ? -1 : 0;
    return currentSort.dir === 'desc' ? -cmp : cmp;
  });

  $('#screener-count').textContent = `${ranked.length} ${ranked.length === 1 ? 'filing' : 'filings'}`;

  if (!ranked.length) {
    empty.classList.remove('hidden');
    updateSortIndicators();
    return;
  }
  empty.classList.add('hidden');

  for (const t of ranked) {
    const row = tpl.content.firstElementChild.cloneNode(true);
    const isBuy = t.transaction_type === 'Buy';

    setField(row, 'ticker', t.ticker);

    const clusterEl = row.querySelector('[data-field="cluster"]');
    clusterEl.textContent = t.is_cluster ? 'Cluster' : '';
    clusterEl.classList.toggle('hidden', !t.is_cluster);

    setField(row, 'insider', t.insider_name);
    setField(row, 'title',   t.title || '—');
    setField(row, 'price',   '$' + fmtPrice.format(t.price));
    setField(row, 'shares',  fmtShares.format(t.shares));
    setField(row, 'value',   fmtUSD.format(t.value_usd));
    setField(row, 'date',    fmtDate(t.trade_date));

    row.querySelector('[data-field="value"]').classList.add(isBuy ? 'text-sig-green' : 'text-sig-red');

    tbody.appendChild(row);
  }

  updateSortIndicators();
}

// ════════════════════════════════════════════════════════════════════
//  RENDER  ·  Live Feed
// ════════════════════════════════════════════════════════════════════
function renderFeed(trades) {
  const ul  = $('#feed');
  const tpl = $('#feed-item-tpl');
  ul.replaceChildren();

  const sorted = [...trades].sort((a, b) => b.trade_date.localeCompare(a.trade_date));

  for (const t of sorted) {
    const li    = tpl.content.firstElementChild.cloneNode(true);
    const isBuy = t.transaction_type === 'Buy';

    const tickerEl = li.querySelector('[data-field="ticker"]');
    tickerEl.textContent = t.ticker;
    tickerEl.classList.add(isBuy ? 'text-sig-green' : 'text-sig-red');

    const typeEl = li.querySelector('[data-field="type"]');
    typeEl.textContent = isBuy ? 'BUY' : 'SELL';
    typeEl.classList.add(
      ...(isBuy
        ? ['border', 'border-sig-green/40', 'text-sig-green']
        : ['border', 'border-sig-red/40',   'text-sig-red']),
    );

    setField(li, 'insider', `${t.insider_name} · ${t.title || '—'}`);
    setField(li, 'value',   `${fmtUSD.format(t.value_usd)} · ${fmtCompact.format(t.shares)} sh`);
    setField(li, 'time',    fmtDate(t.trade_date));

    ul.appendChild(li);
  }
}

// ════════════════════════════════════════════════════════════════════
//  SORT
// ════════════════════════════════════════════════════════════════════
function setupSort() {
  $$('th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      if (HIRE_MODE) return;
      const field = th.dataset.sort;
      if (currentSort.field === field) {
        currentSort.dir = currentSort.dir === 'desc' ? 'asc' : 'desc';
      } else {
        currentSort.field = field;
        currentSort.dir = 'desc';
      }
      renderScreener(CURRENT_TRADES);
    });
  });
}

function updateSortIndicators() {
  $$('th[data-sort]').forEach(th => {
    const arrow = th.querySelector('.th-arrow');
    if (!arrow) return;
    const active = th.dataset.sort === currentSort.field;
    arrow.textContent = active && currentSort.dir === 'asc' ? '▴' : '▾';
    arrow.classList.toggle('text-zinc-400', active);
    arrow.classList.toggle('text-zinc-700', !active);
  });
}

// ════════════════════════════════════════════════════════════════════
//  CLOCK
// ════════════════════════════════════════════════════════════════════
function tickClock() {
  const d  = new Date();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  $('#clock').textContent = `${hh}:${mm}:${ss} UTC`;
}

// ════════════════════════════════════════════════════════════════════
//  EASTER EGG  ·  $HIRE
// ════════════════════════════════════════════════════════════════════

const RESUME = {
  meta: {
    name:     'Jonas Kim',
    headline: 'Quant / Full-Stack Engineer · Open to Offers',
    contact:  'jonas@example.com',
  },
  languages: [
    { name: 'Python',     domain: 'Quant Research / ML',   level: 'Expert',     years: 8, projects: 42, conviction: 98, since: '2018', flagship: true  },
    { name: 'TypeScript', domain: 'Full-Stack Web',        level: 'Expert',     years: 6, projects: 31, conviction: 95, since: '2020', flagship: true  },
    { name: 'SQL',        domain: 'Postgres / BigQuery',   level: 'Expert',     years: 7, projects: 55, conviction: 94, since: '2019', flagship: false },
    { name: 'Rust',       domain: 'Low-latency Services',  level: 'Advanced',   years: 3, projects:  9, conviction: 82, since: '2023', flagship: false },
    { name: 'C++',        domain: 'HFT / Order Books',     level: 'Advanced',   years: 4, projects: 12, conviction: 78, since: '2021', flagship: true  },
    { name: 'Go',         domain: 'Backend Microservices', level: 'Proficient', years: 3, projects: 14, conviction: 75, since: '2022', flagship: false },
    { name: 'Solidity',   domain: 'On-chain Finance',      level: 'Proficient', years: 2, projects:  6, conviction: 68, since: '2024', flagship: false },
  ],
  experience: [
    { ticker: 'PROJ', company: 'Insider Alpha (this app)', role: 'Architect & Builder',      impact: 'Bloomberg-grade Form 4 tracker · zero deps',  date: '2026-Q2' },
    { ticker: 'EXP',  company: 'Stealth Quant Fund',       role: 'Senior Engineer',          impact: 'Order-router latency 4.2ms → 380μs',          date: '2025-Q4' },
    { ticker: 'OSS',  company: 'Open Source',              role: 'Maintainer',               impact: '1.2k★ pandas-style Form 4 parser library',    date: '2025-Q1' },
    { ticker: 'EDU',  company: 'MIT — 6.S081 / 6.824',     role: 'Distributed Systems',      impact: 'Built Raft KV store, MapReduce, FUSE FS',     date: '2024-Q3' },
    { ticker: 'SHIP', company: 'Prior Fintech',            role: 'Founding Engineer',        impact: 'Took ledger from 0 → $40M TPV in 14 months',  date: '2023-Q2' },
  ],
};

function activateHireMode() {
  HIRE_MODE = true;
  document.title = `$HIRE · ${RESUME.meta.name}`;

  $('#filter-panel').classList.add('opacity-30', 'pointer-events-none');

  $('#stat-1-label').textContent = 'Years';
  $('#stat-1-value').textContent = `${Math.max(...RESUME.languages.map(l => l.years))}`;
  setStatColor('#stat-1-value', 'text-white');

  $('#stat-2-label').textContent = 'Languages';
  $('#stat-2-value').textContent = String(RESUME.languages.length);
  setStatColor('#stat-2-value', 'text-white');

  $('#stat-3-label').textContent = 'Projects';
  $('#stat-3-value').textContent = String(RESUME.languages.reduce((s, l) => s + l.projects, 0));
  setStatColor('#stat-3-value', 'text-white');

  $('#screener-title').textContent    = 'Languages Mastered';
  $('#screener-subtitle').textContent = `${RESUME.meta.name} · ${RESUME.meta.headline}`;

  setThLabel('th-ticker',  'Lang');
  setThLabel('th-insider', 'Domain');
  setThLabel('th-title',   'Level');
  setThLabel('th-price',   'Since');
  setThLabel('th-shares',  'Projects');
  setThLabel('th-value',   'Conviction');
  setThLabel('th-date',    'Years');

  $$('.th-arrow').forEach(a => a.classList.add('hidden'));

  $('#feed-title').textContent  = 'Experience Tape';
  $('#feed-status').textContent = RESUME.meta.contact;

  const tbody = $('#screener-body');
  const tpl   = $('#screener-row-tpl');
  tbody.replaceChildren();
  $('#screener-empty').classList.add('hidden');

  const ranked = [...RESUME.languages].sort((a, b) => b.conviction - a.conviction);
  $('#screener-count').textContent = `${ranked.length} languages`;

  for (const l of ranked) {
    const row = tpl.content.firstElementChild.cloneNode(true);

    setField(row, 'ticker', l.name);

    const clusterEl = row.querySelector('[data-field="cluster"]');
    clusterEl.textContent = l.flagship ? 'Flagship' : '';
    clusterEl.classList.toggle('hidden', !l.flagship);

    setField(row, 'insider', l.domain);
    setField(row, 'title',   l.level);
    setField(row, 'price',   l.since);
    setField(row, 'shares',  fmtShares.format(l.projects));
    setField(row, 'value',   `${l.conviction}/100`);
    setField(row, 'date',    `${l.years}y`);

    row.querySelector('[data-field="value"]').classList.add('text-sig-green');

    tbody.appendChild(row);
  }

  const ul      = $('#feed');
  const feedTpl = $('#feed-item-tpl');
  ul.replaceChildren();

  for (const e of RESUME.experience) {
    const li = feedTpl.content.firstElementChild.cloneNode(true);

    const tickerEl = li.querySelector('[data-field="ticker"]');
    tickerEl.textContent = e.ticker;
    tickerEl.classList.add('text-sig-green');

    const typeEl = li.querySelector('[data-field="type"]');
    typeEl.textContent = e.role.toUpperCase();
    typeEl.classList.add('border', 'border-sig-green/40', 'text-sig-green');

    setField(li, 'insider', e.company);
    setField(li, 'value',   e.impact);
    setField(li, 'time',    e.date);

    ul.appendChild(li);
  }
}

function deactivateHireMode() {
  HIRE_MODE = false;
  document.title = 'Insider Alpha · Form 4 Conviction Tracker';

  $('#filter-panel').classList.remove('opacity-30', 'pointer-events-none');

  $('#screener-title').textContent = 'Conviction Screener';

  setThLabel('th-ticker',  'Ticker');
  setThLabel('th-insider', 'Insider');
  setThLabel('th-title',   'Title');
  setThLabel('th-price',   'Price');
  setThLabel('th-shares',  'Shares');
  setThLabel('th-value',   'Value');
  setThLabel('th-date',    'Date');

  $$('.th-arrow').forEach(a => a.classList.remove('hidden'));

  $('#feed-title').textContent  = 'Recent Filings';
  $('#feed-status').textContent = 'Live';

  resetFilters();
  CURRENT_TRADES = LAST_TRADES;
  updateSubtitle();
  renderStats(CURRENT_TRADES);
  renderScreener(CURRENT_TRADES);
  renderFeed(CURRENT_TRADES);
}

// ════════════════════════════════════════════════════════════════════
//  SEARCH  ·  $HIRE / RESET + sync to sidebar ticker
// ════════════════════════════════════════════════════════════════════
function setupSearch() {
  const input = $('#search');
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;

    const q = input.value.trim().toUpperCase().replace(/^\$/, '');

    if (q === 'HIRE') {
      activateHireMode();
      input.value = '';
      input.placeholder = 'TYPE RESET TO RETURN';
      return;
    }

    if (q === '' || q === 'RESET') {
      input.value = '';
      input.placeholder = 'Search ticker — try $HIRE';
      deactivateHireMode();
      return;
    }

    if (HIRE_MODE) return;

    $('#filter-ticker').value = q;
    input.value = '';
    applyFilters();
  });
}

// ════════════════════════════════════════════════════════════════════
//  REALTIME  ·  Supabase postgres_changes subscription
//  Requires: enable Realtime on insider_trades table in Supabase
//  Dashboard → Database → Replication → add insider_trades
// ════════════════════════════════════════════════════════════════════
function setupRealtime() {
  if (!sb) return;

  sb.channel('insider-trades-live')
    .on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'insider_trades' },
      (payload) => {
        const trade = payload.new;
        LAST_TRADES.unshift(trade);
        if (!HIRE_MODE) applyFilters();
      }
    )
    .subscribe((status) => {
      const el = $('#feed-status');
      if (!el || HIRE_MODE) return;
      if (status === 'SUBSCRIBED') {
        el.textContent = 'Live';
      } else if (status === 'CHANNEL_ERROR') {
        el.textContent = 'Offline';
      } else {
        el.textContent = 'Connecting…';
      }
    });
}

// ════════════════════════════════════════════════════════════════════
//  BOOTSTRAP
// ════════════════════════════════════════════════════════════════════
window.addEventListener('DOMContentLoaded', async () => {
  initSupabase();
  LAST_TRADES    = await loadTrades();
  CURRENT_TRADES = LAST_TRADES;
  renderStats(CURRENT_TRADES);
  renderScreener(CURRENT_TRADES);
  renderFeed(CURRENT_TRADES);
  setupSearch();
  setupSort();
  setupFilters();
  setupRealtime();
  tickClock();
  setInterval(tickClock, 1000);
});
