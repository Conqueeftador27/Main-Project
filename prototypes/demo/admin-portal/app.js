/* Admin Portal — Philippine Lending Marketplace (SAMPLE)
   Reads and writes the shared DemoStore, the same data source as the
   mobile borrower demo in ../mobile-demo/.
   Demo only. No real accounts, no real money, no production pricing. */
'use strict';

const Store = window.DemoStore;

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmt(n) { return peso.format(Math.round((Number(n) || 0) * 100) / 100); }
function esc(v) {
  return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return String(d.getDate()).padStart(2, '0') + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}
function fmtDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return fmtDate(value) + ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  return Math.round(hrs / 24) + 'd ago';
}
function titleCase(v) { return String(v || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()); }

/* ------------------------------------------------------------------ */
/* Status presentation                                                 */
/* ------------------------------------------------------------------ */
const APP_STATUS_LABEL = {
  draft: 'Draft', submitted: 'Submitted', under_review: 'Under review',
  additional_documents: 'Additional documents required', approved: 'Approved',
  rejected: 'Rejected', cancelled: 'Cancelled', released: 'Released'
};

function toneFor(status) {
  if (['approved', 'released', 'verified', 'active', 'resolved', 'delivered'].includes(status)) return 'good';
  if (['rejected', 'cancelled', 'suspended', 'flagged', 'failed'].includes(status)) return status === 'flagged' ? 'warn' : 'bad';
  if (['submitted', 'under_review', 'additional_documents', 'pending', 'preparing', 'out_for_delivery', 'open'].includes(status)) return 'warn';
  return 'neutral';
}
function pill(status, text) {
  return `<span class="pill pill--${toneFor(status)}">${esc(text || titleCase(status))}</span>`;
}
function appPill(status) { return pill(status, APP_STATUS_LABEL[status] || titleCase(status)); }
function kycPill(status) { return pill(status, 'KYC ' + status); }

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
const state = {
  view: 'dashboard',
  applicationId: null,
  borrowerId: null,
  cashProductId: null,
  itemProductId: null,
  transactionId: null,
  imageDraft: undefined,
  filters: { borrowerSearch: '', borrowerStatus: 'all', appSearch: '', appStatus: 'all', itemAppSearch: '', itemAppStatus: 'all', paySearch: '', payStatus: 'all', auditSearch: '' },
  dash: { range: '90d', branch: 'all', search: '', sort: 'date', dir: 'desc', showAll: false }
};

let lastAdminUnread = null;
let toastTimer = null;

function toast(message, kind = 'info') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = 'toast toast--' + kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
}

function run(fn, successMessage) {
  try {
    const result = fn();
    if (successMessage) toast(typeof successMessage === 'function' ? successMessage(result) : successMessage, 'good');
    render();
    return result;
  } catch (error) {
    toast(error.message || String(error), 'bad');
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */
const ICON_PATHS = {
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  banknote: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name] || ''}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */
const NAV = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['borrowers', 'Borrowers', 'users'],
  ['applications', 'Loan applications', 'file'],
  ['installments', 'Installment applications', 'box'],
  ['payments', 'Payments', 'banknote'],
  ['cashProducts', 'Cash loan products', 'wallet'],
  ['itemProducts', 'Item products', 'box'],
  ['notifications', 'Notifications', 'bell'],
  ['audit', 'Audit log', 'list'],
  ['more', 'More', 'more']
];
const FOOTER_NAV = [
  ['help', 'Help & support', 'message'],
  ['settings', 'Settings', 'shield']
];

function activeFor(view) {
  if (view === 'borrowerDetail') return 'borrowers';
  if (view === 'applicationDetail') {
    const app = state.applicationId ? Store.getApplication(state.applicationId) : null;
    return app && app.kind === 'item' ? 'installments' : 'applications';
  }
  if (view === 'paymentDetail') return 'payments';
  if (view === 'cashProductForm') return 'cashProducts';
  if (view === 'itemProductForm') return 'itemProducts';
  if (['reports', 'complaints', 'privacy', 'entity', 'pricing', 'launcher'].includes(view)) return 'more';
  return view;
}

function renderNav() {
  const activeId = activeFor(state.view);
  const collapsed = document.getElementById('shell').classList.contains('is-collapsed');
  const unread = Store.unreadCount('admin');
  document.getElementById('mainnav').innerHTML = NAV.map(([id, text, ic]) => `
    <button class="navbtn" type="button" data-nav="${id}" ${id === activeId ? 'aria-current="page"' : ''} aria-label="${esc(text)}"${collapsed ? ` title="${esc(text)}"` : ''}>
      ${icon(ic)}<span class="navlabel">${esc(text)}</span>${id === 'notifications' && unread ? `<span class="navbadge">${unread}</span>` : ''}
    </button>`).join('');
  const footer = document.getElementById('sidebar-footer-nav');
  if (footer) footer.innerHTML = FOOTER_NAV.map(([id, text, ic]) => `
    <button class="navbtn" type="button" data-nav="${id}" ${state.view === id ? 'aria-current="page"' : ''} aria-label="${esc(text)}"${collapsed ? ` title="${esc(text)}"` : ''}>
      ${icon(ic)}<span class="navlabel">${esc(text)}</span>
    </button>`).join('');
}

function navigate(view, extra) {
  state.view = view;
  if (extra) Object.assign(state, extra);
  if (view === 'cashProductForm' && !extra) state.cashProductId = null;
  if (view === 'itemProductForm' && !extra) { state.itemProductId = null; state.imageDraft = undefined; }
  location.hash = view;
  render();
  if (navIsMobile()) setSidebarCollapsed(true, false);
  document.getElementById('app').focus({ preventScroll: true });
}

function renderKeepFocus() {
  const active = document.activeElement;
  const id = active && active.id;
  const pos = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
  render();
  if (id) {
    const el = document.getElementById(id);
    if (el) {
      el.focus();
      if (pos !== null && typeof el.setSelectionRange === 'function') {
        try { el.setSelectionRange(pos, pos); } catch (e) { /* select elements */ }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Shared UI fragments                                                 */
/* ------------------------------------------------------------------ */
function pageHeader(title, sub, actions) {
  return `<div class="page-head">
    <div><h1>${esc(title)}</h1>${sub ? `<p class="small">${sub}</p>` : ''}</div>
    ${actions ? `<div class="row-actions">${actions}</div>` : ''}
  </div>`;
}
function backButton(label, view) {
  return `<button class="btn btn--ghost btn--sm" type="button" data-nav="${view}">${icon('back')} ${esc(label)}</button>`;
}
function emptyState(text) {
  return `<div class="card empty"><p class="small">${esc(text)}</p></div>`;
}
function kv(rows) {
  return `<dl class="kv">${rows.map(([k, v]) => `<div class="row"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function borrowerName(id) {
  const b = Store.getBorrower(id);
  return b ? b.name : id;
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */
const views = {};

/* ---------- Dashboard ---------- */
const DASH_RANGES = [['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['all', 'All time']];
const DASH_PENDING = ['submitted', 'under_review', 'additional_documents'];

function dashRangeStart(key) {
  const now = new Date();
  const d = new Date(now);
  if (key === '7d') d.setDate(d.getDate() - 7);
  else if (key === '30d') d.setDate(d.getDate() - 30);
  else if (key === '90d') d.setDate(d.getDate() - 90);
  else return null;
  return d;
}
function pctTrend(cur, prev) {
  cur = Number(cur) || 0; prev = Number(prev) || 0;
  if (prev === 0) return { dir: cur > 0 ? 'up' : 'flat', text: cur > 0 ? 'new' : '0%' };
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return { dir: 'flat', text: '0%' };
  return { dir: pct > 0 ? 'up' : 'down', text: (pct > 0 ? '+' : '') + pct + '%' };
}
function trendBadge(trend) {
  if (!trend) return '';
  const arrow = trend.dir === 'up'
    ? '<path d="M12 19V5M5 12l7-7 7 7"/>'
    : trend.dir === 'down'
      ? '<path d="M12 5v14M19 12l-7 7-7-7"/>'
      : '<path d="M5 12h14"/>';
  return `<span class="trend trend--${trend.dir}"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${arrow}</svg>${esc(trend.text)}</span>`;
}
function metricCard(card) {
  return `<article class="metric">
    <div class="metric-top"><span class="metric-label">${esc(card.label)}</span><span class="metric-icon">${icon(card.iconName)}</span></div>
    <span class="metric-value">${card.value}</span>
    <div class="metric-foot">${trendBadge(card.trend)}${card.hint ? `<span class="metric-hint">${esc(card.hint)}</span>` : ''}</div>
  </article>`;
}
function niceMax(value) {
  if (!isFinite(value) || value <= 5) return 5;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}
function chartColors() {
  const cs = getComputedStyle(document.documentElement);
  const get = (name, fallback) => (cs.getPropertyValue(name) || fallback).trim();
  return {
    anchor: get('--anchor', '#8f1d22'),
    ink: get('--ink', '#2b1b16'),
    inkSoft: get('--ink-soft', '#6f5a4e'),
    faint: get('--ink-faint', '#97826f'),
    amber: get('--amber', '#c19a2e'),
    paper: get('--paper-deep', '#efe3c8'),
    lineStrong: get('--line-strong', '#cbb27f'),
    good: get('--good', '#1c6b4a'),
    bad: get('--bad', '#9c2b21'),
    warn: get('--warn', '#7c5410')
  };
}
function lineChart(series, labels, ariaLabel) {
  const W = 640, H = 250, L = 38, R = 14, T = 14, B = 28;
  const innerW = W - L - R, innerH = H - T - B;
  const maxV = niceMax(Math.max(1, ...series.reduce((acc, s) => acc.concat(s.values), [])));
  const x = (i) => L + (labels.length <= 1 ? innerW / 2 : (i * innerW) / (labels.length - 1));
  const y = (v) => T + innerH - (v / maxV) * innerH;
  const gridCount = 4;
  let grid = '';
  for (let g = 0; g <= gridCount; g++) {
    const val = (maxV / gridCount) * g;
    const gy = y(val);
    grid += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}"></line>`;
    grid += `<text class="axis-label" x="${L - 8}" y="${gy + 4}" text-anchor="end">${Math.round(val)}</text>`;
  }
  const labelStep = Math.max(1, Math.ceil(labels.length / 7));
  const xLabels = labels.map((lab, i) => (i % labelStep === 0 || i === labels.length - 1)
    ? `<text class="axis-label" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(lab)}</text>` : '').join('');
  const first = series[0];
  const area = first && labels.length
    ? `<polygon class="series-area" fill="${first.color}" points="${x(0)},${y(0)} ${first.values.map((v, i) => x(i) + ',' + y(v)).join(' ')} ${x(labels.length - 1)},${y(0)}"></polygon>`
    : '';
  const paths = series.map((s) => `<polyline class="series-line" points="${s.values.map((v, i) => x(i) + ',' + y(v)).join(' ')}" stroke="${s.color}"></polyline>`).join('');
  const colW = labels.length > 1 ? innerW / (labels.length - 1) : innerW;
  const hits = labels.map((lab, i) => {
    const tip = lab + ' · ' + series.map((s) => s.name + ': ' + s.values[i]).join(' · ');
    return `<rect class="chart-hit" x="${x(i) - colW / 2}" y="${T}" width="${colW}" height="${innerH}" data-tip="${esc(tip)}"></rect>`;
  }).join('');
  return `<div class="chart-wrap"><svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">${grid}${area}${paths}${xLabels}${hits}</svg><div class="chart-tip" hidden></div></div>`;
}
function donutChart(segments) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = 54, c = 2 * Math.PI * r, cx = 84, cy = 84, sw = 20;
  let offset = 0;
  const arcs = segments.filter((s) => s.value > 0).map((s) => {
    const len = total ? (s.value / total) * c : 0;
    const arc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${sw}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"></circle>`;
    offset += len;
    return arc;
  }).join('');
  const legend = segments.map((s) => `<div class="donut-row"><span class="legend-swatch" style="background:${s.color}"></span><span class="donut-name">${esc(s.name)}</span><span class="donut-val">${s.value}</span><span class="donut-pct">${total ? Math.round((s.value / total) * 100) : 0}%</span></div>`).join('');
  return `<div class="donut-wrap"><div class="donut-figure"><svg viewBox="0 0 168 168" role="img" aria-label="Application status breakdown"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${chartColors().paper}" stroke-width="${sw}"></circle>${arcs}</svg><div class="donut-center"><span class="donut-total">${total}</span><span class="donut-caption">applications</span></div></div><div class="donut-legend">${legend}</div></div>`;
}
function branchOf(address) {
  const parts = String(address || '').split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : 'Unspecified';
}
function buildBuckets(rangeKey, start, earliest) {
  const now = new Date();
  const end = new Date(now);
  let unit = 'day';
  if (rangeKey === '30d' || rangeKey === '90d') unit = 'week';
  if (rangeKey === 'all') unit = 'month';
  const from = start ? new Date(start) : new Date(earliest || now);
  const buckets = [];
  if (unit === 'day') {
    const d = new Date(from); d.setHours(0, 0, 0, 0);
    while (d <= end) {
      const b = new Date(d), e = new Date(d); e.setDate(e.getDate() + 1);
      buckets.push({ start: b, end: e, label: b.getDate() + ' ' + MONTHS[b.getMonth()] });
      d.setDate(d.getDate() + 1);
    }
  } else if (unit === 'week') {
    const d = new Date(from); d.setHours(0, 0, 0, 0);
    while (d <= end) {
      const b = new Date(d), e = new Date(d); e.setDate(e.getDate() + 7);
      buckets.push({ start: b, end: e, label: b.getDate() + ' ' + MONTHS[b.getMonth()] });
      d.setDate(d.getDate() + 7);
    }
  } else {
    const d = new Date(from.getFullYear(), from.getMonth(), 1);
    while (d <= end) {
      const b = new Date(d), e = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      buckets.push({ start: b, end: e, label: MONTHS[b.getMonth()] + ' ' + String(b.getFullYear()).slice(2) });
      d.setMonth(d.getMonth() + 1);
    }
  }
  return buckets;
}
function bucketIndexOf(buckets, value) {
  const t = new Date(value).getTime();
  for (let i = 0; i < buckets.length; i++) {
    if (t >= buckets[i].start.getTime() && t < buckets[i].end.getTime()) return i;
  }
  return -1;
}

function dashboardData() {
  const C = chartColors();
  const raw = Store.getState();
  const dash = state.dash;
  const cityOf = (id) => { const b = raw.borrowers.find((x) => x.id === id); return b ? b.address : ''; };
  const branchMatch = (borrowerId) => dash.branch === 'all' || branchOf(cityOf(borrowerId)) === dash.branch;
  const borrowers = raw.borrowers.filter((b) => branchMatch(b.id));
  const applications = raw.applications.filter((a) => branchMatch(a.borrowerId));
  const transactions = raw.transactions.filter((t) => branchMatch(t.borrowerId));
  const start = dashRangeStart(dash.range);
  const now = new Date();
  const prevStart = start ? new Date(start.getTime() - (now.getTime() - start.getTime())) : null;
  const inRange = (d) => !start || (d && new Date(d) >= start);
  const inPrev = (d) => !!prevStart && !!d && new Date(d) >= prevStart && new Date(d) < start;

  const pendingApps = applications.filter((a) => DASH_PENDING.includes(a.status));
  const released = applications.filter((a) => a.status === 'released');
  const activeLoans = released.filter((a) => (a.outstanding || 0) > 0);
  const approvedLoans = applications.filter((a) => a.status === 'approved' || a.status === 'released');
  const outstanding = released.reduce((s, a) => s + (a.outstanding || 0), 0);
  const releasedTotal = released.reduce((s, a) => s + a.amount, 0);
  const collected = transactions.filter((t) => t.status === 'verified').reduce((s, t) => s + t.amount, 0);
  const collectedInRange = transactions.filter((t) => t.status === 'verified' && inRange(t.submittedAt)).reduce((s, t) => s + t.amount, 0);
  const pendingPayments = transactions.filter((t) => t.status === 'pending');
  const overdueRows = [];
  released.forEach((a) => (a.schedule || []).forEach((row) => { if (row.status === 'overdue') overdueRows.push({ app: a, row }); }));
  const overdueAmount = overdueRows.reduce((s, x) => s + x.row.amount, 0);
  const upcomingRows = [];
  const in30 = new Date(); in30.setDate(in30.getDate() + 30);
  released.forEach((a) => (a.schedule || []).forEach((row) => {
    const due = new Date(row.dueDate);
    if (row.status !== 'paid' && due >= now && due <= in30) upcomingRows.push({ app: a, row });
  }));

  const decisionEvents = (status) => applications.reduce((acc, a) => acc.concat((a.statusHistory || []).filter((h) => h.status === status).map((h) => h.at)), []);
  const regCur = borrowers.filter((b) => inRange(b.registeredAt)).length;
  const regPrev = borrowers.filter((b) => inPrev(b.registeredAt)).length;
  const appCur = applications.filter((a) => inRange(a.createdAt)).length;
  const appPrev = applications.filter((a) => inPrev(a.createdAt)).length;
  const approvedEvents = decisionEvents('approved');
  const rejectedEvents = decisionEvents('rejected');
  const apprCur = approvedEvents.filter(inRange).length;
  const apprPrev = approvedEvents.filter(inPrev).length;
  const releaseCur = released.filter((a) => inRange(a.releasedAt)).length;
  const releasePrev = released.filter((a) => inPrev(a.releasedAt)).length;

  const earliest = borrowers.map((b) => b.registeredAt)
    .concat(applications.map((a) => a.createdAt))
    .concat(transactions.map((t) => t.submittedAt))
    .filter(Boolean).sort()[0] || now.toISOString();
  const buckets = buildBuckets(dash.range, start, earliest);
  const bucketCount = (dates) => {
    const counts = buckets.map(() => 0);
    dates.forEach((d) => { const i = bucketIndexOf(buckets, d); if (i >= 0) counts[i] += 1; });
    return counts;
  };
  const trendSeries = [
    { name: 'Applications', color: C.ink, values: bucketCount(applications.map((a) => a.createdAt)) },
    { name: 'Approved', color: C.good, values: bucketCount(approvedEvents) },
    { name: 'Rejected', color: C.bad, values: bucketCount(rejectedEvents) },
    { name: 'Pending', color: C.amber, values: bucketCount(pendingApps.map((a) => a.createdAt)) }
  ];

  const statusColors = {
    submitted: C.amber, under_review: C.warn, additional_documents: C.lineStrong,
    approved: C.good, rejected: C.bad, released: C.anchor, cancelled: C.faint
  };
  const statusOrder = ['submitted', 'under_review', 'additional_documents', 'approved', 'rejected', 'released', 'cancelled'];
  const statusSegments = statusOrder.map((key) => ({
    key, name: APP_STATUS_LABEL[key] || titleCase(key),
    value: applications.filter((a) => a.status === key).length,
    color: statusColors[key]
  })).filter((s) => s.value > 0);

  const productPerf = (products, kind) => products.map((p) => {
    const apps = applications.filter((a) => a.kind === kind && a.productId === p.id);
    const ok = apps.filter((a) => a.status === 'approved' || a.status === 'released').length;
    return { name: p.name, count: apps.length, rate: apps.length ? Math.round((ok / apps.length) * 100) : 0 };
  }).sort((a, b) => b.count - a.count).slice(0, 3);
  const cashPerf = productPerf(raw.cashProducts, 'cash');
  const itemPerf = productPerf(raw.itemProducts, 'item');

  const activities = [];
  applications.forEach((a) => activities.push({ ref: a.id, borrower: borrowerName(a.borrowerId), type: a.kind === 'cash' ? 'Cash loan application' : 'Installment application', amount: a.amount, date: a.createdAt, status: a.status, target: 'applicationDetail', id: a.id }));
  transactions.forEach((t) => activities.push({ ref: t.id, borrower: borrowerName(t.borrowerId), type: 'Payment · ' + t.channel, amount: t.amount, date: t.submittedAt, status: t.status, target: 'paymentDetail', id: t.id }));
  borrowers.forEach((b) => activities.push({ ref: b.id, borrower: b.name, type: 'Borrower registration', amount: null, date: b.registeredAt, status: b.status, target: 'borrowerDetail', id: b.id }));
  const search = dash.search.trim().toLowerCase();
  let rows = activities.filter((x) => inRange(x.date) && (!search || [x.ref, x.borrower, x.type, x.status].join(' ').toLowerCase().includes(search)));
  const dir = dash.dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    if (dash.sort === 'amount') return ((a.amount || 0) - (b.amount || 0)) * dir;
    if (dash.sort === 'borrower') return a.borrower.localeCompare(b.borrower) * dir;
    return (new Date(a.date) - new Date(b.date)) * dir;
  });
  const totalRows = rows.length;
  if (!dash.showAll) rows = rows.slice(0, 8);

  const branches = [];
  raw.borrowers.forEach((b) => { const br = branchOf(b.address); if (branches.indexOf(br) < 0) branches.push(br); });
  branches.sort();

  return {
    C, raw, borrowers, applications, transactions, pendingApps, released, activeLoans, approvedLoans,
    outstanding, releasedTotal, collected, collectedInRange, pendingPayments, overdueRows, overdueAmount,
    upcomingRows, buckets, trendSeries, statusSegments, cashPerf, itemPerf, branches, rows, totalRows,
    regCur, regPrev, appCur, appPrev, apprCur, apprPrev, releaseCur, releasePrev
  };
}

views.dashboard = () => {
  const d = dashboardData();
  const dash = state.dash;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const trendTotals = d.trendSeries.map((s) => s.values.reduce((a, b) => a + b, 0));
  const collectedPct = d.collected + d.outstanding > 0 ? Math.round((d.collected / (d.collected + d.outstanding)) * 100) : 0;
  const sortArrow = (field) => dash.sort === field
    ? (dash.dir === 'asc' ? '↑' : '↓')
    : '↕';
  const trendOrNull = (cur, prev) => dash.range === 'all' ? null : pctTrend(cur, prev);
  const metrics = [
    metricCard({ label: 'Total borrowers', value: d.borrowers.length, iconName: 'users', trend: trendOrNull(d.regCur, d.regPrev), hint: dash.range === 'all' ? 'All registered borrowers' : d.regCur + ' registered in period' }),
    metricCard({ label: 'Pending applications', value: d.pendingApps.length, iconName: 'file', trend: trendOrNull(d.appCur, d.appPrev), hint: dash.range === 'all' ? 'Awaiting review or documents' : d.appCur + ' submitted in period' }),
    metricCard({ label: 'Approved loans', value: d.approvedLoans.length, iconName: 'check', trend: trendOrNull(d.apprCur, d.apprPrev), hint: 'Includes released loans' }),
    metricCard({ label: 'Active loans', value: d.activeLoans.length, iconName: 'wallet', trend: trendOrNull(d.releaseCur, d.releasePrev), hint: 'Released and still owing' }),
    metricCard({ label: 'Total outstanding', value: fmt(d.outstanding), iconName: 'banknote', trend: dash.range === 'all' ? null : { dir: d.collectedInRange > 0 ? 'up' : 'flat', text: fmt(d.collectedInRange) + ' collected' }, hint: 'As of today' })
  ];
  const perfRows = (rows, gold) => {
    if (!rows.length || rows[0].count === 0) return '<p class="small">No applications yet.</p>';
    const max = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((r) => `<div class="perf-row">
      <div class="perf-top"><span class="name">${esc(r.name)}</span><span class="num">${r.count} app${r.count === 1 ? '' : 's'} · ${r.rate}% approved</span></div>
      <div class="bar-track"><div class="bar-fill${gold ? ' bar-fill--gold' : ''}" style="width:${Math.max(4, Math.round((r.count / max) * 100))}%"></div></div>
    </div>`).join('');
  };
  return `
    <div class="dash-head">
      <div>
        <p class="dash-kicker">${esc(fmtDate(new Date()))} · SAMPLE environment</p>
        <h1 data-focus tabindex="-1">Dashboard</h1>
        <p class="small">${greeting}, Demo Admin. Here is what is happening across the marketplace.</p>
      </div>
      <div class="dash-controls">
        <label class="dash-control">Date range
          <select data-dash-filter="range" aria-label="Date range">
            ${DASH_RANGES.map(([v, t]) => `<option value="${v}" ${dash.range === v ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </label>
        <label class="dash-control">Branch / location
          <select data-dash-filter="branch" aria-label="Branch or location">
            <option value="all" ${dash.branch === 'all' ? 'selected' : ''}>All branches</option>
            ${d.branches.map((b) => `<option value="${esc(b)}" ${dash.branch === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}
          </select>
        </label>
        <span class="dash-sync"><span class="dot" aria-hidden="true"></span>Shared data · rev ${d.raw.meta.revision}</span>
      </div>
    </div>
    <p class="dash-note">KPI values are current totals for the selected branch; the date range drives trends, charts and recent activity. All figures are SAMPLE.</p>

    <div class="metric-grid">${metrics.join('')}</div>

    <div class="dash-main">
      <section class="panel" aria-label="Loan application trends">
        <div class="panel-head">
          <div><h2 class="panel-title">Loan application trends</h2><p class="panel-sub">Applications by submission date · decisions by decision date</p></div>
          <div class="panel-total"><strong>${trendTotals[0]}</strong>applications in period</div>
        </div>
        <div class="chart-legend">
          ${d.trendSeries.map((s, i) => `<span class="legend-item"><span class="legend-swatch" style="background:${s.color}"></span>${esc(s.name)} <strong>${trendTotals[i]}</strong></span>`).join('')}
        </div>
        <div class="chart-scroll">${lineChart(d.trendSeries, d.buckets.map((b) => b.label), 'Loan application trends by date')}</div>
      </section>

      <section class="panel" aria-label="Application status overview">
        <div class="panel-head"><div><h2 class="panel-title">Application status</h2><p class="panel-sub">Current status of every application${dash.branch === 'all' ? '' : ' in ' + esc(dash.branch)}</p></div></div>
        ${d.statusSegments.length ? donutChart(d.statusSegments) : emptyState('No applications yet.')}
      </section>
    </div>

    <div class="dash-secondary">
      <section class="panel" aria-label="Loan portfolio overview">
        <div class="panel-head"><div><h2 class="panel-title">Loan portfolio</h2><p class="panel-sub">Released loans and verified collections</p></div></div>
        <div class="mini-list">
          <div class="mini-row mini-row--total"><span class="mini-label">Total released</span><span class="money">${fmt(d.releasedTotal)}</span></div>
          <div class="mini-row"><span class="mini-label">Outstanding balance</span><span class="money">${fmt(d.outstanding)}</span></div>
          <div class="mini-row"><span class="mini-label">Collected payments</span><span class="money">${fmt(d.collected)}</span></div>
          <div class="mini-row"><span class="mini-label">Overdue amount</span><span class="money" style="color:var(--bad)">${fmt(d.overdueAmount)}</span></div>
        </div>
        <div class="seg-bar" role="img" aria-label="${collectedPct}% collected, ${100 - collectedPct}% outstanding">
          <span class="seg" style="width:${collectedPct}%;background:var(--good)"></span>
          <span class="seg" style="width:${100 - collectedPct}%;background:var(--anchor)"></span>
        </div>
        <div class="seg-legend"><span>Collected ${collectedPct}%</span><span>Outstanding ${100 - collectedPct}%</span></div>
      </section>

      <section class="panel" aria-label="Repayment overview">
        <div class="panel-head"><div><h2 class="panel-title">Repayment overview</h2><p class="panel-sub">Payments and upcoming installments</p></div></div>
        <div class="mini-list">
          <div class="mini-row"><span class="mini-label">Payments received ${pill('verified')}</span><span class="money">${fmt(d.collected)}</span></div>
          <div class="mini-row"><span class="mini-label">Pending payments ${pill('pending')}</span><span class="money">${fmt(d.pendingPayments.reduce((s, t) => s + t.amount, 0))}</span></div>
          <div class="mini-row"><span class="mini-label">Overdue installments ${pill('rejected', d.overdueRows.length + ' due')}</span><span class="money">${fmt(d.overdueAmount)}</span></div>
          <div class="mini-row"><span class="mini-label">Upcoming (30 days)</span><span class="money">${fmt(d.upcomingRows.reduce((s, x) => s + x.row.amount, 0))}</span></div>
        </div>
      </section>

      <section class="panel" aria-label="Product performance">
        <div class="panel-head"><div><h2 class="panel-title">Product performance</h2><p class="panel-sub">Applications and approval rate per product</p></div></div>
        <div class="perf-group"><h3>Cash loan products</h3>${perfRows(d.cashPerf, false)}</div>
        <div class="perf-group"><h3>Item products</h3>${perfRows(d.itemPerf, true)}</div>
      </section>
    </div>

    <section class="panel" aria-label="Recent activities">
      <div class="panel-head">
        <div><h2 class="panel-title">Recent activities</h2><p class="panel-sub">Applications, payments and registrations from the shared records.</p></div>
        <span class="tiny">${d.totalRows} record${d.totalRows === 1 ? '' : 's'} in period</span>
      </div>
      <div class="activity-toolbar">
        <label class="field-inline"><span class="visually-hidden">Search recent activities</span>
          <input id="activity-search" type="search" placeholder="Search reference, borrower, type or status" value="${esc(dash.search)}" data-dash-filter="search">
        </label>
        <button class="btn btn--ghost btn--sm" type="button" data-action="dash-show-all">${dash.showAll ? 'Show latest 8' : 'View all records'}</button>
      </div>
      ${d.rows.length ? `<div class="table-wrap"><table class="activity-table">
        <thead><tr>
          <th>Reference</th><th>Borrower</th><th>Type</th>
          <th><button type="button" data-action="dash-sort" data-id="amount" aria-label="Sort by amount">Amount ${sortArrow('amount')}</button></th>
          <th><button type="button" data-action="dash-sort" data-id="date" aria-label="Sort by date">Date submitted ${sortArrow('date')}</button></th>
          <th>Status</th><th>Action</th>
        </tr></thead>
        <tbody>${d.rows.map((r) => `<tr>
          <td class="ref">${esc(r.ref)}</td>
          <td>${esc(r.borrower)}</td>
          <td>${esc(r.type)}</td>
          <td class="amount">${r.amount === null ? '—' : fmt(r.amount)}</td>
          <td class="nowrap">${fmtDate(r.date)}</td>
          <td>${pill(r.status)}</td>
          <td><button class="btn btn--ghost btn--sm" type="button" data-nav="${r.target}" data-id="${esc(r.id)}">View</button></td>
        </tr>`).join('')}</tbody>
      </table></div>` : emptyState('No records match the current filters.')}
    </section>`;
};

/* ---------- Help & settings ---------- */
views.help = () => `
  ${pageHeader('Help & support', 'Guidance for the connected borrower/admin SAMPLE demo.')}
  <div class="grid">
    <section class="card"><h2>Running the demo</h2><p class="small">From the project folder:</p><pre>npm run demo:dev</pre><p class="small">Borrower: <code>/prototypes/mobile-demo/</code><br>Admin: <code>/prototypes/admin-portal/</code></p></section>
    <section class="card"><h2>Demo sign-in</h2>${kv([['Borrower OTP', '123456'], ['Borrower accounts', 'maria@example.com · juan@example.com · maria.santos@example.com · pedro@example.com (suspended)'], ['Admin', 'No sign-in in this static demo']])}</section>
    <section class="card"><h2>Shared data</h2><p class="small">Both interfaces use the <code>localStorage</code> key <code>plm.demo.marketplace.v1</code> with cross-tab synchronization. Use “Reset demo data” to restore the sample dataset.</p><div class="row-actions mt"><button class="btn btn--ghost" type="button" data-action="reset-demo">Reset demo data</button></div></section>
    <section class="card"><h2>Documentation</h2><div class="stack"><a href="../shared/README.md">Shared data service reference</a><a href="launcher.html">Demo launcher</a></div></section>
  </div>`;

views.settings = () => {
  const s = Store.getState();
  return `
    ${pageHeader('Settings', 'Demo environment and shared data controls.')}
    <div class="grid">
      <section class="card"><h2>Shared demo data</h2>${kv([
        ['Storage key', `<code>${esc(Store.STORAGE_KEY)}</code>`],
        ['Schema version', esc(s.version)],
        ['Revision', esc(s.meta.revision)],
        ['Last update', fmtDateTime(s.meta.updatedAt)],
        ['Records', s.borrowers.length + ' borrowers · ' + s.applications.length + ' applications · ' + s.transactions.length + ' payments']
      ])}<div class="row-actions mt"><button class="btn btn--danger" type="button" data-action="reset-demo">Reset demo data</button><a class="btn btn--ghost" href="launcher.html">Open launcher</a></div></section>
      <section class="card"><h2>Entity / license (SAMPLE)</h2>${kv([['Entity', 'Philippine Lending Marketplace Inc. (SAMPLE)'], ['SEC registration', 'CS20260001 (SAMPLE)'], ['Valid to', '31 Dec 2028'], ['Jurisdiction', 'Philippines']])}</section>
      <section class="card"><h2>Demo roles</h2><p class="small">This static demo runs as a single “Demo Admin”. Production roles, entity scoping and permissions are enforced by the NestJS API, not by this UI.</p></section>
      <section class="card"><h2>Connected interfaces</h2><div class="stack"><a href="../mobile-demo/">Mobile borrower demo</a><a href="./">Admin portal</a><a href="../shared/README.md">Shared data README</a></div></section>
    </div>`;
};

/* ---------- Borrowers ---------- */
views.borrowers = () => {
  const all = Store.listBorrowers();
  const q = state.filters.borrowerSearch.trim().toLowerCase();
  const list = all.filter((b) => {
    const matchQ = !q || [b.id, b.name, b.email, b.phone].join(' ').toLowerCase().includes(q);
    const matchS = state.filters.borrowerStatus === 'all' || b.status === state.filters.borrowerStatus;
    return matchQ && matchS;
  });
  return `
    ${pageHeader('Borrowers', 'Registrations made in the mobile app appear here immediately.')}
    <div class="card">
      <div class="toolbar">
        <label class="field-inline grow">
          <span class="visually-hidden">Search borrowers</span>
          <input id="borrower-search" type="search" placeholder="Search name, ID, email or phone" value="${esc(state.filters.borrowerSearch)}" data-filter="borrowerSearch">
        </label>
        <label class="field-inline">
          <span class="visually-hidden">Filter by account status</span>
          <select id="borrower-status" data-filter="borrowerStatus">
            ${['all', 'active', 'suspended', 'flagged'].map((v) => `<option value="${v}" ${state.filters.borrowerStatus === v ? 'selected' : ''}>${v === 'all' ? 'All account statuses' : titleCase(v)}</option>`).join('')}
          </select>
        </label>
        <span class="small">${list.length} of ${all.length}</span>
      </div>
      ${list.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Borrower</th><th>Contact</th><th>Status</th><th>KYC</th><th>Registered</th><th></th></tr></thead>
        <tbody>${list.map((b) => `<tr>
          <td><strong>${esc(b.name)}</strong><div class="tiny">${esc(b.id)}</div></td>
          <td>${esc(b.email)}<div class="tiny">${esc(b.phone)}</div></td>
          <td>${pill(b.status)}</td>
          <td>${kycPill(b.kycStatus)}</td>
          <td>${fmtDate(b.registeredAt)}</td>
          <td><button class="btn btn--ghost btn--sm" type="button" data-nav="borrowerDetail" data-id="${esc(b.id)}">Open</button></td>
        </tr>`).join('')}</tbody></table></div>` : emptyState('No borrowers match that filter.')}
    </div>`;
};

views.borrowerDetail = () => {
  const b = state.borrowerId ? Store.getBorrower(state.borrowerId) : null;
  if (!b) return `<div class="card"><h2>Borrower not found</h2>${backButton('Back to borrowers', 'borrowers')}</div>`;
  const apps = Store.listApplications({ borrowerId: b.id });
  const txs = Store.listTransactions({ borrowerId: b.id });
  return `
    ${pageHeader(b.name, `${esc(b.id)} · registered ${fmtDate(b.registeredAt)}`)}
    <div class="row-actions">${backButton('Borrowers', 'borrowers')}</div>
    <div class="grid">
      <section class="card">
        <h2>Profile</h2>
        ${kv([
          ['Borrower ID', esc(b.id)],
          ['Account status', pill(b.status)],
          ['KYC / verification', kycPill(b.kycStatus)],
          ['OTP verified', b.otpVerified ? 'Yes (demo OTP)' : 'No'],
          ['Email', esc(b.email)],
          ['Mobile', esc(b.phone)],
          ['Address', esc(b.address || '—')],
          ['Employment', esc(b.employment || '—')],
          ['Monthly income', b.monthlyIncome ? fmt(b.monthlyIncome) : '—'],
          ['Registered', fmtDateTime(b.registeredAt)],
          ['Verified', fmtDateTime(b.verifiedAt)],
          ['Profile completed', fmtDateTime(b.profileCompletedAt)]
        ])}
      </section>
      <section class="card">
        <h2>Account actions</h2>
        <p class="small">Changes appear in the borrower's mobile app (status banner and blocked submissions).</p>
        <div class="row-actions">
          <button class="btn btn--primary btn--sm" type="button" data-action="borrower-active" data-id="${esc(b.id)}" ${b.status === 'active' ? 'disabled' : ''}>Activate</button>
          <button class="btn btn--danger btn--sm" type="button" data-action="borrower-suspended" data-id="${esc(b.id)}" ${b.status === 'suspended' ? 'disabled' : ''}>Suspend</button>
          <button class="btn btn--ghost btn--sm" type="button" data-action="borrower-flagged" data-id="${esc(b.id)}" ${b.status === 'flagged' ? 'disabled' : ''}>Flag for review</button>
        </div>
        <h3 class="mt">Identity documents (KYC)</h3>
        <div class="row-actions">
          <button class="btn btn--primary btn--sm" type="button" data-action="kyc-verified" data-id="${esc(b.id)}" ${b.kycStatus === 'verified' ? 'disabled' : ''}>Verify</button>
          <button class="btn btn--danger btn--sm" type="button" data-action="kyc-rejected" data-id="${esc(b.id)}" ${b.kycStatus === 'rejected' ? 'disabled' : ''}>Reject</button>
        </div>
      </section>
    </div>
    <section class="card">
      <h2>Application history (${apps.length})</h2>
      ${apps.length ? `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Type</th><th>Product</th><th>Amount</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>
        ${apps.map((a) => `<tr><td>${esc(a.id)}</td><td>${a.kind === 'cash' ? 'Cash loan' : 'Installment'}</td><td>${esc(a.productSnapshot.name)}</td><td class="money">${fmt(a.amount)}</td><td>${appPill(a.status)}</td><td>${fmtDate(a.createdAt)}</td><td><button class="btn btn--ghost btn--sm" type="button" data-nav="applicationDetail" data-id="${esc(a.id)}">Open</button></td></tr>`).join('')}
      </tbody></table></div>` : '<p class="small">No applications yet.</p>'}
    </section>
    <section class="card">
      <h2>Payment records (${txs.length})</h2>
      ${txs.length ? `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Application</th><th>Amount</th><th>Channel</th><th>Status</th><th>Submitted</th></tr></thead><tbody>
        ${txs.map((t) => `<tr><td>${esc(t.id)}</td><td>${esc(t.applicationId)}</td><td class="money">${fmt(t.amount)}</td><td>${esc(t.channel)}</td><td>${pill(t.status)}</td><td>${fmtDate(t.submittedAt)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="small">No payments yet.</p>'}
    </section>`;
};

/* ---------- Applications (cash + installments) ---------- */
function applicationsView(kind, title, sub) {
  const isItem = kind === 'item';
  const searchKey = isItem ? 'itemAppSearch' : 'appSearch';
  const statusKey = isItem ? 'itemAppStatus' : 'appStatus';
  const all = Store.listApplications({ kind });
  const q = state.filters[searchKey].trim().toLowerCase();
  const list = all.filter((a) => {
    const matchQ = !q || [a.id, borrowerName(a.borrowerId), a.productSnapshot.name].join(' ').toLowerCase().includes(q);
    const matchS = state.filters[statusKey] === 'all' || a.status === state.filters[statusKey];
    return matchQ && matchS;
  });
  const statuses = ['all', 'submitted', 'under_review', 'additional_documents', 'approved', 'rejected', 'cancelled', 'released'];
  return `
    ${pageHeader(title, sub)}
    <div class="card">
      <div class="toolbar">
        <label class="field-inline grow"><span class="visually-hidden">Search applications</span>
          <input id="${isItem ? 'itemapp' : 'app'}-search" type="search" placeholder="Search ID, borrower or product" value="${esc(state.filters[searchKey])}" data-filter="${searchKey}">
        </label>
        <label class="field-inline"><span class="visually-hidden">Filter by status</span>
          <select id="${isItem ? 'itemapp' : 'app'}-status" data-filter="${statusKey}">
            ${statuses.map((s) => `<option value="${s}" ${state.filters[statusKey] === s ? 'selected' : ''}>${s === 'all' ? 'All statuses' : esc(APP_STATUS_LABEL[s] || titleCase(s))}</option>`).join('')}
          </select>
        </label>
        <span class="small">${list.length} of ${all.length}</span>
      </div>
      ${list.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Application</th><th>Borrower</th><th>Product</th><th>Amount</th><th>Term</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
        <tbody>${list.map((a) => `<tr>
          <td><strong>${esc(a.id)}</strong></td>
          <td>${esc(borrowerName(a.borrowerId))}</td>
          <td>${esc(a.productSnapshot.name)}<div class="tiny">${esc(a.productSnapshot.code)}</div></td>
          <td class="money">${fmt(a.amount)}</td>
          <td>${a.termMonths} mo</td>
          <td>${appPill(a.status)}${a.kind === 'item' && a.status === 'released' ? `<div class="tiny">${esc(titleCase(a.deliveryStatus))}</div>` : ''}</td>
          <td>${fmtDate(a.createdAt)}</td>
          <td><button class="btn btn--ghost btn--sm" type="button" data-nav="applicationDetail" data-id="${esc(a.id)}">Review</button></td>
        </tr>`).join('')}</tbody></table></div>` : emptyState('No applications match that filter.')}
    </div>`;
}
views.applications = () => applicationsView('cash', 'Loan applications', 'Cash loan applications submitted from the mobile borrower app.');
views.installments = () => applicationsView('item', 'Installment applications', 'Appliance and gadget installment applications, including fulfillment.');

views.applicationDetail = () => {
  const app = state.applicationId ? Store.getApplication(state.applicationId) : null;
  if (!app) return `<div class="card"><h2>Application not found</h2>${backButton('Back', 'applications')}</div>`;
  const borrower = Store.getBorrower(app.borrowerId);
  const allowed = Store.APPLICATION_TRANSITIONS[app.status] || [];
  const summary = app.status === 'released' ? Store.getLoanSummary(app.id) : null;
  const can = (s) => allowed.includes(s);
  return `
    ${pageHeader(app.id, `${app.kind === 'cash' ? 'Cash loan' : 'Item installment'} · ${esc(app.productSnapshot.name)}`)}
    <div class="row-actions">${backButton(app.kind === 'cash' ? 'Loan applications' : 'Installment applications', app.kind === 'cash' ? 'applications' : 'installments')}</div>
    <div class="grid">
      <section class="card">
        <div class="row-between"><h2>Application</h2>${appPill(app.status)}</div>
        ${kv([
          ['Borrower', `<button class="linkbtn" type="button" data-nav="borrowerDetail" data-id="${esc(app.borrowerId)}">${esc(borrower ? borrower.name : app.borrowerId)} · ${esc(app.borrowerId)}</button>`],
          ['Product', esc(app.productSnapshot.name) + `<div class="tiny">${esc(app.productSnapshot.code)} · ${esc(app.productSnapshot.id)}</div>`],
          ['Amount', fmt(app.amount)],
          ['Term', app.termMonths + ' months'],
          ['Interest (SAMPLE)', fmt(app.interest) + ` <span class="tiny">${app.productSnapshot.interestRate}%/mo</span>`],
          ['Processing fee (SAMPLE)', fmt(app.fee) + ` <span class="tiny">${app.productSnapshot.processingFee}%</span>`],
          ['Total payable', fmt(app.totalPayable)],
          ['Monthly payment', fmt(app.monthlyPayment)],
          ['Submitted', fmtDateTime(app.createdAt)],
          ['Last update', fmtDateTime(app.updatedAt)],
          app.kind === 'item' ? ['Delivery address', esc(app.deliveryAddress || '—')] : ['Purpose', esc(app.purpose || '—')],
          app.releasedAt ? ['Released', fmtDateTime(app.releasedAt)] : ['Offer accepted', app.offerAccepted ? 'Yes' : 'No']
        ])}
        ${summary ? `<h3 class="mt">Loan balance (verified payments only)</h3>${kv([
          ['Total payable', fmt(summary.totalPayable)],
          ['Verified payments', fmt(summary.amountPaid)],
          ['Pending amount', fmt(summary.pendingAmount)],
          ['Outstanding balance', fmt(summary.outstanding)],
          ['Next due', summary.nextDue ? fmtDate(summary.nextDue.dueDate) + ' · ' + fmt(summary.nextDue.amount) : 'Fully paid']
        ])}` : ''}
        ${app.kind === 'item' && app.status === 'released' ? `
          <h3 class="mt">Fulfillment</h3>
          <div class="toolbar">
            <select id="delivery-status" aria-label="Delivery status">
              ${['pending', 'preparing', 'out_for_delivery', 'delivered'].map((d) => `<option value="${d}" ${app.deliveryStatus === d ? 'selected' : ''}>${titleCase(d)}</option>`).join('')}
            </select>
            <button class="btn btn--primary btn--sm" type="button" data-action="delivery-update" data-id="${esc(app.id)}">Update delivery</button>
          </div>` : ''}
      </section>

      <section class="card">
        <h2>Documents</h2>
        <div class="stack">
          ${app.documents.map((d) => `<div class="doc-line">${icon('file')}<span class="grow">${esc(d.name)}<span class="tiny block">Submitted ${fmtDate(d.submittedAt)}</span></span>${pill(d.status === 'submitted' ? 'pending' : d.status === 'resubmit' ? 'additional_documents' : d.status, d.status === 'submitted' ? 'Submitted' : d.status === 'resubmit' ? 'Resubmit' : titleCase(d.status))}</div>`).join('')}
        </div>
        ${app.requiredDocuments.length ? `<div class="notice notice--warn"><strong>Requested again:</strong> ${app.requiredDocuments.map(esc).join(', ')}</div>` : ''}
        ${app.adminRemarks ? `<div class="notice"><strong>Admin remarks:</strong> ${esc(app.adminRemarks)}</div>` : ''}
        <h3 class="mt">Status history</h3>
        <ol class="timeline">
          ${app.statusHistory.slice().reverse().map((h) => `<li><span class="dot"></span><div><strong>${esc(APP_STATUS_LABEL[h.status] || titleCase(h.status))}</strong><div class="tiny">${esc(h.actor)} · ${esc(fmtDateTime(h.at))}${h.note ? ' · ' + esc(h.note) : ''}</div></div></li>`).join('')}
        </ol>
      </section>
    </div>

    <section class="card">
      <h2>Decision</h2>
      <p class="small">Actions are validated against the demo status rules and written to the audit log. The borrower sees the change in the mobile app.</p>
      <div class="form-grid">
        <label>Decision note / rejection reason
          <textarea id="decision-note" rows="3" placeholder="Shown to the borrower when appropriate."></textarea>
        </label>
        <label>Required documents (comma separated, for “Request documents”)
          <input id="required-docs" type="text" placeholder="e.g. Proof of income, Proof of address">
        </label>
      </div>
      <div class="row-actions">
        ${can('under_review') ? `<button class="btn btn--ghost" type="button" data-action="app-under_review" data-id="${esc(app.id)}">Mark under review</button>` : ''}
        ${can('additional_documents') ? `<button class="btn btn--ghost" type="button" data-action="app-additional_documents" data-id="${esc(app.id)}">Request documents</button>` : ''}
        ${can('approved') ? `<button class="btn btn--primary" type="button" data-action="app-approved" data-id="${esc(app.id)}">Approve</button>` : ''}
        ${can('rejected') ? `<button class="btn btn--danger" type="button" data-action="app-rejected" data-id="${esc(app.id)}">Reject</button>` : ''}
        ${can('released') ? `<button class="btn btn--primary" type="button" data-action="app-released" data-id="${esc(app.id)}">Release ${app.kind === 'item' ? 'item' : 'funds'} (simulated)</button>` : ''}
        ${!allowed.length ? '<p class="small">This application is closed. No further transitions are allowed.</p>' : ''}
      </div>
    </section>`;
};

/* ---------- Payments ---------- */
views.payments = () => {
  const all = Store.listTransactions();
  const pending = all.filter((t) => t.status === 'pending');
  const verified = all.filter((t) => t.status === 'verified');
  const rejected = all.filter((t) => t.status === 'rejected');
  const released = Store.listApplications({ status: 'released' });
  const overdue = released.filter((a) => (a.schedule || []).some((r) => r.status === 'overdue'));
  const q = state.filters.paySearch.trim().toLowerCase();
  const list = all.filter((t) => {
    const matchQ = !q || [t.id, borrowerName(t.borrowerId), t.applicationId, t.reference].join(' ').toLowerCase().includes(q);
    const matchS = state.filters.payStatus === 'all' || t.status === state.filters.payStatus;
    return matchQ && matchS;
  });
  const outstanding = released.reduce((sum, a) => sum + a.outstanding, 0);
  return `
    ${pageHeader('Payments', 'Simulated payments submitted in the mobile app. Verification is an admin decision.')}
    <div class="stat-grid stat-grid--four">
      <div class="stat"><span class="stat-label">Pending verification</span><span class="stat-value">${pending.length}</span></div>
      <div class="stat"><span class="stat-label">Verified</span><span class="stat-value">${verified.length}</span></div>
      <div class="stat"><span class="stat-label">Rejected</span><span class="stat-value">${rejected.length}</span></div>
      <div class="stat"><span class="stat-label">Outstanding (released loans)</span><span class="stat-value">${fmt(outstanding)}</span></div>
    </div>
    ${overdue.length ? `<div class="card notice notice--warn"><strong>Overdue accounts:</strong> ${overdue.map((a) => `${esc(a.id)} (${esc(borrowerName(a.borrowerId))})`).join(', ')}</div>` : ''}
    <div class="card">
      <div class="toolbar">
        <label class="field-inline grow"><span class="visually-hidden">Search payments</span>
          <input id="pay-search" type="search" placeholder="Search transaction, borrower, application or reference" value="${esc(state.filters.paySearch)}" data-filter="paySearch">
        </label>
        <label class="field-inline"><span class="visually-hidden">Filter payments</span>
          <select id="pay-status" data-filter="payStatus">
            ${['all', 'pending', 'verified', 'rejected'].map((s) => `<option value="${s}" ${state.filters.payStatus === s ? 'selected' : ''}>${s === 'all' ? 'All payment statuses' : titleCase(s)}</option>`).join('')}
          </select>
        </label>
        <span class="small">${list.length} of ${all.length}</span>
      </div>
      ${list.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Transaction</th><th>Borrower</th><th>Application</th><th>Amount</th><th>Channel</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
        <tbody>${list.map((t) => `<tr>
          <td><strong>${esc(t.id)}</strong><div class="tiny">${esc(t.reference)}</div></td>
          <td>${esc(borrowerName(t.borrowerId))}</td>
          <td>${esc(t.applicationId)}</td>
          <td class="money">${fmt(t.amount)}</td>
          <td>${esc(t.channel)}</td>
          <td>${pill(t.status)}</td>
          <td>${fmtDate(t.submittedAt)}</td>
          <td><button class="btn btn--ghost btn--sm" type="button" data-nav="paymentDetail" data-id="${esc(t.id)}">Review</button></td>
        </tr>`).join('')}</tbody></table></div>` : emptyState('No payments match that filter.')}
    </div>`;
};

views.paymentDetail = () => {
  const t = state.transactionId ? Store.listTransactions().find((x) => x.id === state.transactionId) : null;
  if (!t) return `<div class="card"><h2>Payment not found</h2>${backButton('Back to payments', 'payments')}</div>`;
  const app = Store.getApplication(t.applicationId);
  const summary = app ? Store.getLoanSummary(app.id) : null;
  return `
    ${pageHeader(t.id, 'Simulated payment · verification required')}
    <div class="row-actions">${backButton('Payments', 'payments')}</div>
    <div class="grid">
      <section class="card">
        <div class="row-between"><h2>Transaction</h2>${pill(t.status)}</div>
        ${kv([
          ['Transaction ID', esc(t.id)],
          ['Borrower', esc(borrowerName(t.borrowerId)) + ' · ' + esc(t.borrowerId)],
          ['Application', app ? `<button class="linkbtn" type="button" data-nav="applicationDetail" data-id="${esc(app.id)}">${esc(app.id)}</button>` : esc(t.applicationId)],
          ['Amount', fmt(t.amount)],
          ['Channel', esc(t.channel) + ' (simulated)'],
          ['Reference', esc(t.reference)],
          ['Submitted', fmtDateTime(t.submittedAt)],
          ['Verified at', fmtDateTime(t.verifiedAt)],
          ['Note', esc(t.note || '—')]
        ])}
      </section>
      <section class="card">
        <h2>Loan summary</h2>
        ${summary ? kv([
          ['Product', app ? esc(app.productSnapshot.name) : '—'],
          ['Total payable', fmt(summary.totalPayable)],
          ['Verified paid', fmt(summary.amountPaid)],
          ['Pending amount', fmt(summary.pendingAmount)],
          ['Outstanding balance', fmt(summary.outstanding)],
          ['Next due', summary.nextDue ? fmtDate(summary.nextDue.dueDate) + ' · ' + fmt(summary.nextDue.amount) : 'Fully paid'],
          ['Overdue', summary.overdue ? 'Yes' : 'No']
        ]) : '<p class="small">No loan summary.</p>'}
        ${t.status === 'pending' ? `
          <h3 class="mt">Verification</h3>
          <label>Verification note
            <textarea id="payment-note" rows="2" placeholder="e.g. Matches the simulated provider result."></textarea>
          </label>
          <div class="row-actions">
            <button class="btn btn--primary" type="button" data-action="pay-verify" data-id="${esc(t.id)}">Verify payment</button>
            <button class="btn btn--danger" type="button" data-action="pay-reject" data-id="${esc(t.id)}">Reject payment</button>
          </div>
          <p class="small">A payment screenshot is never proof. Only the simulated provider result (or this authorized manual check) changes a payment's status.</p>` : '<p class="small">This payment is final and cannot be edited. Corrections would use a reversal in production.</p>'}
      </section>
    </div>`;
};

/* ---------- Cash products ---------- */
views.cashProducts = () => {
  const products = Store.listCashProducts();
  const apps = Store.listApplications({ kind: 'cash' });
  return `
    ${pageHeader('Cash loan products', 'Active products appear in the mobile marketplace. Deactivated products stay on existing applications.', `<button class="btn btn--primary btn--sm" type="button" data-nav="cashProductForm">${icon('plus')} New product</button>`)}
    <div class="grid">
      ${products.map((p) => `
        <section class="card">
          <div class="row-between"><h2>${esc(p.name)}</h2>${p.active ? pill('active', 'Active') : pill('cancelled', 'Inactive')}</div>
          <p class="tiny">${esc(p.id)} · ${esc(p.code)}</p>
          <p class="small">${esc(p.description)}</p>
          ${kv([
            ['Amount range', fmt(p.minAmount) + ' – ' + fmt(p.maxAmount)],
            ['Terms', p.terms.map((t) => t + ' mo').join(', ')],
            ['Interest (SAMPLE)', p.interestRate.toFixed(2) + '% per month'],
            ['Processing fee (SAMPLE)', p.processingFee.toFixed(2) + '%'],
            ['Applications', String(apps.filter((a) => a.productId === p.id).length)],
            ['Updated', fmtDate(p.updatedAt)]
          ])}
          <div class="row-actions mt">
            <button class="btn btn--ghost btn--sm" type="button" data-nav="cashProductForm" data-id="${esc(p.id)}">Edit</button>
            <button class="btn ${p.active ? 'btn--danger' : 'btn--primary'} btn--sm" type="button" data-action="cash-product-toggle" data-id="${esc(p.id)}">${p.active ? 'Deactivate' : 'Activate'}</button>
          </div>
        </section>`).join('')}
    </div>`;
};

views.cashProductForm = () => {
  const p = state.cashProductId ? Store.listCashProducts().find((x) => x.id === state.cashProductId) : null;
  return `
    ${pageHeader(p ? 'Edit cash product' : 'New cash product', 'SAMPLE pricing only. Existing applications keep their frozen pricing.')}
    <div class="row-actions">${backButton('Cash products', 'cashProducts')}</div>
    <section class="card">
      <form data-form="cash-product" data-id="${p ? esc(p.id) : ''}">
        <div class="form-grid">
          <label>Product name <input name="name" required value="${p ? esc(p.name) : ''}" placeholder="e.g. Salary Loan"></label>
          <label>Display code <input name="code" value="${p ? esc(p.code) : 'SAMPLE CASH LOAN'}"></label>
          <label>Description <input name="description" value="${p ? esc(p.description) : ''}"></label>
          <label>Icon
            <select name="icon">${['wallet', 'cart', 'clock', 'banknote'].map((i) => `<option value="${i}" ${p && p.icon === i ? 'selected' : ''}>${i}</option>`).join('')}</select>
          </label>
          <label>Minimum amount (₱) <input name="minAmount" type="number" min="0" step="any" required value="${p ? p.minAmount : 5000}"></label>
          <label>Maximum amount (₱) <input name="maxAmount" type="number" min="0" step="any" required value="${p ? p.maxAmount : 50000}"></label>
          <label>Amount step (₱) <input name="step" type="number" min="100" step="100" value="${p ? p.step : 1000}"></label>
          <label>Repayment terms (months, comma separated) <input name="terms" value="${p ? p.terms.join(', ') : '3, 6, 9, 12'}" placeholder="3, 6, 9, 12"></label>
          <label>Interest rate (% per month, SAMPLE) <input name="interestRate" type="number" min="0" step="0.01" aria-describedby="cash-cap-help cash-cap-preview" value="${p ? p.interestRate : 2}"></label>
          <label>Processing fee (%, SAMPLE) <input name="processingFee" type="number" min="0" step="0.01" value="${p ? p.processingFee : 1}"></label>
          <label class="check-line"><input name="active" type="checkbox" ${!p || p.active ? 'checked' : ''}> Active in the mobile marketplace</label>
        </div>
        <p class="small" id="cash-cap-help">For eligible cash loans of ₱10,000 or less and up to 4 months, the borrower quote automatically lowers interest and fees to meet the SAMPLE SEC MC 14 limits. Other loans keep the saved product terms.</p>
        <p class="notice notice--warn" id="cash-cap-preview" role="status" hidden></p>
        <div class="row-actions mt">
          <button class="btn btn--primary" type="submit">${p ? 'Save changes' : 'Create product'}</button>
          <button class="btn btn--ghost" type="button" data-nav="cashProducts">Cancel</button>
        </div>
      </form>
    </section>`;
};

/* ---------- Item products ---------- */
views.itemProducts = () => {
  const products = Store.listItemProducts();
  const apps = Store.listApplications({ kind: 'item' });
  return `
    ${pageHeader('Item products', 'Appliances and gadgets for installment. Availability, price and terms come from these records.', `<button class="btn btn--primary btn--sm" type="button" data-nav="itemProductForm">${icon('plus')} New product</button>`)}
    <div class="grid">
      ${products.map((p) => `
        <section class="card">
          <div class="row-between"><h2>${esc(p.name)}</h2>${p.active ? pill('active', 'Active') : pill('cancelled', 'Inactive')}</div>
          <p class="tiny">${esc(p.id)} · ${esc(p.code)}</p>
          ${p.imageData ? `<img class="product-thumb" src="${esc(p.imageData)}" alt="Uploaded image for ${esc(p.name)}">` : '<p class="small">Illustration style: ' + esc(p.art) + ' (drawn by the mobile app)</p>'}
          <p class="small">${esc(p.description)}</p>
          ${kv([
            ['Category', esc(p.category)],
            ['Price', fmt(p.price)],
            ['Stock', p.stock > 0 ? String(p.stock) + ' available' : 'Out of stock'],
            ['Terms', p.terms.map((t) => t + ' mo').join(', ')],
            ['Interest (SAMPLE)', p.interestRate.toFixed(2) + '% per month'],
            ['Processing fee (SAMPLE)', p.processingFee.toFixed(2) + '%'],
            ['Applications', String(apps.filter((a) => a.productId === p.id).length)]
          ])}
          <div class="row-actions mt">
            <button class="btn btn--ghost btn--sm" type="button" data-nav="itemProductForm" data-id="${esc(p.id)}">Edit</button>
            <button class="btn ${p.active ? 'btn--danger' : 'btn--primary'} btn--sm" type="button" data-action="item-product-toggle" data-id="${esc(p.id)}">${p.active ? 'Deactivate' : 'Activate'}</button>
          </div>
        </section>`).join('')}
    </div>`;
};

views.itemProductForm = () => {
  const p = state.itemProductId ? Store.listItemProducts().find((x) => x.id === state.itemProductId) : null;
  const image = state.imageDraft !== undefined ? state.imageDraft : (p ? p.imageData : undefined);
  return `
    ${pageHeader(p ? 'Edit item product' : 'New item product', 'SAMPLE pricing only. Changes reach the mobile marketplace immediately.')}
    <div class="row-actions">${backButton('Item products', 'itemProducts')}</div>
    <section class="card">
      <form data-form="item-product" data-id="${p ? esc(p.id) : ''}">
        <div class="form-grid">
          <label>Product name <input name="name" required value="${p ? esc(p.name) : ''}" placeholder="e.g. Smartphone (128 GB)"></label>
          <label>Display code <input name="code" value="${p ? esc(p.code) : 'SAMPLE ITEM INSTALLMENT'}"></label>
          <label>Category
            <select name="category">${['Gadgets', 'Appliances'].map((c) => `<option ${p && p.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          </label>
          <label>Illustration style
            <select name="art">${['phone', 'laptop', 'fridge', 'tv', 'washer', 'microwave', 'tablet', 'aircon', 'ricecooker'].map((a) => `<option value="${a}" ${p && p.art === a ? 'selected' : ''}>${a}</option>`).join('')}</select>
          </label>
          <label>Description <input name="description" value="${p ? esc(p.description) : ''}"></label>
          <label>Price (₱) <input name="price" type="number" min="0" step="any" required value="${p ? p.price : 20000}"></label>
          <label>Stock available <input name="stock" type="number" min="0" step="1" value="${p ? p.stock : 10}"></label>
          <label>Installment terms (months, comma separated) <input name="terms" value="${p ? p.terms.join(', ') : '6, 12, 18, 24'}"></label>
          <label>Interest rate (% per month, SAMPLE) <input name="interestRate" type="number" min="0" step="0.01" value="${p ? p.interestRate : 2.5}"></label>
          <label>Processing fee (%, SAMPLE) <input name="processingFee" type="number" min="0" step="0.01" value="${p ? p.processingFee : 1}"></label>
          <label class="check-line"><input name="active" type="checkbox" ${!p || p.active ? 'checked' : ''}> Active in the mobile marketplace</label>
        </div>
        <div class="image-field">
          <span class="label-text">Product image (optional, replaces the drawn illustration)</span>
          <div id="image-preview">${image ? `<img class="product-thumb" src="${esc(image)}" alt="Product image preview">` : '<span class="small">No uploaded image.</span>'}</div>
          <input id="item-image" type="file" accept="image/png,image/jpeg,image/webp">
          <button class="btn btn--ghost btn--sm" type="button" data-action="image-clear">Remove image</button>
          <p class="tiny">Demo only: the image is stored in this browser's localStorage (max ~150 KB).</p>
        </div>
        <div class="row-actions mt">
          <button class="btn btn--primary" type="submit">${p ? 'Save changes' : 'Create product'}</button>
          <button class="btn btn--ghost" type="button" data-nav="itemProducts">Cancel</button>
        </div>
      </form>
    </section>`;
};

/* ---------- Notifications ---------- */
views.notifications = () => {
  const list = Store.listNotifications('admin');
  return `
    ${pageHeader('Admin notifications', 'Raised by borrower activity in the mobile app.', `<button class="btn btn--ghost btn--sm" type="button" data-action="notif-read-all">Mark all as read</button>`)}
    <div class="stack">
      ${list.length ? list.map((n) => `
        <article class="card notif ${n.read ? '' : 'notif--unread'}">
          <div class="row-between"><strong>${esc(n.title)}</strong><span class="tiny">${esc(timeAgo(n.createdAt))}${n.read ? '' : ' · unread'}</span></div>
          <p class="small">${esc(n.body)}</p>
          <div class="row-actions">
            ${n.applicationId ? `<button class="btn btn--ghost btn--sm" type="button" data-action="notif-open" data-id="${esc(n.id)}" data-app="${esc(n.applicationId)}">Open ${esc(n.applicationId)}</button>` : ''}
            ${n.borrowerId ? `<button class="btn btn--ghost btn--sm" type="button" data-action="notif-open-borrower" data-id="${esc(n.id)}" data-borrower="${esc(n.borrowerId)}">Open borrower</button>` : ''}
            ${n.read ? '' : `<button class="btn btn--ghost btn--sm" type="button" data-action="notif-read" data-id="${esc(n.id)}">Mark read</button>`}
          </div>
        </article>`).join('') : emptyState('No admin notifications yet.')}
    </div>`;
};

/* ---------- Audit log ---------- */
views.audit = () => {
  const q = state.filters.auditSearch.trim().toLowerCase();
  const all = Store.listAuditLog();
  const list = all.filter((a) => !q || [a.id, a.actor, a.action, a.entityId, a.details].join(' ').toLowerCase().includes(q));
  return `
    ${pageHeader('Audit log', 'Every borrower and admin action recorded by the shared demo store.')}
    <div class="card">
      <div class="toolbar">
        <label class="field-inline grow"><span class="visually-hidden">Search audit log</span>
          <input id="audit-search" type="search" placeholder="Search actor, action, record or details" value="${esc(state.filters.auditSearch)}" data-filter="auditSearch">
        </label>
        <span class="small">${list.length} of ${all.length}</span>
      </div>
      ${list.length ? `<div class="table-wrap"><table>
        <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Record</th><th>Details</th></tr></thead>
        <tbody>${list.map((a) => `<tr><td class="nowrap">${fmtDateTime(a.at)}</td><td>${esc(a.actor)}</td><td><code>${esc(a.action)}</code></td><td>${esc(a.entityType)} · ${esc(a.entityId)}</td><td>${esc(a.details)}</td></tr>`).join('')}</tbody>
      </table></div>` : emptyState('No audit entries match.')}
    </div>`;
};

/* ---------- More ---------- */
views.more = () => `
  ${pageHeader('More', 'Secondary admin areas. Reports use the shared records; the rest are admin-only demo modules.')}
  <div class="grid">
    <section class="card"><h2>Reports</h2><p class="small">CSV exports generated from the shared applications, payments and borrowers.</p><button class="btn btn--primary" type="button" data-nav="reports">Open reports</button></section>
    <section class="card"><h2>Complaints</h2><p class="small">Admin-only demo queue: acknowledge, suspend or resolve.</p><button class="btn btn--ghost" type="button" data-nav="complaints">Open complaints</button></section>
    <section class="card"><h2>Privacy</h2><p class="small">Data-subject request and breach clock (demo).</p><button class="btn btn--ghost" type="button" data-nav="privacy">Open privacy</button></section>
    <section class="card"><h2>Entity / license</h2><p class="small">SAMPLE entity, SEC registration and license display.</p><button class="btn btn--ghost" type="button" data-nav="entity">Open entity</button></section>
    <section class="card"><h2>Pricing overview</h2><p class="small">SAMPLE rates currently configured on both product types.</p><button class="btn btn--ghost" type="button" data-nav="pricing">Open pricing</button></section>
    <section class="card"><h2>Demo launcher</h2><p class="small">The original launcher with run instructions and module overview.</p><a class="btn btn--ghost" href="launcher.html">Open launcher</a></section>
  </div>`;

views.reports = () => {
  const reports = [
    { id: 'REP-001', name: 'Applications by status', hint: 'Every application with borrower, product, amount, term and status.' },
    { id: 'REP-002', name: 'Payments ledger', hint: 'Every simulated payment with channel, reference and status.' },
    { id: 'REP-003', name: 'Borrower registry', hint: 'Registered borrowers with contact, KYC and account status.' },
    { id: 'REP-004', name: 'Outstanding balances', hint: 'Released loans with total payable, verified paid and outstanding.' }
  ];
  return `
    ${pageHeader('Reports', 'CSV files are generated in your browser from the shared SAMPLE records.')}
    <div class="row-actions">${backButton('More', 'more')}</div>
    <div class="grid">
      ${reports.map((r) => `<section class="card"><div class="row-between"><h2>${esc(r.name)}</h2><span class="tiny">${esc(r.id)}</span></div><p class="small">${esc(r.hint)}</p><button class="btn btn--primary btn--block" type="button" data-action="download-report" data-id="${esc(r.id)}">Download CSV</button></section>`).join('')}
    </div>`;
};

views.complaints = () => `
  ${pageHeader('Complaints', 'Admin-only demo queue (not part of the mobile borrower app).')}
  <div class="row-actions">${backButton('More', 'more')}</div>
  <div class="stack">
    ${complaints.map((c) => `<section class="card"><div class="row-between"><h2>${esc(c.id)}</h2>${pill(c.status)}</div><p class="small">${esc(c.borrower)} · ${esc(c.subject)} · filed ${esc(c.date)}</p>
      <div class="row-actions"><button class="btn btn--ghost btn--sm" type="button" data-action="complaint-ack" data-id="${esc(c.id)}">Acknowledge</button><button class="btn btn--ghost btn--sm" type="button" data-action="complaint-suspend" data-id="${esc(c.id)}">Suspend charges</button><button class="btn btn--primary btn--sm" type="button" data-action="complaint-resolve" data-id="${esc(c.id)}">Resolve</button></div></section>`).join('')}
  </div>`;

views.privacy = () => `
  ${pageHeader('Privacy', 'Data-subject request and breach-response steps (demo).')}
  <div class="row-actions">${backButton('More', 'more')}</div>
  <div class="grid">
    <section class="card"><h2>Data-subject request</h2>${kv([['Request', 'Data access — Maria Dela Cruz'], ['Received', '13 May 2026'], ['SLA (placeholder)', '15 days, pending counsel'], ['Status', pill('resolved')]])}</section>
    <section class="card"><h2>Breach incident (demo)</h2>${kv([['Clock', '72 hours to notify'], ['Status', 'Tabletop exercise only'], ['Template', 'Available on request']])}<p class="small">Nothing real is involved. This is a demonstration placeholder.</p></section>
  </div>`;

views.entity = () => `
  ${pageHeader('Entity / license', 'SAMPLE values for display only.')}
  <div class="row-actions">${backButton('More', 'more')}</div>
  <section class="card">${kv([['Entity', 'Philippine Lending Marketplace Inc. (SAMPLE)'], ['SEC registration', 'CS20260001 (SAMPLE)'], ['Valid to', '31 Dec 2028'], ['Jurisdiction', 'Philippines'], ['License display', 'Shown in the borrower app footer and disclosures']])}</section>`;

views.pricing = () => {
  const cash = Store.listCashProducts();
  const items = Store.listItemProducts();
  return `
    ${pageHeader('Pricing overview', 'SAMPLE rates configured on the product records. Production pricing is gated on counsel decisions.')}
    <div class="row-actions">${backButton('More', 'more')}</div>
    <section class="card"><h2>Cash loan products</h2><div class="table-wrap"><table><thead><tr><th>ID</th><th>Product</th><th>Interest / month</th><th>Processing fee</th><th>Status</th></tr></thead><tbody>
      ${cash.map((p) => `<tr><td>${esc(p.id)}</td><td>${esc(p.name)}</td><td>${p.interestRate.toFixed(2)}%</td><td>${p.processingFee.toFixed(2)}%</td><td>${p.active ? 'Active' : 'Inactive'}</td></tr>`).join('')}
    </tbody></table></div></section>
    <section class="card"><h2>Item products</h2><div class="table-wrap"><table><thead><tr><th>ID</th><th>Product</th><th>Interest / month</th><th>Processing fee</th><th>Status</th></tr></thead><tbody>
      ${items.map((p) => `<tr><td>${esc(p.id)}</td><td>${esc(p.name)}</td><td>${p.interestRate.toFixed(2)}%</td><td>${p.processingFee.toFixed(2)}%</td><td>${p.active ? 'Active' : 'Inactive'}</td></tr>`).join('')}
    </tbody></table></div></section>`;
};

/* ------------------------------------------------------------------ */
/* Admin-only demo lists (not shared with the mobile app)              */
/* ------------------------------------------------------------------ */
let complaints = [
  { id: 'COMP-001', borrower: 'Maria Dela Cruz', subject: 'Delayed disbursement', status: 'open', date: '2026-05-12' },
  { id: 'COMP-002', borrower: 'Juan Dela Cruz', subject: 'Incorrect fee', status: 'suspended', date: '2026-05-08' },
  { id: 'COMP-003', borrower: 'Maria Santos', subject: 'Duplicate charge', status: 'resolved', date: '2026-05-01' }
];

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */
function render() {
  const builder = views[state.view] || views.dashboard;
  const app = document.getElementById('app');
  app.innerHTML = builder();
  const cashForm = app.querySelector('form[data-form="cash-product"]');
  if (cashForm) updateCashCapPreview(cashForm);
  renderNav();
  const rev = Store.getState().meta.revision;
  const revEl = document.getElementById('data-rev');
  if (revEl) revEl.textContent = 'revision ' + rev + ' · ' + new Date().toLocaleTimeString();
}

/* ------------------------------------------------------------------ */
/* CSV reports                                                         */
/* ------------------------------------------------------------------ */
function csvCell(v) {
  const s = String(v === undefined || v === null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function downloadReport(id) {
  let rows = [];
  if (id === 'REP-001') {
    rows.push(['application_id', 'kind', 'borrower_id', 'borrower', 'product', 'amount', 'term_months', 'status', 'created']);
    Store.listApplications().forEach((a) => rows.push([a.id, a.kind, a.borrowerId, borrowerName(a.borrowerId), a.productSnapshot.name, a.amount, a.termMonths, a.status, a.createdAt]));
  } else if (id === 'REP-002') {
    rows.push(['transaction_id', 'borrower_id', 'borrower', 'application_id', 'amount', 'channel', 'reference', 'status', 'submitted', 'verified']);
    Store.listTransactions().forEach((t) => rows.push([t.id, t.borrowerId, borrowerName(t.borrowerId), t.applicationId, t.amount, t.channel, t.reference, t.status, t.submittedAt, t.verifiedAt || '']));
  } else if (id === 'REP-003') {
    rows.push(['borrower_id', 'name', 'email', 'phone', 'status', 'kyc_status', 'registered']);
    Store.listBorrowers().forEach((b) => rows.push([b.id, b.name, b.email, b.phone, b.status, b.kycStatus, b.registeredAt]));
  } else if (id === 'REP-004') {
    rows.push(['application_id', 'borrower', 'product', 'total_payable', 'verified_paid', 'outstanding', 'next_due']);
    Store.listApplications({ status: 'released' }).forEach((a) => {
      const s = Store.getLoanSummary(a.id);
      rows.push([a.id, borrowerName(a.borrowerId), a.productSnapshot.name, s.totalPayable, s.amountPaid, s.outstanding, s.nextDue ? s.nextDue.dueDate : '']);
    });
  }
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = id.toLowerCase() + '-sample-report.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast('CSV downloaded from the shared SAMPLE records.', 'good');
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */
function decisionNote() {
  const el = document.getElementById('decision-note');
  return el ? el.value.trim() : '';
}
function requiredDocs() {
  const el = document.getElementById('required-docs');
  return el ? el.value.split(',').map((s) => s.trim()).filter(Boolean) : [];
}

function handleAction(action, id) {
  switch (action) {
    case 'dash-sort':
      if (state.dash.sort === id) {
        state.dash.dir = state.dash.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.dash.sort = id;
        state.dash.dir = id === 'date' ? 'desc' : 'asc';
      }
      render();
      return;
    case 'dash-show-all':
      state.dash.showAll = !state.dash.showAll;
      render();
      return;
    case 'reset-demo':
      resetDemoData();
      return;
    case 'borrower-active':
      run(() => Store.setBorrowerStatus(id, 'active'), 'Borrower account activated.');
      return;
    case 'borrower-suspended':
      run(() => Store.setBorrowerStatus(id, 'suspended'), 'Borrower account suspended.');
      return;
    case 'borrower-flagged':
      run(() => Store.setBorrowerStatus(id, 'flagged'), 'Borrower account flagged.');
      return;
    case 'kyc-verified':
      run(() => Store.setBorrowerKyc(id, 'verified'), 'KYC marked verified.');
      return;
    case 'kyc-rejected':
      run(() => Store.setBorrowerKyc(id, 'rejected'), 'KYC marked rejected.');
      return;
    case 'app-under_review':
      run(() => Store.setApplicationStatus(id, 'under_review', { note: decisionNote() || 'Review started.' }), 'Application moved to under review.');
      return;
    case 'app-additional_documents': {
      const docs = requiredDocs();
      if (!docs.length) { toast('List at least one required document (comma separated).', 'bad'); return; }
      run(() => Store.setApplicationStatus(id, 'additional_documents', { requiredDocuments: docs, note: decisionNote() || 'Additional documents requested.' }), 'Documents requested. The borrower sees the requirement.');
      return;
    }
    case 'app-approved':
      run(() => Store.setApplicationStatus(id, 'approved', { remarks: decisionNote() || 'Approved on SAMPLE terms.', note: 'Approved (SAMPLE).' }), 'Application approved.');
      return;
    case 'app-rejected': {
      const note = decisionNote();
      if (!note) { toast('A rejection reason is required.', 'bad'); return; }
      run(() => Store.setApplicationStatus(id, 'rejected', { remarks: note, note: note }), 'Application rejected.');
      return;
    }
    case 'app-released':
      run(() => Store.setApplicationStatus(id, 'released', { note: decisionNote() || 'Released (simulated).' }), 'Released (simulated). The borrower can now see the loan and pay.');
      return;
    case 'delivery-update': {
      const sel = document.getElementById('delivery-status');
      if (!sel) return;
      run(() => Store.setDeliveryStatus(id, sel.value), 'Delivery status updated.');
      return;
    }
    case 'pay-verify': {
      const note = document.getElementById('payment-note');
      run(() => Store.verifyPayment(id, note ? note.value.trim() : ''), 'Payment verified and balance recalculated.');
      return;
    }
    case 'pay-reject': {
      const note = document.getElementById('payment-note');
      run(() => Store.rejectPayment(id, note ? note.value.trim() : ''), 'Payment rejected.');
      return;
    }
    case 'cash-product-toggle': {
      const p = Store.listCashProducts().find((x) => x.id === id);
      if (!p) return;
      run(() => Store.setCashProductActive(id, !p.active), p.active ? 'Product deactivated (hidden from new applications).' : 'Product activated.');
      return;
    }
    case 'item-product-toggle': {
      const p = Store.listItemProducts().find((x) => x.id === id);
      if (!p) return;
      run(() => Store.setItemProductActive(id, !p.active), p.active ? 'Product deactivated (hidden from the marketplace).' : 'Product activated.');
      return;
    }
    case 'image-clear': {
      state.imageDraft = null;
      const preview = document.getElementById('image-preview');
      if (preview) preview.innerHTML = '<span class="small">No uploaded image.</span>';
      return;
    }
    case 'notif-read':
      run(() => Store.markNotificationRead(id));
      return;
    case 'notif-read-all':
      run(() => Store.markAllNotificationsRead('admin'), 'All admin notifications marked read.');
      return;
    case 'notif-open': {
      const el = document.querySelector(`[data-action="notif-open"][data-id="${id}"]`);
      const appId = el ? el.dataset.app : null;
      Store.markNotificationRead(id);
      if (appId) navigate('applicationDetail', { applicationId: appId });
      return;
    }
    case 'notif-open-borrower': {
      const el = document.querySelector(`[data-action="notif-open-borrower"][data-id="${id}"]`);
      const borrowerId = el ? el.dataset.borrower : null;
      Store.markNotificationRead(id);
      if (borrowerId) navigate('borrowerDetail', { borrowerId });
      return;
    }
    case 'download-report':
      downloadReport(id);
      return;
    case 'complaint-ack': {
      const c = complaints.find((x) => x.id === id);
      if (c) c.status = 'acknowledged';
      render(); toast(id + ' acknowledged.', 'good'); return;
    }
    case 'complaint-suspend': {
      const c = complaints.find((x) => x.id === id);
      if (c) c.status = 'suspended';
      render(); toast(id + ' charges suspended.', 'good'); return;
    }
    case 'complaint-resolve': {
      const c = complaints.find((x) => x.id === id);
      if (c) c.status = 'resolved';
      render(); toast(id + ' resolved.', 'good'); return;
    }
    default:
      return;
  }
}

/* ------------------------------------------------------------------ */
/* Form handling                                                       */
/* ------------------------------------------------------------------ */
function updateCashCapPreview(form) {
  const notice = form.querySelector('#cash-cap-preview');
  const field = (name) => form.elements.namedItem(name).value;
  const min = Number(field('minAmount'));
  const max = Number(field('maxAmount'));
  const rate = Number(field('interestRate'));
  const fee = Number(field('processingFee'));
  const months = field('terms').split(',').map((term) => Number(term.trim()))
    .filter((term) => Number.isInteger(term) && term > 0 && term <= 4).sort((a, b) => a - b)[0];
  const amount = Math.max(min, Math.min(max, 10000));
  if (!Number.isFinite(amount) || amount <= 0 || min > max || amount > 10000 ||
      !months || !Number.isFinite(rate) || rate < 0 || !Number.isFinite(fee) || fee < 0) {
    notice.hidden = true;
    notice.textContent = '';
    return;
  }
  const preview = Store.quote(amount, months, rate, fee, 'cash');
  notice.hidden = preview.adjustments.length === 0;
  notice.textContent = preview.adjustments.length
    ? `Covered SAMPLE preview (${fmt(amount)}, ${months} months): saved ${rate.toFixed(2)}%/mo + ${fee.toFixed(2)}% fee; borrower sees ${preview.ratePct.toFixed(2)}%/mo + ${preview.feePct.toFixed(2)}% fee. ${preview.adjustments.join(' ')} Saved product terms are not changed.`
    : '';
}

function handleForm(form) {
  switch (form.dataset.form) {
    case 'cash-product': {
      const fd = new FormData(form);
      const input = {
        id: form.dataset.id || undefined,
        name: fd.get('name'),
        code: fd.get('code'),
        description: fd.get('description'),
        icon: fd.get('icon'),
        minAmount: fd.get('minAmount'),
        maxAmount: fd.get('maxAmount'),
        step: fd.get('step'),
        terms: String(fd.get('terms') || '').split(',').map((s) => Number(s.trim())).filter(Boolean),
        interestRate: fd.get('interestRate'),
        processingFee: fd.get('processingFee'),
        active: fd.get('active') === 'on'
      };
      const saved = run(() => Store.saveCashProduct(input), 'Cash loan product saved.');
      if (saved) navigate('cashProducts');
      return;
    }
    case 'item-product': {
      const fd = new FormData(form);
      const input = {
        id: form.dataset.id || undefined,
        name: fd.get('name'),
        code: fd.get('code'),
        category: fd.get('category'),
        art: fd.get('art'),
        description: fd.get('description'),
        price: fd.get('price'),
        stock: fd.get('stock'),
        terms: String(fd.get('terms') || '').split(',').map((s) => Number(s.trim())).filter(Boolean),
        interestRate: fd.get('interestRate'),
        processingFee: fd.get('processingFee'),
        active: fd.get('active') === 'on',
        imageData: state.imageDraft !== undefined ? state.imageDraft : undefined
      };
      const saved = run(() => Store.saveItemProduct(input), 'Item product saved.');
      if (saved) navigate('itemProducts');
      return;
    }
    default:
      return;
  }
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */
document.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    const extra = {};
    if (nav.dataset.id) {
      if (nav.dataset.nav === 'borrowerDetail') extra.borrowerId = nav.dataset.id;
      else if (nav.dataset.nav === 'applicationDetail') extra.applicationId = nav.dataset.id;
      else if (nav.dataset.nav === 'paymentDetail') extra.transactionId = nav.dataset.id;
      else if (nav.dataset.nav === 'cashProductForm') extra.cashProductId = nav.dataset.id;
      else if (nav.dataset.nav === 'itemProductForm') extra.itemProductId = nav.dataset.id;
    }
    if (nav.dataset.nav === 'cashProductForm' && !nav.dataset.id) extra.cashProductId = null;
    if (nav.dataset.nav === 'itemProductForm' && !nav.dataset.id) { extra.itemProductId = null; extra.imageDraft = undefined; }
    if (nav.dataset.nav === 'itemProductForm' && nav.dataset.id) { extra.itemProductId = nav.dataset.id; extra.imageDraft = undefined; }
    navigate(nav.dataset.nav, extra);
    return;
  }
  const act = event.target.closest('[data-action]');
  if (act && !act.disabled) handleAction(act.dataset.action, act.dataset.id);
});

document.addEventListener('submit', (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  handleForm(form);
});

document.addEventListener('input', (event) => {
  const cashForm = event.target.closest('form[data-form="cash-product"]');
  if (cashForm) {
    const notice = cashForm.querySelector('#cash-cap-preview');
    notice.hidden = true;
    notice.textContent = '';
    return;
  }
  const dashFilter = event.target.closest('[data-dash-filter]');
  if (dashFilter && dashFilter.tagName === 'INPUT') {
    state.dash[dashFilter.dataset.dashFilter] = dashFilter.value;
    state.dash.showAll = false;
    renderKeepFocus();
    return;
  }
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    state.filters[filter.dataset.filter] = filter.value;
    renderKeepFocus();
  }
});

document.addEventListener('change', (event) => {
  const cashForm = event.target.closest('form[data-form="cash-product"]');
  if (cashForm) { updateCashCapPreview(cashForm); return; }
  const dashSelect = event.target.closest('select[data-dash-filter]');
  if (dashSelect) {
    state.dash[dashSelect.dataset.dashFilter] = dashSelect.value;
    state.dash.showAll = false;
    render();
    return;
  }
  const filter = event.target.closest('select[data-filter]');
  if (filter) {
    state.filters[filter.dataset.filter] = filter.value;
    render();
    return;
  }
  if (event.target.id === 'item-image') {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Use a PNG, JPEG or WebP image.', 'bad'); event.target.value = ''; return; }
    if (file.size > 150 * 1024) { toast('Image is too large for the demo (max 150 KB).', 'bad'); event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.imageDraft = String(reader.result);
      const preview = document.getElementById('image-preview');
      if (preview) preview.innerHTML = `<img class="product-thumb" src="${state.imageDraft}" alt="Product image preview">`;
      toast('Image loaded. Save the product to apply it.', 'good');
    };
    reader.readAsDataURL(file);
  }
});

function resetDemoData() {
  if (!window.confirm('Reset all shared demo data to the original sample dataset? This affects both the admin portal and the mobile borrower demo.')) return;
  Store.reset();
  toast('Demo data reset to the original sample dataset.', 'good');
  navigate('dashboard');
}

document.getElementById('reset-demo').addEventListener('click', resetDemoData);

/* Hover tooltips for the SVG charts (delegated, survives re-renders). */
document.addEventListener('mouseover', (event) => {
  const hit = event.target.closest && event.target.closest('.chart-hit');
  if (!hit) return;
  const wrap = hit.closest('.chart-wrap');
  const tip = wrap && wrap.querySelector('.chart-tip');
  if (!tip) return;
  const wr = wrap.getBoundingClientRect();
  const r = hit.getBoundingClientRect();
  tip.textContent = hit.dataset.tip || '';
  tip.style.left = (r.left - wr.left + r.width / 2) + 'px';
  tip.style.top = (r.top - wr.top) + 'px';
  tip.hidden = false;
});
document.addEventListener('mouseout', (event) => {
  const hit = event.target.closest && event.target.closest('.chart-hit');
  if (!hit) return;
  const wrap = hit.closest('.chart-wrap');
  const tip = wrap && wrap.querySelector('.chart-tip');
  if (tip) tip.hidden = true;
});

const SIDEBAR_KEY = 'adminPortal.sidebar';
const MENU_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
const CLOSE_ICON = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

function navIsMobile() {
  return window.matchMedia('(max-width: 767px)').matches;
}

function setSidebarCollapsed(collapsed, persist = true) {
  const shell = document.getElementById('shell');
  const toggle = document.getElementById('sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  if (navIsMobile()) {
    sidebar.classList.toggle('is-open', !collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', collapsed ? 'Open navigation' : 'Close navigation');
    toggle.innerHTML = collapsed ? MENU_ICON : CLOSE_ICON;
    return;
  }
  toggle.innerHTML = MENU_ICON;
  shell.classList.toggle('is-collapsed', collapsed);
  toggle.setAttribute('aria-expanded', String(!collapsed));
  toggle.setAttribute('aria-label', collapsed ? 'Expand navigation' : 'Collapse navigation');
  if (persist) {
    try { localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'expanded'); } catch (e) { /* storage unavailable */ }
  }
  renderNav();
}

function navIsCollapsed() {
  if (navIsMobile()) return !document.querySelector('.sidebar').classList.contains('is-open');
  return document.getElementById('shell').classList.contains('is-collapsed');
}

document.getElementById('sidebar-toggle').addEventListener('click', () => {
  setSidebarCollapsed(!navIsCollapsed());
});

function syncNavMode() {
  if (navIsMobile()) {
    setSidebarCollapsed(true, false);
  } else {
    let saved = 'expanded';
    try { saved = localStorage.getItem(SIDEBAR_KEY) || 'expanded'; } catch (e) { /* storage unavailable */ }
    setSidebarCollapsed(saved === 'collapsed', false);
  }
}
try { window.matchMedia('(max-width: 767px)').addEventListener('change', syncNavMode); } catch (e) { /* older browser */ }
syncNavMode();

function routeFromHash() {
  const view = location.hash.replace(/^#/, '') || 'dashboard';
  if (typeof views[view] === 'function') state.view = view;
  render();
}
window.addEventListener('hashchange', routeFromHash);

/* Live synchronization: borrower actions in another tab update this portal. */
Store.subscribe(() => {
  const active = document.activeElement;
  const typing = active && document.getElementById('app').contains(active) && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
  const unread = Store.unreadCount('admin');
  if (lastAdminUnread !== null && unread > lastAdminUnread) {
    toast(unread - lastAdminUnread + ' new admin notification' + (unread - lastAdminUnread > 1 ? 's' : '') + '.', 'info');
  }
  lastAdminUnread = unread;
  if (typing) return; // do not wipe what the admin is typing
  render();
});
lastAdminUnread = Store.unreadCount('admin');

render();
