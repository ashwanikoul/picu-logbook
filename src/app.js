// PICU Logbook — Main Application Controller (Zero-dependency ES Module PWA)

import {
  GROUPS,
  CATEGORIES,
  CATEGORY_MAP,
  ICONS,
  getCategory,
  buildSampleEntries
} from './schema.js';
import {
  getAllEntries,
  saveEntry,
  deleteEntry,
  putEntriesRaw,
  clearSampleEntries,
  clearAllEntries,
  getProfile,
  saveProfile,
  getSyncConfig,
  saveSyncConfig,
  getSettings,
  saveSettings,
  getStorageStats
} from './db.js';
import {
  isGoogleConnected,
  signInGoogle,
  signOutGoogle,
  syncWithGoogleDrive,
  saveToICloudDrive,
  importAndMergeFromFile,
  connectCloudKit,
  syncWithCloudKit,
  maybeAutoSync,
  supportsFileSystemAccess,
  hasLinkedICloudFile,
  isAndroidApp
} from './sync.js';
import {
  exportCategoryCSV,
  exportAllCSV,
  exportFullJSON,
  printPortfolioReport
} from './export.js';

// ================= UI ICONS =================
const UI_ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  cloud: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  printer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>`,
  heartPulse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/></svg>`
};

// ================= APP STATE =================
const state = {
  tab: 'home', // 'home' | 'logbook' | 'portfolio' | 'account'
  entries: [],
  profile: null,
  syncConfig: null,
  settings: null,
  storageStats: { count: 0, jsonBytes: 0 },
  storagePersisted: false,
  syncing: false,
  proceduresExpanded: true,
  // Logbook filters
  search: '',
  filterGroup: 'all',
  filterCategory: 'all',
  filterShift: 'all',
  // Portfolio range
  portfolioRange: 'all', // 'all' | '30d' | '90d' | '365d'
  // Active modal
  modal: null // null | { type: 'picker' } | { type: 'form', categoryId, entry?, draft } | { type: 'detail', entry }
};

// ================= HELPERS =================

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function detectCurrentShift() {
  const h = new Date().getHours();
  return h >= 8 && h < 20 ? 'Day' : 'Night';
}

function formatDateDisplay(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  const dt = new Date(Number(y), Number(m) - 1, Number(d));
  const today = getTodayISO();
  if (iso === today) return 'Today';
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (iso === yest.toISOString().slice(0, 10)) return 'Yesterday';
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTimeAgo(iso) {
  if (!iso) return 'Never';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function showToast(message, type = 'default') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

function applyTheme() {
  const pref = state.settings?.theme || 'auto';
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = pref === 'dark' || (pref === 'auto' && prefersDark);
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
}

function isDarkMode() {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

// ================= DATA REFRESH =================

async function reloadAll() {
  const [entries, profile, syncConfig, settings, storageStats] = await Promise.all([
    getAllEntries({ includeDeleted: false }),
    getProfile(),
    getSyncConfig(),
    getSettings(),
    getStorageStats()
  ]);
  state.entries = entries;
  state.profile = profile;
  state.syncConfig = syncConfig;
  state.settings = settings;
  state.storageStats = storageStats;
  applyTheme();
  render();
}

function getSyncPillInfo() {
  const cfg = state.syncConfig || {};
  if (state.syncing) return { label: 'Syncing...', dotClass: 'dirty' };
  if (cfg.storageMode === 'google_drive') {
    const active = isGoogleConnected();
    return {
      label: active ? (cfg.dirty ? 'Drive · Pending' : 'Google Drive') : 'Drive · Reconnect',
      dotClass: active && !cfg.dirty ? '' : 'dirty'
    };
  }
  if (cfg.storageMode === 'icloud_cloudkit') {
    return {
      label: cfg.dirty ? 'iCloud · Pending' : 'iCloud Sync',
      dotClass: cfg.dirty ? 'dirty' : ''
    };
  }
  if (cfg.storageMode === 'icloud_drive') {
    return {
      label: cfg.dirty ? 'iCloud Drive · Unsaved' : 'iCloud Drive',
      dotClass: cfg.dirty ? 'dirty' : ''
    };
  }
  return { label: 'Local Only', dotClass: 'local' };
}

// ================= RENDERING: SHELL =================

function render() {
  const app = document.getElementById('app');
  if (!app) return;

  const syncPill = getSyncPillInfo();
  const dark = isDarkMode();

  const navItems = [
    { id: 'home', label: 'Today', icon: UI_ICONS.home },
    { id: 'logbook', label: 'Logbook', icon: UI_ICONS.list },
    { id: 'portfolio', label: 'Portfolio', icon: UI_ICONS.chart },
    { id: 'account', label: 'Sync & Account', shortLabel: 'Sync', icon: UI_ICONS.cloud }
  ];

  let viewHtml = '';
  if (state.tab === 'home') viewHtml = renderHome();
  else if (state.tab === 'logbook') viewHtml = renderLogbook();
  else if (state.tab === 'portfolio') viewHtml = renderPortfolio();
  else if (state.tab === 'account') viewHtml = renderAccount();

  app.innerHTML = `
    <aside class="sidebar" aria-label="Primary Navigation">
      <div class="sidebar-brand">
        <div class="brand-mark">${UI_ICONS.heartPulse}</div>
        <div>
          <div class="brand-title">PICU Logbook</div>
          <div class="brand-sub">${esc(state.profile?.unit || 'Pediatric Intensive Care')}</div>
        </div>
      </div>
      <button class="side-cta" data-action="open-picker">
        ${UI_ICONS.plus} Quick Log Entry
      </button>
      <nav class="sidebar-nav">
        ${navItems.map((n) => `
          <button class="side-btn ${state.tab === n.id ? 'active' : ''}" data-nav="${n.id}">
            ${n.icon}
            <span>${n.label}</span>
          </button>
        `).join('')}
      </nav>
      <div class="sidebar-footer">
        <button class="side-btn" data-action="toggle-theme">
          ${dark ? UI_ICONS.sun : UI_ICONS.moon}
          <span>${dark ? 'Day Mode' : 'Night Shift Mode'}</span>
        </button>
      </div>
    </aside>

    <div class="app-body">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand-mini">
            <div class="brand-mark">${UI_ICONS.heartPulse}</div>
            <div>
              <div class="brand-title">PICU Logbook</div>
              <div class="brand-sub">${esc(state.profile?.name ? `${state.profile.name} · ${state.profile.role}` : 'Daily Clinical Portfolio')}</div>
            </div>
          </div>
          <div class="topbar-actions">
            <button class="sync-pill" data-action="quick-sync" title="Sync status & account settings">
              <span class="sync-dot ${syncPill.dotClass}"></span>
              <span>${esc(syncPill.label)}</span>
            </button>
            <button class="icon-btn" data-action="toggle-theme" title="Toggle Night Shift Dark Mode" aria-label="Toggle theme">
              ${dark ? UI_ICONS.sun : UI_ICONS.moon}
            </button>
          </div>
        </div>
      </header>

      <main class="main-content">
        ${viewHtml}
      </main>
    </div>

    <nav class="bottom-nav" aria-label="Mobile Navigation">
      <button class="nav-item ${state.tab === 'home' ? 'active' : ''}" data-nav="home">
        ${UI_ICONS.home}<span>Today</span>
      </button>
      <button class="nav-item ${state.tab === 'logbook' ? 'active' : ''}" data-nav="logbook">
        ${UI_ICONS.list}<span>Logbook</span>
      </button>
      <button class="nav-fab" data-action="open-picker" aria-label="Quick Log Entry">
        ${UI_ICONS.plus}
      </button>
      <button class="nav-item ${state.tab === 'portfolio' ? 'active' : ''}" data-nav="portfolio">
        ${UI_ICONS.chart}<span>Portfolio</span>
      </button>
      <button class="nav-item ${state.tab === 'account' ? 'active' : ''}" data-nav="account">
        ${UI_ICONS.cloud}<span>Sync</span>
      </button>
    </nav>
  `;

  renderModal();
}

// ================= RENDERING: HOME / DAILY LOGGING =================

function renderHome() {
  const today = getTodayISO();
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekIso = weekAgo.toISOString().slice(0, 10);

  const todayCount = state.entries.filter((e) => e.date === today).length;
  const weekCount = state.entries.filter((e) => e.date >= weekIso).length;
  const procCount = state.entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'procedures').length;
  const cpdMins = state.entries
    .filter((e) => e.category === 'academics' || e.category === 'research')
    .reduce((sum, e) => sum + (Number(e.data?.timeSpentMinutes) || 0), 0);

  const shift = detectCurrentShift();
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const clinicianName = state.profile?.name ? `, ${state.profile.name.split(' ')[0]}` : '';

  const counts = {};
  for (const e of state.entries) {
    counts[e.category] = (counts[e.category] || 0) + 1;
  }

  const hasSamples = state.entries.some((e) => e.isSample);
  const recent = state.entries.slice(0, 6);

  const renderTile = (cat) => `
    <button class="quick-tile" data-quick-add="${cat.id}">
      <div class="tile-icon" style="background:${cat.softBg};color:${cat.color}">
        ${ICONS[cat.icon] || ''}
      </div>
      <div class="tile-meta">
        <div class="tile-name">${esc(cat.shortName)}</div>
        <div class="tile-count">${counts[cat.id] || 0} logged</div>
      </div>
      <span class="tile-plus">+</span>
    </button>
  `;

  return `
    <section class="hero-card">
      <div class="hero-top">
        <div>
          <h1 class="hero-greeting">${greet}${esc(clinicianName)}</h1>
          <p class="hero-sub">Tap any procedure, case, or learning tile below to log in seconds.</p>
        </div>
        <div class="shift-badge">
          ${shift === 'Day' ? '☀ Day Shift' : '☾ Night Shift'}
        </div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat">
          <div class="hero-stat-num">${todayCount}</div>
          <div class="hero-stat-lbl">Today</div>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-num">${weekCount}</div>
          <div class="hero-stat-lbl">7 Days</div>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-num">${procCount}</div>
          <div class="hero-stat-lbl">Procedures</div>
        </div>
        <div class="hero-stat">
          <div class="hero-stat-num">${(cpdMins / 60).toFixed(1)}h</div>
          <div class="hero-stat-lbl">CPD & QI</div>
        </div>
      </div>
    </section>

    ${state.entries.length === 0 ? `
      <div class="info-banner">
        <div>
          <strong>Welcome to PICU Logbook</strong> — all 13 Notion template databases are ready offline. Want to preview with sample pediatric ICU entries?
        </div>
        <button class="btn btn-primary btn-sm" data-action="load-samples">Load Sample Cases</button>
      </div>
    ` : ''}

    ${hasSamples ? `
      <div class="info-banner warning">
        <div>Showing anonymized sample PICU cases for preview.</div>
        <button class="btn btn-secondary btn-sm" data-action="clear-samples">Clear Samples</button>
      </div>
    ` : ''}

    <div class="section-header">
      <h2 class="section-title">Procedures (${CATEGORIES.filter((c) => c.group === 'procedures').length})</h2>
      <button class="link-btn" data-action="toggle-procedures">${state.proceduresExpanded ? 'Collapse' : 'Expand'}</button>
    </div>
    ${state.proceduresExpanded ? `
      <div class="quick-grid">
        ${CATEGORIES.filter((c) => c.group === 'procedures').map(renderTile).join('')}
      </div>
    ` : ''}

    <div class="section-header">
      <h2 class="section-title">Cases &amp; Transports</h2>
    </div>
    <div class="quick-grid">
      ${CATEGORIES.filter((c) => c.group === 'clinical').map(renderTile).join('')}
    </div>

    <div class="section-header">
      <h2 class="section-title">Learning &amp; Portfolio</h2>
    </div>
    <div class="quick-grid">
      ${CATEGORIES.filter((c) => c.group === 'learning').map(renderTile).join('')}
    </div>

    <div class="section-header">
      <h2 class="section-title">Recent Activity</h2>
      ${state.entries.length > 0 ? `<button class="link-btn" data-nav="logbook">View all (${state.entries.length})</button>` : ''}
    </div>

    ${recent.length > 0 ? `
      <div class="entry-list">
        ${recent.map(renderEntryCard).join('')}
      </div>
    ` : `
      <div class="empty-state">
        <h3>No entries logged yet</h3>
        <p>Tap any tile above to document your first PICU case, procedure, or learning session.</p>
        <button class="btn btn-primary" data-action="open-picker">${UI_ICONS.plus} Log First Entry</button>
      </div>
    `}
  `;
}

// ================= RENDERING: ENTRY CARD =================

function renderEntryCard(entry) {
  const cat = getCategory(entry.category);
  const d = entry.data || {};
  const demoParts = [];
  if (d.age) demoParts.push(`${d.age} ${d.ageUnit || ''}`.trim());
  if (d.weight) demoParts.push(`${d.weight} kg`);
  if (d.shift) demoParts.push(`${d.shift} shift`);
  if (d.location) demoParts.push(d.location);
  if (d.time) demoParts.push(d.time);

  const chips = [];
  for (const key of (cat.summaryFields || [])) {
    const val = d[key];
    if (val === undefined || val === null || val === '') continue;
    if (Array.isArray(val)) {
      val.slice(0, 3).forEach((v) => chips.push(v));
    } else if (key === 'ettSize') {
      chips.push(`ETT ${val}`);
    } else if (key === 'airwayGrade') {
      chips.push(`Grade ${val}`);
    } else if (key === 'attempts') {
      chips.push(`${val} ${Number(val) === 1 ? 'attempt' : 'attempts'}`);
    } else if (key === 'timeSpentMinutes') {
      chips.push(`${val} min`);
    } else {
      chips.push(String(val));
    }
  }

  const note = d.reflection || d.findings || d.notes || d.takeHomeMsg || d.reflectiveNote || d.myReflection || d.procedureDetails || '';

  return `
    <article class="entry-card" data-view-entry="${esc(entry.id)}">
      <div class="entry-card-top">
        <span class="cat-badge" style="background:${cat.softBg};color:${cat.color}">
          ${ICONS[cat.icon] || ''}
          <span>${esc(cat.name)}</span>
        </span>
        <span class="entry-date">${esc(formatDateDisplay(entry.date))}</span>
      </div>
      <h3 class="entry-title">${esc(d.title || 'Untitled Entry')}</h3>
      ${demoParts.length ? `<div class="entry-demographics">${esc(demoParts.join(' · '))}</div>` : ''}
      ${chips.length ? `
        <div class="chip-row">
          ${chips.slice(0, 6).map((c) => `<span class="mini-chip">${esc(c)}</span>`).join('')}
        </div>
      ` : ''}
      ${note ? `<p class="entry-note">${esc(note)}</p>` : ''}
    </article>
  `;
}

// ================= RENDERING: LOGBOOK EXPLORER =================

function getFilteredEntries() {
  const q = state.search.trim().toLowerCase();
  return state.entries.filter((e) => {
    const cat = getCategory(e.category);
    if (state.filterGroup !== 'all' && cat.group !== state.filterGroup) return false;
    if (state.filterCategory !== 'all' && e.category !== state.filterCategory) return false;
    if (state.filterShift !== 'all' && (e.data?.shift || '') !== state.filterShift) return false;
    if (q) {
      const hay = `${cat.name} ${e.date} ${JSON.stringify(e.data || {})}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderLogbook() {
  const filtered = getFilteredEntries();
  const visibleCategories = state.filterGroup === 'all'
    ? CATEGORIES
    : CATEGORIES.filter((c) => c.group === state.filterGroup);

  return `
    <div class="section-header" style="margin-top:0">
      <h2 class="section-title">Logbook (${filtered.length})</h2>
      <div class="row-wrap">
        ${state.filterCategory !== 'all' ? `
          <button class="btn btn-secondary btn-sm" data-export-cat="${esc(state.filterCategory)}">
            ${UI_ICONS.download} Export CSV
          </button>
        ` : `
          <button class="btn btn-secondary btn-sm" data-action="export-all-csv">
            ${UI_ICONS.download} Export All CSV
          </button>
        `}
      </div>
    </div>

    <div class="search-bar">
      <div class="search-input-wrap">
        ${UI_ICONS.search}
        <input id="logbook-search" class="input" type="search" placeholder="Search diagnoses, reflections, blades, organ systems..." value="${esc(state.search)}" />
      </div>
      <select id="shift-filter" class="select" style="width:auto;min-width:105px">
        <option value="all" ${state.filterShift === 'all' ? 'selected' : ''}>All Shifts</option>
        <option value="Day" ${state.filterShift === 'Day' ? 'selected' : ''}>Day</option>
        <option value="Night" ${state.filterShift === 'Night' ? 'selected' : ''}>Night</option>
      </select>
    </div>

    <div class="filter-scroll">
      <button class="filter-pill ${state.filterGroup === 'all' ? 'active' : ''}" data-filter-group="all">All Domains</button>
      ${GROUPS.map((g) => `
        <button class="filter-pill ${state.filterGroup === g.id ? 'active' : ''}" data-filter-group="${g.id}">${esc(g.label)}</button>
      `).join('')}
    </div>

    <div class="filter-scroll">
      <button class="filter-pill ${state.filterCategory === 'all' ? 'active' : ''}" data-filter-cat="all">All Categories</button>
      ${visibleCategories.map((c) => `
        <button class="filter-pill ${state.filterCategory === c.id ? 'active' : ''}" data-filter-cat="${c.id}">${esc(c.shortName)}</button>
      `).join('')}
    </div>

    ${filtered.length > 0 ? `
      <div class="entry-list">
        ${filtered.map(renderEntryCard).join('')}
      </div>
    ` : `
      <div class="empty-state">
        <h3>No matching entries</h3>
        <p>Try clearing filters or log a new entry right away.</p>
        <div class="row-wrap" style="justify-content:center">
          <button class="btn btn-secondary" data-action="reset-filters">Reset Filters</button>
          <button class="btn btn-primary" data-action="open-picker">${UI_ICONS.plus} New Entry</button>
        </div>
      </div>
    `}
  `;
}

// ================= RENDERING: PORTFOLIO & ANALYTICS =================

function getPortfolioEntries() {
  if (state.portfolioRange === 'all') return state.entries;
  const days = state.portfolioRange === '30d' ? 30 : state.portfolioRange === '90d' ? 90 : 365;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const iso = cutoff.toISOString().slice(0, 10);
  return state.entries.filter((e) => e.date >= iso);
}

function renderPortfolio() {
  const entries = getPortfolioEntries();
  const procedures = entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'procedures');
  const clinical = entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'clinical');
  const learning = entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'learning');

  const airway = procedures.filter((e) => e.category === 'airway');
  const airwayWithAttempts = airway.filter((e) => Number(e.data?.attempts) > 0);
  const firstPass = airwayWithAttempts.filter((e) => Number(e.data?.attempts) === 1).length;
  const firstPassPct = airwayWithAttempts.length ? Math.round((firstPass / airwayWithAttempts.length) * 100) : null;

  const acadMins = entries
    .filter((e) => e.category === 'academics')
    .reduce((s, e) => s + (Number(e.data?.timeSpentMinutes) || 0), 0);
  const resMins = entries
    .filter((e) => e.category === 'research')
    .reduce((s, e) => s + (Number(e.data?.timeSpentMinutes) || 0), 0);

  // Organ system tally
  const organCounts = {};
  for (const e of entries) {
    const arr = e.data?.organSystems || e.data?.organSupport || e.data?.tagChapter || [];
    if (Array.isArray(arr)) {
      for (const sys of arr) {
        const norm = sys === 'Neuro' ? 'Neurology' : sys === 'Infection' ? 'Infections' : sys;
        organCounts[norm] = (organCounts[norm] || 0) + 1;
      }
    }
  }
  const organEntries = Object.entries(organCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxOrgan = organEntries[0]?.[1] || 1;

  const procCats = CATEGORIES.filter((c) => c.group === 'procedures');

  return `
    <div class="section-header" style="margin-top:0">
      <h2 class="section-title">PICU Training Portfolio</h2>
      <div class="row-wrap">
        <button class="btn btn-primary btn-sm" data-action="print-portfolio">
          ${UI_ICONS.printer} Print / PDF Report
        </button>
      </div>
    </div>

    <div class="filter-scroll">
      ${[
        ['all', 'All Time'],
        ['30d', 'Last 30 Days'],
        ['90d', 'Last 3 Months'],
        ['365d', 'Last 12 Months']
      ].map(([id, label]) => `
        <button class="filter-pill ${state.portfolioRange === id ? 'active' : ''}" data-portfolio-range="${id}">${label}</button>
      `).join('')}
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-val">${procedures.length}</div>
        <div class="kpi-lbl">Total Procedures</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${firstPassPct !== null ? `${firstPassPct}%` : '—'}</div>
        <div class="kpi-lbl">Airway 1st-Pass (${airway.length})</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${clinical.length}</div>
        <div class="kpi-lbl">Cases &amp; Transports</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${((acadMins + resMins) / 60).toFixed(1)}h</div>
        <div class="kpi-lbl">Academics &amp; Research (${learning.length})</div>
      </div>
    </div>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Procedures by Supervision / Competency</h3>
          <p class="panel-sub">ARCP-ready breakdown across all 7 procedure categories</p>
        </div>
      </div>
      <div class="legend-row">
        <span><span class="legend-dot" style="background:#059669"></span>Independent / Competent</span>
        <span><span class="legend-dot" style="background:#0284c7"></span>Distant / Intermediate</span>
        <span><span class="legend-dot" style="background:#d97706"></span>Direct / Supervised / Novice</span>
        <span><span class="legend-dot" style="background:#dc2626"></span>Taken over</span>
      </div>
      ${procCats.map((cat) => {
        const items = procedures.filter((e) => e.category === cat.id);
        const total = items.length;
        const indep = items.filter((e) => /independent|competent/i.test(e.data?.supervision || e.data?.experience || '')).length;
        const distant = items.filter((e) => /distant|intermediate/i.test(e.data?.supervision || e.data?.experience || '')).length;
        const direct = items.filter((e) => /direct|supervised|novice/i.test(e.data?.supervision || e.data?.experience || '') && !/distant/i.test(e.data?.supervision || '')).length;
        const taken = items.filter((e) => /taken over/i.test(e.data?.supervision || '')).length;
        const other = Math.max(0, total - indep - distant - direct - taken);
        const pct = (n) => total ? `${(n / total) * 100}%` : '0%';
        return `
          <div class="bar-row">
            <div class="bar-meta">
              <strong>${esc(cat.name)}</strong>
              <span style="color:var(--text-muted)">${total} total ${total ? `(${indep} ind · ${distant} dist · ${direct} dir${taken ? ` · ${taken} taken` : ''})` : ''}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct(indep)};background:#059669"></div>
              <div class="bar-fill" style="width:${pct(distant)};background:#0284c7"></div>
              <div class="bar-fill" style="width:${pct(direct)};background:#d97706"></div>
              <div class="bar-fill" style="width:${pct(taken)};background:#dc2626"></div>
              <div class="bar-fill" style="width:${pct(other)};background:#94a3b8"></div>
            </div>
          </div>
        `;
      }).join('')}
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Organ Systems Exposure</h3>
          <p class="panel-sub">Distribution across cases, procedures, transports, and curriculum tags</p>
        </div>
      </div>
      ${organEntries.length ? organEntries.map(([sys, count]) => `
        <div class="bar-row">
          <div class="bar-meta">
            <span>${esc(sys)}</span>
            <strong>${count}</strong>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${(count / maxOrgan) * 100}%;background:var(--primary)"></div>
          </div>
        </div>
      `).join('') : '<p style="color:var(--text-muted);font-size:13px;margin:0">Log cases or procedures with organ systems to view your clinical case mix.</p>'}
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Export &amp; ARCP Sign-Off</h3>
          <p class="panel-sub">Download Notion-compatible spreadsheets or printable portfolio summaries</p>
        </div>
      </div>
      <div class="row-wrap">
        <button class="btn btn-primary" data-action="print-portfolio">${UI_ICONS.printer} Printable Portfolio PDF</button>
        <button class="btn btn-secondary" data-action="export-all-csv">${UI_ICONS.download} Complete CSV</button>
        <button class="btn btn-secondary" data-action="export-json">${UI_ICONS.download} Full JSON Backup</button>
      </div>
    </section>
  `;
}

// ================= RENDERING: ACCOUNT & CLOUD SYNC =================

function renderAccount() {
  const p = state.profile || {};
  const cfg = state.syncConfig || {};
  const gConnected = isGoogleConnected();
  const initials = (p.name || 'DR').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const currentOrigin = window.location.origin;

  return `
    <section class="panel">
      <div class="panel-header">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="avatar-circle">
            ${p.avatarUrl ? `<img src="${esc(p.avatarUrl)}" alt="Profile" />` : esc(initials)}
          </div>
          <div>
            <h3 class="panel-title">${esc(p.name || 'Clinician Profile')}</h3>
            <p class="panel-sub">${esc(p.email || p.role || 'Local Offline Account')}</p>
          </div>
        </div>
        <span class="provider-badge ${p.authProvider !== 'local' ? 'connected' : 'idle'}">
          ${p.authProvider === 'google' ? 'Google Linked' : p.authProvider === 'icloud' ? 'iCloud Linked' : 'Device Account'}
        </span>
      </div>

      <form id="profile-form" class="form-grid">
        <div class="field-wrap">
          <label class="field-label">Full Name</label>
          <input class="input" name="name" placeholder="Dr. A. Sharma" value="${esc(p.name)}" />
        </div>
        <div class="field-wrap">
          <label class="field-label">Grade / Role</label>
          <select class="select" name="role">
            ${['PICU Trainee', 'PICU Grid Trainee', 'ST4-ST8 Registrar', 'PICU Clinical Fellow', 'PICU Consultant', 'ANP / Retrieval Practitioner'].map((r) => `
              <option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>
            `).join('')}
          </select>
        </div>
        <div class="field-wrap">
          <label class="field-label">Hospital / PICU Unit</label>
          <input class="input" name="unit" placeholder="e.g. Great Ormond Street / Regional PICU" value="${esc(p.unit)}" />
        </div>
        <div class="field-wrap">
          <label class="field-label">GMC / Portfolio ID (Optional)</label>
          <input class="input" name="trainingId" placeholder="Appears on ARCP printouts" value="${esc(p.trainingId)}" />
        </div>
        <div class="field-wrap full">
          <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-start">Save Profile</button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">On-Device Local Storage (Offline-First)</h3>
          <p class="panel-sub">All entries &amp; attachments are saved immediately in IndexedDB on this device — zero server dependency.</p>
        </div>
        <span class="provider-badge connected">${state.storagePersisted ? 'Persisted' : 'Always Active'}</span>
      </div>
      <div class="row-wrap" style="justify-content:space-between;font-size:13px;color:var(--text-secondary)">
        <span><strong>${state.storageStats.count}</strong> active entries (${formatBytes(state.storageStats.jsonBytes)})</span>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="checkbox" id="toggle-autosync" ${cfg.autoSync ? 'checked' : ''} />
          <span>Auto-sync on save when cloud is connected</span>
        </label>
      </div>
    </section>

    ${isAndroidApp() ? `
      <section class="panel">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Android Native Cloud &amp; Drive Backup</h3>
            <p class="panel-sub">Save or merge directly into <strong>Google Drive</strong> or device storage using Android&apos;s native Files picker — no OAuth setup required.</p>
          </div>
          <span class="provider-badge connected">Android App</span>
        </div>
        <div class="row-wrap">
          <button class="btn btn-primary btn-sm" data-action="icloud-save">Save Backup to Google Drive / Files</button>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            Restore &amp; Merge from Drive / Files
            <input type="file" id="android-import-input" accept=".json,.picubook.json,application/json" hidden />
          </label>
        </div>
      </section>
    ` : ''}

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Google Drive Sync</h3>
          <p class="panel-sub">Sign in with your Google Account to save &amp; merge <code>PICU-Logbook-Sync.json</code> directly in your private Google Drive.</p>
        </div>
        <span class="provider-badge ${gConnected ? 'connected' : 'idle'}">
          ${gConnected ? 'Connected' : cfg.googleEmail ? 'Session Paused' : 'Not Connected'}
        </span>
      </div>

      ${cfg.googleEmail ? `<p style="font-size:13px;margin:0 0 10px">Account: <strong>${esc(cfg.googleEmail)}</strong> · Last sync: <strong>${esc(formatTimeAgo(cfg.googleLastSyncAt))}</strong></p>` : ''}

      <div class="field-wrap" style="margin-bottom:10px">
        <label class="field-label">Google OAuth Web Client ID</label>
        <input id="google-client-id" class="input" placeholder="1234567890-xxxx.apps.googleusercontent.com" value="${esc(cfg.googleClientId)}" />
      </div>

      <div class="row-wrap">
        <button class="btn btn-primary btn-sm" data-action="google-connect">
          ${gConnected ? 'Reconnect Google' : 'Sign in with Google'}
        </button>
        <button class="btn btn-secondary btn-sm" data-action="google-sync" ${!cfg.googleClientId ? 'disabled' : ''}>
          Sync Google Drive Now
        </button>
        ${cfg.googleEmail ? `<button class="btn btn-subtle btn-sm" data-action="google-signout">Disconnect</button>` : ''}
      </div>

      <details class="setup-guide">
        <summary>How to get your free Google Drive Client ID (takes 2 minutes)</summary>
        <ol>
          <li>Open <strong>Google Cloud Console → APIs &amp; Services → Library</strong> and enable <strong>Google Drive API</strong>.</li>
          <li>Go to <strong>OAuth Consent Screen</strong> (External) and add your Gmail address as a Test User.</li>
          <li>Go to <strong>Credentials → Create Credentials → OAuth Client ID → Web Application</strong>.</li>
          <li>Add this origin under <strong>Authorized JavaScript Origins</strong>:
            <div class="code-box" style="margin-top:6px">
              <span>${esc(currentOrigin)}</span>
              <button type="button" class="btn btn-subtle btn-sm" data-copy="${esc(currentOrigin)}">Copy</button>
            </div>
          </li>
          <li>Paste the generated Client ID above and tap <strong>Sign in with Google</strong>. Scope is strictly <code>drive.file</code> (this app can only see its own logbook file).</li>
        </ol>
      </details>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Apple iCloud Sync</h3>
          <p class="panel-sub">Sync seamlessly across iPhone, iPad, and Mac via iCloud Drive (instant) or Apple CloudKit Private DB.</p>
        </div>
        <span class="provider-badge ${(cfg.icloudLastSyncAt || cfg.cloudKitLastSyncAt) ? 'connected' : 'idle'}">
          ${cfg.cloudKitLastSyncAt ? 'CloudKit Active' : cfg.icloudLastSyncAt ? 'iCloud Drive' : 'Ready'}
        </span>
      </div>

      <p style="font-size:13px;color:var(--text-secondary);margin:0 0 10px">
        <strong>Option 1 — iCloud Drive Direct Sync (No Apple Developer account needed):</strong>
        ${supportsFileSystemAccess()
          ? 'Link a file inside your iCloud Drive folder once for one-tap saving & merging.'
          : 'Uses native iOS Share Sheet → <em>Save to Files → iCloud Drive</em>, and smart-merges when restoring from iCloud Drive.'}
      </p>
      ${cfg.icloudLastSyncAt ? `<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 10px">Last iCloud Drive save/merge: <strong>${esc(formatTimeAgo(cfg.icloudLastSyncAt))}</strong> (${esc(cfg.icloudFileName)})</p>` : ''}

      <div class="row-wrap">
        <button class="btn btn-primary btn-sm" data-action="icloud-save">
          ${hasLinkedICloudFile() ? 'Save to Linked iCloud File' : 'Save / Sync to iCloud Drive'}
        </button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer">
          Restore &amp; Merge from iCloud Drive
          <input type="file" id="icloud-import-input" accept=".json,.picubook.json,application/json" hidden />
        </label>
      </div>

      <details class="setup-guide">
        <summary>Option 2 — Automatic Apple CloudKit JS Private Database (Apple Developer)</summary>
        <div class="form-grid" style="margin-top:10px">
          <div class="field-wrap">
            <label class="field-label">CloudKit Container ID</label>
            <input id="ck-container" class="input" placeholder="iCloud.com.yourorg.piculogbook" value="${esc(cfg.cloudKitContainerId)}" />
          </div>
          <div class="field-wrap">
            <label class="field-label">CloudKit Web API Token</label>
            <input id="ck-token" class="input" placeholder="API token from CloudKit Console" value="${esc(cfg.cloudKitApiToken)}" />
          </div>
        </div>
        <div class="row-wrap" style="margin-top:10px">
          <button class="btn btn-secondary btn-sm" data-action="cloudkit-sync">Connect &amp; Sync Apple CloudKit</button>
        </div>
        <p style="font-size:12px;color:var(--text-muted);margin:8px 0 0">
          In Apple CloudKit Console, create record type <code>PICULogbookBackup</code> with String field <code>payload</code> and Int(64) field <code>updatedAt</code>.
        </p>
      </details>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Install on iPhone &amp; Android, Privacy &amp; Data Tools</h3>
          <p class="panel-sub">Add to Home Screen in Safari (iOS) or Chrome (Android) for a full-screen offline app, or use the Android APK.</p>
        </div>
      </div>
      <div class="row-wrap">
        <button class="btn btn-secondary btn-sm" data-action="open-privacy">${UI_ICONS.shield} Privacy &amp; Clinical Disclaimer</button>
        <button class="btn btn-secondary btn-sm" data-action="export-json">${UI_ICONS.download} Export JSON Backup</button>
        <button class="btn btn-secondary btn-sm" data-action="load-samples">Load Sample Cases</button>
        <button class="btn btn-danger btn-sm" data-action="wipe-all">Erase All Local Data</button>
      </div>
    </section>
  `;
}

// ================= RENDERING: MODALS =================

function renderModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  if (!state.modal) {
    root.innerHTML = '';
    return;
  }

  if (state.modal.type === 'picker') {
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Choose Logbook Category">
          <div class="modal-header">
            <h3 class="modal-title">What would you like to log?</h3>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body">
            ${GROUPS.map((g) => `
              <div class="picker-group-label">${esc(g.label)}</div>
              <div class="picker-grid">
                ${CATEGORIES.filter((c) => c.group === g.id).map((cat) => `
                  <button class="quick-tile" data-quick-add="${cat.id}">
                    <div class="tile-icon" style="background:${cat.softBg};color:${cat.color}">
                      ${ICONS[cat.icon] || ''}
                    </div>
                    <div class="tile-meta">
                      <div class="tile-name">${esc(cat.shortName)}</div>
                    </div>
                  </button>
                `).join('')}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.modal.type === 'form') {
    const cat = getCategory(state.modal.categoryId);
    const draft = state.modal.draft;
    const isEdit = Boolean(state.modal.entryId);

    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${esc(cat.name)} Form">
          <div class="modal-header">
            <div class="modal-title-group">
              <div class="tile-icon" style="width:32px;height:32px;border-radius:9px;background:${cat.softBg};color:${cat.color}">
                ${ICONS[cat.icon] || ''}
              </div>
              <h3 class="modal-title">${isEdit ? 'Edit' : 'Log'} ${esc(cat.name)}</h3>
            </div>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <form id="entry-form" style="display:flex;flex-direction:column;flex:1;min-height:0">
            <div class="modal-body">
              <div class="privacy-note">
                ${UI_ICONS.shield}
                <span>Anonymized logging only — do not enter patient names, hospital/NHS numbers, or DOBs.</span>
              </div>
              <div class="form-grid">
                ${cat.fields.map((f) => renderFormField(f, draft)).join('')}
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-subtle" data-action="close-modal">Cancel</button>
              <button type="submit" class="btn btn-primary">${isEdit ? 'Update Entry' : 'Save Entry'}</button>
            </div>
          </form>
        </div>
      </div>
    `;
    return;
  }

  if (state.modal.type === 'confirm') {
    const { title, message, confirmLabel = 'Confirm', danger = false } = state.modal;
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="alertdialog" aria-modal="true" aria-label="${esc(title)}" style="max-width:440px">
          <div class="modal-header">
            <h3 class="modal-title">${esc(title)}</h3>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body">
            <p style="margin:0;color:var(--text-secondary);font-size:14.5px;line-height:1.5">${esc(message)}</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-subtle" data-action="close-modal">Cancel</button>
            <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-modal-ok">${esc(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.modal.type === 'privacy') {
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Privacy Policy and Clinical Disclaimer">
          <div class="modal-header">
            <h3 class="modal-title">Privacy Policy &amp; Clinical Disclaimer</h3>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body" style="font-size:14px;color:var(--text-secondary);line-height:1.55">
            <p style="margin-top:0"><strong>1. Educational Portfolio Only (Not a Medical Device):</strong> PICU Logbook is a personal clinical training and Continuing Professional Development (CPD) portfolio tool. It is <em>not</em> a medical device, does not provide clinical decision support, diagnosis, or treatment recommendations, and must not replace official Electronic Health Records (EHR).</p>
            <p><strong>2. Zero Patient-Identifiable Information (No PHI):</strong> Users must never enter patient names, dates of birth, NHS/MRN/hospital identifiers, addresses, or identifiable photographs. Record only anonymized clinical characteristics (e.g., age group, weight, anonymized diagnosis, procedure metrics).</p>
            <p><strong>3. Local-First Privacy &amp; Zero Tracking:</strong> All entries are stored exclusively on your device (IndexedDB). This app contains zero analytics SDKs, zero ads, and transmits zero data to any developer server.</p>
            <p><strong>4. Optional User-Controlled Cloud Sync:</strong> If you enable Google Drive sync (<code>drive.file</code> scope) or Apple iCloud / CloudKit sync, data is transferred directly from your device to your personal cloud account under your credentials. You may disconnect your account or permanently erase all local data at any time from the Sync &amp; Account tab.</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" data-action="close-modal">Understood</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.modal.type === 'detail') {
    const entry = state.modal.entry;
    const cat = getCategory(entry.category);
    const d = entry.data || {};

    const items = [];
    for (const f of cat.fields) {
      if (f.key === 'title') continue;
      if (f.type === 'age_compound') {
        if (d.age) items.push({ k: 'Age', v: `${d.age} ${d.ageUnit || ''}`.trim() });
        continue;
      }
      if (f.type === 'attachments') continue;
      const val = d[f.key];
      if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) continue;
      const displayVal = Array.isArray(val) ? val.join(', ') : f.type === 'date' ? formatDateDisplay(val) : String(val);
      items.push({ k: f.label, v: displayVal, full: f.type === 'textarea' || f.type === 'url' });
    }

    const attachments = Array.isArray(d.attachments) ? d.attachments : [];

    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Entry Details">
          <div class="modal-header">
            <div class="modal-title-group">
              <span class="cat-badge" style="background:${cat.softBg};color:${cat.color}">
                ${ICONS[cat.icon] || ''}<span>${esc(cat.name)}</span>
              </span>
            </div>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body">
            <h2 style="margin:0 0 14px;font-size:19px">${esc(d.title || 'Untitled Entry')}</h2>
            <div class="detail-grid">
              ${items.map((i) => `
                <div class="detail-item ${i.full ? 'full' : ''}">
                  <div class="detail-k">${esc(i.k)}</div>
                  <div class="detail-v">${/^https?:\/\//i.test(i.v) ? `<a href="${esc(i.v)}" target="_blank" rel="noopener noreferrer" style="color:var(--primary)">${esc(i.v)}</a>` : esc(i.v)}</div>
                </div>
              `).join('')}
            </div>

            ${attachments.length ? `
              <div style="margin-top:12px">
                <div class="field-label" style="margin-bottom:6px">Attachments (${attachments.length})</div>
                <div class="attach-list">
                  ${attachments.map((att) => `
                    <a class="attach-item" href="${esc(att.dataUrl)}" download="${esc(att.name)}" style="text-decoration:none;color:inherit">
                      ${att.type?.startsWith('image/') ? `<img class="attach-thumb" src="${esc(att.dataUrl)}" alt="${esc(att.name)}" />` : ''}
                      <span>${esc(att.name)}</span>
                    </a>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
          <div class="modal-footer" style="justify-content:space-between">
            <button class="btn btn-danger btn-sm" data-delete-entry="${esc(entry.id)}">Delete</button>
            <div class="row-wrap">
              <button class="btn btn-secondary btn-sm" data-duplicate-entry="${esc(entry.id)}">Duplicate</button>
              <button class="btn btn-primary btn-sm" data-edit-entry="${esc(entry.id)}">Edit</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

function renderFormField(f, draft) {
  const fullClass = f.fullWidth ? 'full' : '';
  const val = draft[f.key];

  if (f.type === 'age_compound') {
    const unit = draft.ageUnit || 'Months';
    return `
      <div class="field-wrap">
        <label class="field-label">${esc(f.label)}</label>
        <div class="age-row">
          <input class="input" type="number" step="0.5" min="0" data-field="age" placeholder="e.g. 6" value="${esc(draft.age ?? '')}" />
          <div class="segmented">
            ${f.units.map((u) => `
              <button type="button" class="seg-btn ${unit === u ? 'active' : ''}" data-select-single="ageUnit" data-val="${esc(u)}">${esc(u)}</button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (f.type === 'select') {
    return `
      <div class="field-wrap ${fullClass}">
        <label class="field-label">${esc(f.label)}</label>
        <div class="chip-selector">
          ${f.options.map((opt) => `
            <button type="button" class="opt-chip ${val === opt ? 'selected' : ''}" data-select-single="${esc(f.key)}" data-val="${esc(opt)}">${esc(opt)}</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (f.type === 'multi_select') {
    const arr = Array.isArray(val) ? val : [];
    return `
      <div class="field-wrap ${fullClass}">
        <label class="field-label">${esc(f.label)}</label>
        <div class="chip-selector">
          ${f.options.map((opt) => `
            <button type="button" class="opt-chip ${arr.includes(opt) ? 'selected' : ''}" data-select-multi="${esc(f.key)}" data-val="${esc(opt)}">${esc(opt)}</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (f.type === 'textarea') {
    return `
      <div class="field-wrap ${fullClass}">
        <label class="field-label">${esc(f.label)}</label>
        <textarea class="textarea" data-field="${esc(f.key)}" placeholder="${esc(f.placeholder || '')}">${esc(val ?? '')}</textarea>
      </div>
    `;
  }

  if (f.type === 'attachments') {
    const list = Array.isArray(val) ? val : [];
    return `
      <div class="field-wrap ${fullClass}">
        <label class="field-label">${esc(f.label)}</label>
        <label class="btn btn-secondary btn-sm" style="align-self:flex-start;cursor:pointer">
          + Add Photo / PDF (max 3 MB each)
          <input type="file" data-attach-input="${esc(f.key)}" accept="image/*,application/pdf" multiple hidden />
        </label>
        ${list.length ? `
          <div class="attach-list">
            ${list.map((att, idx) => `
              <div class="attach-item">
                ${att.type?.startsWith('image/') ? `<img class="attach-thumb" src="${esc(att.dataUrl)}" alt="" />` : ''}
                <span>${esc(att.name)}</span>
                <button type="button" class="attach-remove" data-remove-attach="${idx}" aria-label="Remove">×</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  // Default: text, number, date, time, url
  return `
    <div class="field-wrap ${fullClass}">
      <label class="field-label">${esc(f.label)} ${f.required ? '<span class="req">*</span>' : ''}</label>
      <input
        class="input"
        type="${esc(f.type)}"
        data-field="${esc(f.key)}"
        ${f.required ? 'required' : ''}
        ${f.step ? `step="${esc(f.step)}"` : ''}
        ${f.min !== undefined ? `min="${esc(f.min)}"` : ''}
        placeholder="${esc(f.placeholder || '')}"
        value="${esc(val ?? '')}"
      />
    </div>
  `;
}

// ================= FORM & ACTIONS =================

function openFormForCategory(categoryId, existingEntry = null, duplicate = false) {
  const cat = getCategory(categoryId);
  let draft;
  if (existingEntry) {
    draft = JSON.parse(JSON.stringify(existingEntry.data || {}));
    if (duplicate) {
      draft.date = getTodayISO();
      draft.shift = detectCurrentShift();
    }
  } else {
    draft = {
      date: getTodayISO(),
      shift: detectCurrentShift(),
      ageUnit: 'Months'
    };
    if (cat.id === 'academics') {
      const now = new Date();
      draft.time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
  }

  state.modal = {
    type: 'form',
    categoryId: cat.id,
    entryId: existingEntry && !duplicate ? existingEntry.id : null,
    createdAt: existingEntry && !duplicate ? existingEntry.createdAt : null,
    draft
  };
  renderModal();
  setTimeout(() => {
    const firstInput = document.querySelector('#entry-form input[data-field="title"]');
    if (firstInput && !existingEntry) firstInput.focus();
  }, 60);
}

async function handleSaveEntry() {
  if (!state.modal || state.modal.type !== 'form') return;
  const { categoryId, entryId, createdAt, draft } = state.modal;

  if (!draft.title || !draft.title.trim()) {
    showToast('Please enter a diagnosis or title.', 'error');
    return;
  }

  // Validate URL fields for security (allow only http:// or https://)
  const cat = getCategory(categoryId);
  for (const f of cat.fields) {
    if (f.type === 'url' && draft[f.key]) {
      const rawUrl = String(draft[f.key]).trim();
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          showToast(`${f.label} must start with https:// or http://`, 'error');
          return;
        }
        draft[f.key] = parsed.href;
      } catch (_) {
        showToast(`Please enter a valid URL for ${f.label} (e.g. https://...)`, 'error');
        return;
      }
    }
  }

  const saved = await saveEntry({
    id: entryId || undefined,
    createdAt: createdAt || undefined,
    category: categoryId,
    date: draft.date || getTodayISO(),
    data: { ...draft, title: draft.title.trim() }
  });

  state.modal = null;
  await reloadAll();
  showToast(entryId ? 'Entry updated!' : `${getCategory(categoryId).name} logged!`, 'success');

  // Attempt background auto-sync if cloud provider is actively connected
  try {
    const syncRes = await maybeAutoSync();
    if (syncRes) {
      await reloadAll();
      showToast(`Auto-synced to ${syncRes.provider || 'cloud'}`, 'success');
    }
  } catch (err) {
    console.warn('Auto-sync skipped:', err.message);
  }
  return saved;
}

async function runWithSyncSpinner(fn) {
  state.syncing = true;
  render();
  try {
    return await fn();
  } finally {
    state.syncing = false;
    await reloadAll();
  }
}

// ================= GLOBAL EVENT DELEGATION =================

document.addEventListener('click', async (e) => {
  const target = e.target.closest('button, [data-view-entry], [data-close-modal]');
  if (!target) return;

  // Backdrop close
  if (target.dataset.closeModal === 'true' && e.target === target) {
    state.modal = null;
    renderModal();
    return;
  }

  // Navigation
  if (target.dataset.nav) {
    state.tab = target.dataset.nav;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  // Quick-add tile
  if (target.dataset.quickAdd) {
    openFormForCategory(target.dataset.quickAdd);
    return;
  }

  // View entry detail
  if (target.dataset.viewEntry) {
    const entry = state.entries.find((x) => x.id === target.dataset.viewEntry);
    if (entry) {
      state.modal = { type: 'detail', entry };
      renderModal();
    }
    return;
  }

  // Edit / Duplicate / Delete entry
  if (target.dataset.editEntry) {
    const entry = state.entries.find((x) => x.id === target.dataset.editEntry);
    if (entry) openFormForCategory(entry.category, entry, false);
    return;
  }
  if (target.dataset.duplicateEntry) {
    const entry = state.entries.find((x) => x.id === target.dataset.duplicateEntry);
    if (entry) openFormForCategory(entry.category, entry, true);
    return;
  }
  if (target.dataset.deleteEntry) {
    const idToDelete = target.dataset.deleteEntry;
    state.modal = {
      type: 'confirm',
      title: 'Delete Entry',
      message: 'Remove this entry from your PICU Logbook? Deletions sync across connected devices.',
      confirmLabel: 'Delete Entry',
      danger: true,
      onConfirm: async () => {
        await deleteEntry(idToDelete);
        state.modal = null;
        await reloadAll();
        showToast('Entry deleted');
      }
    };
    renderModal();
    return;
  }

  // Logbook filters
  if (target.dataset.filterGroup) {
    state.filterGroup = target.dataset.filterGroup;
    state.filterCategory = 'all';
    render();
    return;
  }
  if (target.dataset.filterCat) {
    state.filterCategory = target.dataset.filterCat;
    render();
    return;
  }
  if (target.dataset.portfolioRange) {
    state.portfolioRange = target.dataset.portfolioRange;
    render();
    return;
  }

  // Form chip selectors (in-place DOM update to prevent scroll jump or mobile keyboard dismissal)
  if (target.dataset.selectSingle && state.modal?.type === 'form') {
    const key = target.dataset.selectSingle;
    const val = target.dataset.val;
    if (key === 'ageUnit') {
      state.modal.draft.ageUnit = val;
      const group = target.closest('.segmented');
      if (group) {
        group.querySelectorAll('.seg-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.val === val);
        });
      }
    } else {
      const nextVal = state.modal.draft[key] === val ? '' : val;
      state.modal.draft[key] = nextVal;
      const group = target.closest('.chip-selector');
      if (group) {
        group.querySelectorAll('.opt-chip').forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.val === nextVal);
        });
      }
    }
    return;
  }
  if (target.dataset.selectMulti && state.modal?.type === 'form') {
    const key = target.dataset.selectMulti;
    const val = target.dataset.val;
    const arr = Array.isArray(state.modal.draft[key]) ? [...state.modal.draft[key]] : [];
    const idx = arr.indexOf(val);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(val);
    state.modal.draft[key] = arr;
    target.classList.toggle('selected', arr.includes(val));
    return;
  }
  if (target.dataset.removeAttach !== undefined && state.modal?.type === 'form') {
    const idx = Number(target.dataset.removeAttach);
    const list = Array.isArray(state.modal.draft.attachments) ? [...state.modal.draft.attachments] : [];
    list.splice(idx, 1);
    state.modal.draft.attachments = list;
    renderModal();
    return;
  }

  // Export single category CSV
  if (target.dataset.exportCat) {
    const n = await exportCategoryCSV(target.dataset.exportCat);
    showToast(`Exported ${n} entries to CSV`, 'success');
    return;
  }

  // Copy button
  if (target.dataset.copy) {
    try {
      await navigator.clipboard.writeText(target.dataset.copy);
      showToast('Copied to clipboard', 'success');
    } catch (_) {
      showToast('Select and copy the URL manually');
    }
    return;
  }

  // Named actions
  const action = target.dataset.action;
  if (!action) return;

  if (action === 'open-picker') {
    state.modal = { type: 'picker' };
    renderModal();
  } else if (action === 'close-modal') {
    state.modal = null;
    renderModal();
  } else if (action === 'toggle-procedures') {
    state.proceduresExpanded = !state.proceduresExpanded;
    render();
  } else if (action === 'toggle-theme') {
    const next = isDarkMode() ? 'light' : 'dark';
    await saveSettings({ theme: next });
    state.settings = { ...state.settings, theme: next };
    applyTheme();
    render();
  } else if (action === 'reset-filters') {
    state.search = '';
    state.filterGroup = 'all';
    state.filterCategory = 'all';
    state.filterShift = 'all';
    render();
  } else if (action === 'load-samples') {
    await putEntriesRaw(buildSampleEntries());
    await reloadAll();
    showToast('Loaded 9 anonymized sample PICU cases', 'success');
  } else if (action === 'clear-samples') {
    await clearSampleEntries();
    await reloadAll();
    showToast('Sample cases removed');
  } else if (action === 'export-all-csv') {
    const n = await exportAllCSV();
    showToast(`Exported ${n} entries to CSV`, 'success');
  } else if (action === 'export-json') {
    const n = await exportFullJSON();
    showToast(`Downloaded backup (${n} entries)`, 'success');
  } else if (action === 'open-privacy') {
    state.modal = { type: 'privacy' };
    renderModal();
  } else if (action === 'confirm-modal-ok') {
    const cb = state.modal?.onConfirm;
    if (typeof cb === 'function') await cb();
  } else if (action === 'print-portfolio') {
    let fromDate = '';
    if (state.portfolioRange !== 'all') {
      const days = state.portfolioRange === '30d' ? 30 : state.portfolioRange === '90d' ? 90 : 365;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);
      fromDate = cutoff.toISOString().slice(0, 10);
    }
    await printPortfolioReport({ fromDate });
  } else if (action === 'quick-sync') {
    const cfg = state.syncConfig || {};
    if (cfg.storageMode === 'google_drive' && isGoogleConnected()) {
      try {
        const res = await runWithSyncSpinner(() => syncWithGoogleDrive());
        showToast(`Synced Google Drive (+${res.added} new, ${res.updated} updated)`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    } else {
      state.tab = 'account';
      render();
    }
  } else if (action === 'google-connect') {
    const clientId = document.getElementById('google-client-id')?.value || '';
    try {
      await runWithSyncSpinner(async () => {
        await signInGoogle(clientId);
        return syncWithGoogleDrive();
      });
      showToast('Connected & synced with Google Drive!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  } else if (action === 'google-sync') {
    const clientId = document.getElementById('google-client-id')?.value || state.syncConfig?.googleClientId || '';
    try {
      await saveSyncConfig({ googleClientId: clientId });
      const res = await runWithSyncSpinner(() => syncWithGoogleDrive());
      showToast(`Google Drive synced (+${res.added} added, ${res.updated} updated)`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  } else if (action === 'google-signout') {
    await signOutGoogle();
    await reloadAll();
    showToast('Disconnected from Google Drive');
  } else if (action === 'icloud-save') {
    try {
      const res = await runWithSyncSpinner(() => saveToICloudDrive());
      if (res.method === 'web_share') {
        showToast('Choose "Save to Files → iCloud Drive" to complete sync', 'success');
      } else {
        showToast(`Saved ${res.fileName} to iCloud Drive`, 'success');
      }
    } catch (err) {
      if (err.message !== 'Cancelled') showToast(err.message, 'error');
    }
  } else if (action === 'cloudkit-sync') {
    const containerId = document.getElementById('ck-container')?.value || '';
    const apiToken = document.getElementById('ck-token')?.value || '';
    try {
      const res = await runWithSyncSpinner(async () => {
        await connectCloudKit({ containerId, apiToken });
        return syncWithCloudKit();
      });
      showToast(`Synced Apple CloudKit (+${res.added} new, ${res.updated} updated)`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  } else if (action === 'wipe-all') {
    state.modal = {
      type: 'confirm',
      title: 'Erase All Local Data?',
      message: 'This permanently deletes all PICU Logbook entries stored on this device. Make sure you have exported a backup or synced to Google Drive / iCloud first.',
      confirmLabel: 'Erase All Data',
      danger: true,
      onConfirm: async () => {
        await clearAllEntries();
        state.modal = null;
        await reloadAll();
        showToast('All local entries erased');
      }
    };
    renderModal();
  }
});

// Live input handlers
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'logbook-search') {
    state.search = el.value;
    const listWrap = document.querySelector('.entry-list, .empty-state');
    const titleEl = document.querySelector('.section-title');
    if (listWrap) {
      const filtered = getFilteredEntries();
      if (titleEl) titleEl.textContent = `Logbook (${filtered.length})`;
      listWrap.outerHTML = filtered.length
        ? `<div class="entry-list">${filtered.map(renderEntryCard).join('')}</div>`
        : `<div class="empty-state"><h3>No matching entries</h3><p>Try a different search term.</p><button class="btn btn-secondary" data-action="reset-filters">Reset Filters</button></div>`;
    }
    return;
  }

  if (el.dataset.field && state.modal?.type === 'form') {
    const key = el.dataset.field;
    state.modal.draft[key] = el.type === 'number' && el.value !== '' ? Number(el.value) : el.value;
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'shift-filter') {
    state.filterShift = el.value;
    render();
    return;
  }

  if (el.id === 'toggle-autosync') {
    await saveSyncConfig({ autoSync: el.checked });
    state.syncConfig = { ...state.syncConfig, autoSync: el.checked };
    showToast(el.checked ? 'Auto-sync enabled' : 'Auto-sync paused');
    return;
  }

  if ((el.id === 'icloud-import-input' || el.id === 'android-import-input') && el.files?.[0]) {
    try {
      const res = await runWithSyncSpinner(() => importAndMergeFromFile(el.files[0]));
      showToast(`Merged ${res.fileName}: +${res.added} added, ${res.updated} updated`, 'success');
    } catch (err) {
      showToast(`Import failed: ${err.message}`, 'error');
    }
    el.value = '';
    return;
  }

  if (el.dataset.attachInput && el.files?.length && state.modal?.type === 'form') {
    const existing = Array.isArray(state.modal.draft.attachments) ? [...state.modal.draft.attachments] : [];
    for (const file of Array.from(el.files)) {
      if (file.size > 3 * 1024 * 1024) {
        showToast(`${file.name} exceeds 3 MB limit`, 'error');
        continue;
      }
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      existing.push({ name: file.name, type: file.type, size: file.size, dataUrl });
    }
    state.modal.draft.attachments = existing;
    renderModal();
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'entry-form') {
    e.preventDefault();
    await handleSaveEntry();
  } else if (e.target.id === 'profile-form') {
    e.preventDefault();
    const fd = new FormData(e.target);
    await saveProfile({
      name: String(fd.get('name') || '').trim(),
      role: String(fd.get('role') || 'PICU Trainee'),
      unit: String(fd.get('unit') || '').trim(),
      trainingId: String(fd.get('trainingId') || '').trim()
    });
    await reloadAll();
    showToast('Clinician profile saved', 'success');
  }
});

// Close modal on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.modal) {
    state.modal = null;
    renderModal();
  }
});

// ================= BOOT =================

async function boot() {
  if ('serviceWorker' in navigator && !isAndroidApp()) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  // Request persistent storage to protect iOS Safari / Android WebView IndexedDB from eviction
  if (navigator.storage && navigator.storage.persist) {
    try {
      state.storagePersisted = await navigator.storage.persist();
    } catch (_) {}
  }
  await reloadAll();

  // Support PWA / Android App Shortcuts (?quick=airway, etc.)
  const params = new URLSearchParams(window.location.search);
  const quickCat = params.get('quick');
  if (quickCat && CATEGORY_MAP[quickCat]) {
    openFormForCategory(quickCat);
  }
}

boot();
