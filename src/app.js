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
  saveBackupFile,
  importAndMergeFromFile,
  maybeAutoSync,
  isAndroidApp,
  hasNativeAndroidGoogleAuth,
  getNativeAndroidGoogleInfo,
  disconnectAllSync,
  clearGoogleClientId,
  WEB_OAUTH_ORIGIN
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
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
  device: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  gdrive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 2 19h6l10-17Z"/><path d="m22 19-5-9-5 9Z"/><path d="M2 19h20"/></svg>`,
  appleCloud: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px;color:var(--text-muted);flex-shrink:0"><polyline points="9 18 15 12 9 6"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/></svg>`
};

function renderLogoSvg(uid) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="m3Bg-${uid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="var(--logo-start, #14b8a6)"/><stop offset="100%" stop-color="var(--logo-end, #0f766e)"/></linearGradient><clipPath id="m3Clip-${uid}"><rect width="100" height="100" rx="26"/></clipPath></defs><g clip-path="url(#m3Clip-${uid})"><rect width="100" height="100" fill="url(#m3Bg-${uid})"/><circle cx="88" cy="10" r="38" fill="#ffffff" fill-opacity="0.16"/><circle cx="12" cy="94" r="42" fill="#000000" fill-opacity="0.2"/><path fill="#ffffff" d="M17,26.5 H22.2 V43.8 H31.2 V48.5 H17 Z"/><circle cx="46.2" cy="37.5" r="8.6" fill="none" stroke="var(--logo-o, #99f6e4)" stroke-width="5.2"/><path fill="none" stroke="#ffffff" stroke-width="5.2" stroke-linecap="butt" d="M78.3,32.2 A8.6,8.6 0 1 0 80.06,38.25"/><rect x="72" y="36.4" width="10.6" height="4.2" rx="0.6" fill="#ffffff"/><path fill="none" stroke="#ffffff" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" d="M18.2,56.5 V73.8 M18.2,56.5 H23.6 A4.25,4.25 0 0 1 23.6,65 H18.2 M24,65 A4.4,4.4 0 0 1 24,73.8 H18.2"/><circle cx="40.5" cy="65.15" r="7.9" fill="none" stroke="#ffffff" stroke-width="2.15"/><circle cx="60.8" cy="65.15" r="7.9" fill="none" stroke="#ffffff" stroke-width="2.15"/><path fill="none" stroke="#ffffff" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" d="M73.6,56.5 V73.8 M82,56.5 L73.6,66 M76.2,63.1 L82,73.8"/></g></svg>`;
}

// ================= UI COLOR PALETTES & MATERIAL SYNC =================
const COLOR_PALETTES = {
  teal: {
    name: 'Clinical Teal',
    swatch: '#0f766e',
    light: { primary: '#0f766e', hover: '#0d635d', soft: 'rgba(15, 118, 110, 0.11)', text: '#ffffff', heroStart: '#0f766e', heroEnd: '#0d4f5c', nightStart: '#0f172a', nightEnd: '#134e4a', fabStart: '#0f766e', fabEnd: '#14b8a6', brandIcon: '#5eead4' },
    dark:  { primary: '#14b8a6', hover: '#2dd4bf', soft: 'rgba(20, 184, 166, 0.16)', text: '#042f2e', heroStart: '#0f766e', heroEnd: '#0d4f5c', nightStart: '#0c1527', nightEnd: '#113a3a', fabStart: '#0f766e', fabEnd: '#14b8a6', brandIcon: '#5eead4' }
  },
  ocean: {
    name: 'Ocean Blue',
    swatch: '#0369a1',
    light: { primary: '#0369a1', hover: '#075985', soft: 'rgba(3, 105, 161, 0.11)', text: '#ffffff', heroStart: '#0369a1', heroEnd: '#1d4ed8', nightStart: '#0b132b', nightEnd: '#1e3a5f', fabStart: '#0369a1', fabEnd: '#0ea5e9', brandIcon: '#bae6fd' },
    dark:  { primary: '#38bdf8', hover: '#7dd3fc', soft: 'rgba(56, 189, 248, 0.16)', text: '#082f49', heroStart: '#0369a1', heroEnd: '#1e40af', nightStart: '#091124', nightEnd: '#172554', fabStart: '#0284c7', fabEnd: '#38bdf8', brandIcon: '#bae6fd' }
  },
  indigo: {
    name: 'Indigo Scrubs',
    swatch: '#4338ca',
    light: { primary: '#4338ca', hover: '#3730a3', soft: 'rgba(67, 56, 202, 0.11)', text: '#ffffff', heroStart: '#4338ca', heroEnd: '#6d28d9', nightStart: '#13112c', nightEnd: '#312e81', fabStart: '#4338ca', fabEnd: '#6366f1', brandIcon: '#c7d2fe' },
    dark:  { primary: '#818cf8', hover: '#a5b4fc', soft: 'rgba(129, 140, 248, 0.16)', text: '#1e1b4b', heroStart: '#4338ca', heroEnd: '#5b21b6', nightStart: '#0f0e24', nightEnd: '#2e1065', fabStart: '#4f46e5', fabEnd: '#818cf8', brandIcon: '#c7d2fe' }
  },
  emerald: {
    name: 'Emerald ICU',
    swatch: '#047857',
    light: { primary: '#047857', hover: '#065f46', soft: 'rgba(4, 120, 87, 0.11)', text: '#ffffff', heroStart: '#047857', heroEnd: '#0f766e', nightStart: '#081c15', nightEnd: '#14532d', fabStart: '#047857', fabEnd: '#10b981', brandIcon: '#a7f3d0' },
    dark:  { primary: '#34d399', hover: '#6ee7b7', soft: 'rgba(52, 211, 153, 0.16)', text: '#022c22', heroStart: '#047857', heroEnd: '#065f46', nightStart: '#071712', nightEnd: '#064e3b', fabStart: '#059669', fabEnd: '#34d399', brandIcon: '#a7f3d0' }
  },
  rose: {
    name: 'Rose Pulse',
    swatch: '#be123c',
    light: { primary: '#be123c', hover: '#9f1239', soft: 'rgba(190, 18, 60, 0.11)', text: '#ffffff', heroStart: '#be123c', heroEnd: '#9d174d', nightStart: '#1f0b14', nightEnd: '#4c0519', fabStart: '#be123c', fabEnd: '#f43f5e', brandIcon: '#fecdd3' },
    dark:  { primary: '#fb7185', hover: '#fda4af', soft: 'rgba(251, 113, 133, 0.16)', text: '#4c0519', heroStart: '#be123c', heroEnd: '#881337', nightStart: '#190910', nightEnd: '#4c0519', fabStart: '#e11d48', fabEnd: '#fb7185', brandIcon: '#fecdd3' }
  },
  amber: {
    name: 'Warm Amber',
    swatch: '#b45309',
    light: { primary: '#b45309', hover: '#92400e', soft: 'rgba(180, 83, 9, 0.12)', text: '#ffffff', heroStart: '#b45309', heroEnd: '#c2410c', nightStart: '#1c1208', nightEnd: '#451a03', fabStart: '#b45309', fabEnd: '#f59e0b', brandIcon: '#fde68a' },
    dark:  { primary: '#fbbf24', hover: '#fcd34d', soft: 'rgba(251, 191, 36, 0.16)', text: '#451a03', heroStart: '#b45309', heroEnd: '#9a3412', nightStart: '#171007', nightEnd: '#451a03', fabStart: '#d97706', fabEnd: '#fbbf24', brandIcon: '#fde68a' }
  },
  slate: {
    name: 'Slate Mono',
    swatch: '#334155',
    light: { primary: '#334155', hover: '#1e293b', soft: 'rgba(51, 65, 85, 0.12)', text: '#ffffff', heroStart: '#334155', heroEnd: '#0f172a', nightStart: '#090e1a', nightEnd: '#1e293b', fabStart: '#334155', fabEnd: '#475569', brandIcon: '#e2e8f0' },
    dark:  { primary: '#cbd5e1', hover: '#f1f5f9', soft: 'rgba(203, 213, 225, 0.15)', text: '#0f172a', heroStart: '#334155', heroEnd: '#1e293b', nightStart: '#090e1a', nightEnd: '#1e293b', fabStart: '#475569', fabEnd: '#64748b', brandIcon: '#f8fafc' }
  }
};

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return [15, 118, 110];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function mixHex(hexA, hexB, weightB) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 * (1 - weightB) + r2 * weightB);
  const g = Math.round(g1 * (1 - weightB) + g2 * weightB);
  const b = Math.round(b1 * (1 - weightB) + b2 * weightB);
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

function rgbStringToHex(rgbStr) {
  const m = String(rgbStr || '').match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return null;
  return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
}

function detectBrowserAccentHex() {
  try {
    const probe = document.createElement('span');
    probe.style.color = 'AccentColor';
    probe.style.display = 'none';
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    const hex = rgbStringToHex(computed);
    // Ignore default black/white fallback if browser doesn't expose OS AccentColor
    if (hex && hex !== '#000000' && hex !== '#ffffff') return hex;
  } catch (_) {}
  return null;
}

function buildMaterialPaletteFromSeed(seedHex, dark) {
  const [r, g, b] = hexToRgb(seedHex);
  const primary = dark ? mixHex(seedHex, '#ffffff', 0.35) : mixHex(seedHex, '#000000', 0.12);
  const hover = dark ? mixHex(seedHex, '#ffffff', 0.5) : mixHex(seedHex, '#000000', 0.24);
  const soft = `rgba(${r}, ${g}, ${b}, ${dark ? 0.2 : 0.12})`;
  const text = dark ? mixHex(seedHex, '#000000', 0.82) : '#ffffff';
  const heroStart = mixHex(seedHex, '#000000', 0.14);
  const heroEnd = mixHex(seedHex, '#0f172a', 0.42);
  const nightStart = '#0b1120';
  const nightEnd = mixHex(seedHex, '#0b1120', 0.62);
  return {
    primary,
    hover,
    soft,
    text,
    heroStart,
    heroEnd,
    nightStart,
    nightEnd,
    fabStart: heroStart,
    fabEnd: mixHex(seedHex, '#ffffff', 0.18),
    brandIcon: mixHex(seedHex, '#ffffff', 0.72)
  };
}

function getAndroidMaterialColors() {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.getMaterialColors === 'function') {
      const raw = window.AndroidBridge.getMaterialColors();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.supported) return parsed;
      }
    }
  } catch (_) {}
  return null;
}

// ================= APP VERSION & CHANGELOG =================
const APP_VERSION = '2.1.0';
const GITHUB_REPO = 'ashwanikoul/picu-logbook';

const PRESET_ROLES = [
  'PICU Trainee',
  'PICU Grid Trainee',
  'ST4-ST8 Registrar',
  'PICU Clinical Fellow',
  'PICU Consultant',
  'ANP / Retrieval Practitioner'
];

const VERSION_HISTORY = [
  {
    version: '2.1.0',
    date: '18 Dec 2026',
    highlights: [
      'Added Custom Role field in Clinician Profile so any grade, fellowship, or specialty role can be entered and printed on ARCP portfolios',
      'Dynamic app icon colour on Android & web now updates automatically to reflect the UI theme chosen on last use',
      'Added GitHub Actions CI/CD workflow for automated signed Google Play Store publishing'
    ]
  },
  {
    version: '2.0.3',
    date: '18 Dec 2026',
    highlights: [
      'Updated Android targetSdk to API 36 (Android 16) for full Google Play Console compliance'
    ]
  },
  {
    version: '2.0.2',
    date: '18 Dec 2026',
    highlights: [
      'Fixed Android Google Drive HTTP 401 loop by clearing expired Play Services cached tokens via AuthorizationClient.clearToken() before refreshing',
      'Ensures Google Drive Auto-Sync mode only activates after the initial cloud backup succeeds, with visible error reporting & one-tap retry',
      'Fixed Log Transports form auto-scrolling past top fields on open and tightened top-bar sync pill spacing'
    ]
  },
  {
    version: '2.0.1',
    date: '18 Dec 2026',
    highlights: [
      'Fixed silent Google Account authorization failure on Android (surfaces Play Services status codes & setup diagnostics instead of swallowing code 16 / instant cancel)',
      'Direct 1-step Google Play Services account & Drive permission flow on initial connect, with explicit account switcher on Change Account'
    ]
  },
  {
    version: '2.0.0',
    date: '18 Dec 2026',
    highlights: [
      'WhatsApp-style 1-click Google Account backup on Android using native Google Play Services (zero configuration, no Google Drive app required)',
      'Automatic background Google Drive sync on every add, edit, delete, profile change, and when returning online',
      'Simple 2-mode storage switcher (Google Account Backup vs Save Locally Only) from both the main top bar and Settings'
    ]
  },
  {
    version: '1.9.0',
    date: '17 Dec 2026',
    highlights: [
      'Direct Google Drive Cloud Sync on Android over HTTPS — works completely without the Google Drive app installed',
      'Browser-based Google OAuth sign-in with automatic return to PICU Logbook (com.piculogbook.app://oauth-callback)',
      'Unified Google Drive & Offline Device Backup settings with clear Disconnect, Switch Account, and Local Only controls'
    ]
  },
  {
    version: '1.8.0',
    date: '17 Dec 2026',
    highlights: [
      'Direct Upload to Google Drive app on Android (opens Google Drive instead of Downloads)',
      'Persistent Auto-Sync file linking with Change Location and Remove / Switch to Local Only controls',
      'Interactive top-bar sync status pill (tap Local Only or Drive Backup on any screen to switch or sync)'
    ]
  },
  {
    version: '1.7.0',
    date: '17 Dec 2026',
    highlights: [
      'Added About PICU Logbook section developed for PICU trainees and doctors',
      'Added in-app Check for Updates (GitHub Releases + instant PWA cache refresh)',
      'Added built-in Version History viewer'
    ]
  },
  {
    version: '1.6.0',
    date: '17 Dec 2026',
    highlights: [
      'Signed Release APK & Google Play App Bundle (.aab) with v2/v3 signing & R8 optimization',
      'Fixed top banner spacing on Samsung Galaxy A23 & notched Android screens',
      'Streamlined 4-tab bottom navigation bar and Google Drive-focused sync settings',
      'Verified responsive layout across compact, fold, standard, ultra, and tablet Android screens'
    ]
  },
  {
    version: '1.5.2',
    date: '12 Dec 2026',
    highlights: [
      'Clean borderless Material 3 LOG BOOK logo & adaptive icons across web and Android'
    ]
  },
  {
    version: '1.5.1',
    date: '12 Dec 2026',
    highlights: [
      'UK GDPR compliance update removing staff name fields from Transports'
    ]
  },
  {
    version: '1.5.0',
    date: '12 Dec 2026',
    highlights: [
      'Expanded Transports tab to full PCCS Transport Passport fields & matching CSV export'
    ]
  },
  {
    version: '1.4.0',
    date: '12 Dec 2026',
    highlights: [
      'Material 3 LOG BOOK logo dynamically recoloring with chosen accent & Android 12+ Material You'
    ]
  },
  {
    version: '1.2.0',
    date: '12 Dec 2026',
    highlights: [
      'Seamless top banner, minimal Day/Night shift hero card, and polished Sync settings'
    ]
  },
  {
    version: '1.1.0',
    date: '11 Dec 2026',
    highlights: [
      'Light, Dark & System themes, 7 clinical colour palettes, Material Colors Sync, and auto 8 AM / 8 PM shift switching'
    ]
  },
  {
    version: '1.0.0',
    date: '11 Dec 2026',
    highlights: [
      'Initial release with all 13 PICU clinical, procedure & learning categories, offline IndexedDB storage, ARCP Portfolio analytics, and Google Drive sync'
    ]
  }
];

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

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
  checkingUpdate: false,
  updateStatus: null, // null | { state: 'latest'|'available'|'error', latestVersion?, releaseUrl?, apkUrl?, message?, checkedAt }
  currentShift: 'Day',
  materialSource: '', // 'android_you' | 'os_accent' | 'seed' | ''
  proceduresExpanded: true,
  // Logbook filters
  search: '',
  filterGroup: 'all',
  filterCategory: 'all',
  filterShift: 'all',
  // Portfolio range
  portfolioRange: 'all', // 'all' | '30d' | '90d' | '365d'
  // Active modal
  modal: null, // null | { type: 'picker' } | { type: 'form', categoryId, entry?, draft } | { type: 'detail', entry }
  androidAuthSetupInfo: null, // populated only if Google Play Services returns DEVELOPER_ERROR (code 10)
  lastSyncError: null // surfaces background auto-sync errors visibly until next successful backup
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
  const s = state.settings || {};
  const shift = detectCurrentShift();
  state.currentShift = shift;

  // Theme mode: 'light' | 'dark' | 'system' (legacy 'auto' treated as 'system')
  const pref = s.theme === 'auto' ? 'system' : (s.theme || 'system');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = pref === 'dark' || (pref === 'system' && prefersDark);
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

  // Resolve palette: Material Colors Sync OR chosen UI Accent Color
  let tokens;
  state.materialSource = '';
  if (s.materialSync) {
    const androidMat = getAndroidMaterialColors();
    if (androidMat) {
      state.materialSource = 'android_you';
      const primary = isDark ? androidMat.accent300 : androidMat.accent600;
      const hover = isDark ? androidMat.accent200 : androidMat.accent700;
      const [r, g, b] = hexToRgb(primary);
      tokens = {
        primary,
        hover,
        soft: `rgba(${r}, ${g}, ${b}, ${isDark ? 0.18 : 0.12})`,
        text: isDark ? androidMat.accent900 : '#ffffff',
        heroStart: androidMat.accent600,
        heroEnd: androidMat.accent800,
        nightStart: androidMat.neutral900 || '#0b1120',
        nightEnd: androidMat.accent900,
        fabStart: androidMat.accent600,
        fabEnd: androidMat.accent400 || androidMat.accent300,
        brandIcon: androidMat.accent100 || '#ffffff'
      };
    } else {
      const osAccent = detectBrowserAccentHex();
      const seed = osAccent || s.materialSeed || '#0f766e';
      state.materialSource = osAccent ? 'os_accent' : 'seed';
      tokens = buildMaterialPaletteFromSeed(seed, isDark);
    }
  } else {
    const pal = COLOR_PALETTES[s.accentColor] || COLOR_PALETTES.teal;
    tokens = isDark ? pal.dark : pal.light;
  }

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--primary', tokens.primary);
  rootStyle.setProperty('--primary-hover', tokens.hover);
  rootStyle.setProperty('--primary-soft', tokens.soft);
  rootStyle.setProperty('--primary-text', tokens.text);
  rootStyle.setProperty('--hero-start', tokens.heroStart);
  rootStyle.setProperty('--hero-end', tokens.heroEnd);
  rootStyle.setProperty('--hero-night-start', tokens.nightStart);
  rootStyle.setProperty('--hero-night-end', tokens.nightEnd);
  rootStyle.setProperty('--fab-start', tokens.fabStart);
  rootStyle.setProperty('--fab-end', tokens.fabEnd);
  rootStyle.setProperty('--brand-start', tokens.heroStart);
  rootStyle.setProperty('--brand-end', tokens.heroEnd);
  rootStyle.setProperty('--brand-icon', tokens.brandIcon);

  // Dynamic Material 3 LOG BOOK logo colors reactive to chosen accent / Material You
  const logoStart = tokens.fabEnd || tokens.primary;
  const logoEnd = tokens.heroEnd || tokens.heroStart;
  const logoO = tokens.brandIcon || '#99f6e4';
  rootStyle.setProperty('--logo-start', logoStart);
  rootStyle.setProperty('--logo-end', logoEnd);
  rootStyle.setProperty('--logo-o', logoO);

  // Dynamically recolor browser SVG favicon + PNG/Apple-touch icons to match chosen accent
  try {
    const favSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${logoStart}"/><stop offset="100%" stop-color="${logoEnd}"/></linearGradient><clipPath id="c"><rect width="100" height="100" rx="26"/></clipPath></defs><g clip-path="url(#c)"><rect width="100" height="100" fill="url(#g)"/><circle cx="88" cy="10" r="38" fill="#fff" fill-opacity="0.16"/><circle cx="12" cy="94" r="42" fill="#000" fill-opacity="0.2"/><path fill="#fff" d="M17,26.5 H22.2 V43.8 H31.2 V48.5 H17 Z"/><circle cx="46.2" cy="37.5" r="8.6" fill="none" stroke="${logoO}" stroke-width="5.2"/><path fill="none" stroke="#fff" stroke-width="5.2" d="M78.3,32.2 A8.6,8.6 0 1 0 80.06,38.25"/><rect x="72" y="36.4" width="10.6" height="4.2" rx="0.6" fill="#fff"/><path fill="none" stroke="#fff" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" d="M18.2,56.5 V73.8 M18.2,56.5 H23.6 A4.25,4.25 0 0 1 23.6,65 H18.2 M24,65 A4.4,4.4 0 0 1 24,73.8 H18.2"/><circle cx="40.5" cy="65.15" r="7.9" fill="none" stroke="#fff" stroke-width="2.15"/><circle cx="60.8" cy="65.15" r="7.9" fill="none" stroke="#fff" stroke-width="2.15"/><path fill="none" stroke="#fff" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" d="M73.6,56.5 V73.8 M82,56.5 L73.6,66 M76.2,63.1 L82,73.8"/></g></svg>`;
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(favSvg)}`;
    const favLink = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    if (favLink) {
      favLink.setAttribute('href', svgDataUrl);
    }
    if (!isAndroidApp()) {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 192;
          canvas.height = 192;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, 192, 192);
            const pngUrl = canvas.toDataURL('image/png');
            const pngLink = document.querySelector('link[rel="icon"][type="image/png"]');
            if (pngLink) pngLink.setAttribute('href', pngUrl);
            const appleLink = document.querySelector('link[rel="apple-touch-icon"]');
            if (appleLink) appleLink.setAttribute('href', pngUrl);
          }
        } catch (_) {}
      };
      img.src = svgDataUrl;
    }
  } catch (_) {}

  // Sync browser & Android status bar seamlessly to the PICU Logbook top banner color
  const statusHex = tokens.heroStart;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.setAttribute('content', statusHex);
  });
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.setStatusBarColor === 'function') {
      window.AndroidBridge.setStatusBarColor(statusHex, isDark);
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.setAppIconTheme === 'function') {
      const iconKey = s.materialSync
        ? 'material'
        : (COLOR_PALETTES[s.accentColor] ? s.accentColor : 'teal');
      window.AndroidBridge.setAppIconTheme(iconKey);
    }
  } catch (_) {}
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
  if (state.syncing) return { label: 'Syncing', dotClass: 'dirty', mode: 'syncing' };

  if (cfg.storageMode === 'google_drive') {
    if (state.lastSyncError) {
      return { label: 'Sync Error', dotClass: 'dirty', mode: 'google_drive' };
    }
    if (hasNativeAndroidGoogleAuth()) {
      return {
        label: cfg.dirty ? 'Pending' : 'Google Drive',
        dotClass: cfg.dirty ? 'dirty' : '',
        mode: 'google_drive'
      };
    }
    const active = isGoogleConnected();
    return {
      label: active ? (cfg.dirty ? 'Pending' : 'Google Drive') : 'Reconnect',
      dotClass: active && !cfg.dirty ? '' : 'dirty',
      mode: 'google_drive'
    };
  }

  return { label: 'Local Only', dotClass: 'local', mode: 'local' };
}

function isSyncConfigured() {
  const cfg = state.syncConfig || {};
  return Boolean(
    cfg.storageMode === 'google_drive' ||
    isGoogleConnected() ||
    cfg.googleEmail
  );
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
        <div class="brand-mark">${renderLogoSvg('sidebar')}</div>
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
        <button class="side-btn" data-action="open-appearance">
          ${UI_ICONS.palette}
          <span>UI &amp; Theme</span>
        </button>
        <button class="side-btn" data-action="toggle-theme">
          ${dark ? UI_ICONS.sun : UI_ICONS.moon}
          <span>${dark ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>
    </aside>

    <div class="app-body">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand-mini">
            <div class="brand-mark">${renderLogoSvg('topbar')}</div>
            <div>
              <div class="brand-title">PICU Logbook</div>
            </div>
          </div>
          <div class="topbar-actions">
            <button class="sync-pill" data-action="quick-sync" title="Sync status & account settings">
              <span class="sync-dot ${syncPill.dotClass}"></span>
              <span>${esc(syncPill.label)}</span>
            </button>
            <button class="icon-btn" data-action="open-appearance" title="UI Colors, Theme & Material Sync" aria-label="Appearance settings">
              ${UI_ICONS.palette}
            </button>
            <button class="icon-btn" data-action="toggle-theme" title="Quick Toggle Light / Dark Mode" aria-label="Toggle theme">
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

  const shift = state.settings?.autoShiftMode === false
    ? (state.settings?.defaultShiftMode === 'Night' ? 'Night' : 'Day')
    : detectCurrentShift();
  state.currentShift = shift;
  const isNightShift = shift === 'Night';
  const hour = new Date().getHours();
  const greet = isNightShift
    ? 'Night Shift'
    : (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');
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
    <section class="hero-card ${isNightShift ? 'shift-night' : 'shift-day'}">
      <div class="hero-top">
        <h1 class="hero-greeting">${greet}${esc(clinicianName)}</h1>
        <div class="shift-badge">
          ${isNightShift ? '☾ Night Shift' : '☀ Day Shift'}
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
          <div class="hero-stat-lbl">CPD &amp; QI</div>
        </div>
      </div>
    </section>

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

function renderAppearanceControls() {
  const s = state.settings || {};
  const themePref = s.theme === 'auto' ? 'system' : (s.theme || 'system');
  const activeAccent = s.accentColor || 'teal';
  const matSync = Boolean(s.materialSync);
  const autoShift = s.autoShiftMode !== false;

  const matBadge = matSync
    ? (state.materialSource === 'android_you'
        ? 'Android Material You Synced'
        : state.materialSource === 'os_accent'
          ? 'System Accent Synced'
          : 'Material 3 Tonal Active')
    : 'Custom Palette';

  return `
    <div style="margin-bottom:14px">
      <div class="field-label" style="margin-bottom:7px">Theme Mode</div>
      <div class="segmented" role="radiogroup" aria-label="Theme Mode">
        ${[
          ['light', '☀ Light'],
          ['dark', '☾ Dark'],
          ['system', '◐ System']
        ].map(([id, label]) => `
          <button type="button" class="seg-btn ${themePref === id ? 'active' : ''}" data-set-theme="${id}">${label}</button>
        `).join('')}
      </div>
    </div>

    <div class="toggle-row">
      <div class="toggle-info">
        <strong>Auto Day / Night Shift Homepage (8 AM / 8 PM)</strong>
        <span>Automatically switches homepage &amp; default shift to Day at 08:00 and Night at 20:00</span>
      </div>
      <label class="switch">
        <input type="checkbox" id="toggle-autoshift" ${autoShift ? 'checked' : ''} />
        <span class="switch-slider"></span>
      </label>
    </div>

    ${!autoShift ? `
      <div style="margin:6px 0 10px">
        <div class="segmented" role="radiogroup" aria-label="Manual Homepage Shift">
          <button type="button" class="seg-btn ${s.defaultShiftMode !== 'Night' ? 'active' : ''}" data-set-shift="Day">☀ Day Shift</button>
          <button type="button" class="seg-btn ${s.defaultShiftMode === 'Night' ? 'active' : ''}" data-set-shift="Night">☾ Night Shift</button>
        </div>
      </div>
    ` : ''}

    <div class="toggle-row">
      <div class="toggle-info">
        <strong>Material Colors Sync</strong>
        <span>${isAndroidApp() ? 'Sync live Android 12+ Material You wallpaper colors' : 'Sync OS Material / system accent color dynamically'} (${esc(matBadge)})</span>
      </div>
      <label class="switch">
        <input type="checkbox" id="toggle-material-sync" ${matSync ? 'checked' : ''} />
        <span class="switch-slider"></span>
      </label>
    </div>

    ${matSync && state.materialSource !== 'android_you' ? `
      <div style="margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;gap:10px">
        <span style="font-size:12.5px;color:var(--text-secondary)">Material 3 Seed Color (Web / iOS fallback)</span>
        <input type="color" id="material-seed-picker" value="${esc(s.materialSeed || '#0f766e')}" style="width:40px;height:32px;border:none;background:transparent;cursor:pointer" />
      </div>
    ` : ''}

    <div style="margin-top:12px;${matSync ? 'opacity:0.45;pointer-events:none' : ''}">
      <div class="field-label">UI Accent Color</div>
      <div class="swatch-grid">
        ${Object.entries(COLOR_PALETTES).map(([id, pal]) => `
          <button type="button" class="color-swatch ${activeAccent === id ? 'active' : ''}" data-set-accent="${id}">
            <span class="swatch-dot" style="background:${pal.swatch}"></span>
            <span>${esc(pal.name)}</span>
          </button>
        `).join('')}
      </div>
      ${isAndroidApp() ? `
        <p style="font-size:11.5px;color:var(--text-muted);margin:8px 0 0">
          App launcher icon updates automatically to match your last chosen theme colour when you leave the app.
        </p>
      ` : ''}
    </div>
  `;
}

// ================= RENDERING: ACCOUNT & CLOUD SYNC =================

function renderAccount() {
  const p = state.profile || {};
  const cfg = state.syncConfig || {};
  const gConnected = isGoogleConnected();
  const onAndroid = isAndroidApp();
  const nativeAndroidAuth = hasNativeAndroidGoogleAuth();
  const nativeInfo = nativeAndroidAuth ? getNativeAndroidGoogleInfo() : null;
  const googleActive = cfg.storageMode === 'google_drive';
  const activeEmail = cfg.googleEmail || nativeInfo?.email || '';
  const initials = (p.name || 'DR').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const displayOrigin = onAndroid ? WEB_OAUTH_ORIGIN : window.location.origin;

  let googleStatusText = nativeAndroidAuth
    ? 'Use the Google Account on this phone — no setup needed'
    : 'Connect your personal Google Drive';
  let googleBadgeLabel = 'Off';
  let googleBadgeActive = false;

  if (nativeAndroidAuth) {
    if (googleActive) {
      const syncedPart = cfg.googleLastSyncAt
        ? (cfg.dirty ? `Pending sync · Last ${formatTimeAgo(cfg.googleLastSyncAt)}` : `Auto-synced ${formatTimeAgo(cfg.googleLastSyncAt)}`)
        : 'Auto-sync active';
      googleStatusText = `${activeEmail || 'Google Account'} · ${syncedPart}`;
      googleBadgeLabel = 'Auto-Sync On';
      googleBadgeActive = true;
    }
  } else {
    if (gConnected) {
      googleStatusText = `${cfg.googleEmail || 'Google Account'} · Synced ${formatTimeAgo(cfg.googleLastSyncAt)}`;
      googleBadgeLabel = 'Connected';
      googleBadgeActive = true;
    } else if (googleActive && cfg.googleEmail) {
      googleStatusText = `${cfg.googleEmail} · Session expired, tap Sign in to sync`;
      googleBadgeLabel = 'Reconnect';
      googleBadgeActive = false;
    } else if (cfg.googleClientId) {
      googleStatusText = 'Ready — tap Sign in with Google to sync';
      googleBadgeLabel = 'Ready';
      googleBadgeActive = false;
    }
  }

  return `
    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Backup &amp; Storage</h3>
          <p class="panel-sub">Choose automatic Google Account backup or keep logs strictly on this device.</p>
        </div>
      </div>

      <!-- 1. Google Account Backup (WhatsApp-style 1-click on Android) -->
      <div class="sync-card">
        <div class="sync-card-head">
          <div class="sync-provider-id">
            <div class="sync-provider-icon" style="background:rgba(37,99,235,0.12);color:#2563eb">
              ${UI_ICONS.gdrive}
            </div>
            <div>
              <div class="sync-provider-title">Google Account Backup</div>
              <div class="sync-provider-meta">${esc(googleStatusText)}</div>
            </div>
          </div>
          <span class="provider-badge ${googleBadgeActive ? 'connected' : 'idle'}">
            ${esc(googleBadgeLabel)}
          </span>
        </div>

        ${nativeAndroidAuth ? `
          ${googleActive ? `
            <p class="sync-desc">
              Every new entry, edit, or deletion automatically backs up to <code>PICU-Logbook-Sync.json</code> in your Google Drive—even without the Google Drive app installed.
            </p>
            <div class="toggle-row" style="padding:4px 0 10px">
              <div class="toggle-info">
                <strong>Auto-sync on every change</strong>
                <span>Sync automatically whenever you log, edit, or delete</span>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-autosync" ${cfg.autoSync !== false ? 'checked' : ''} />
                <span class="switch-slider"></span>
              </label>
            </div>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" data-action="android-google-sync" ${state.syncing ? 'disabled' : ''}>
                ${state.syncing ? 'Backing up...' : 'Back Up Now'}
              </button>
              <button class="btn btn-secondary btn-sm" data-action="android-google-switch" ${state.syncing ? 'disabled' : ''}>
                Change Account
              </button>
              <button class="btn btn-subtle btn-sm" style="color:var(--danger)" data-action="disconnect-sync">
                Save Locally Only
              </button>
            </div>
            ${state.lastSyncError ? `
              <div class="info-banner warning" style="margin-top:10px;flex-direction:column;align-items:stretch;gap:6px">
                <div style="font-size:12.5px;line-height:1.45">
                  <strong>Last sync issue:</strong> ${esc(state.lastSyncError)}
                </div>
                <div class="row-wrap">
                  <button class="btn btn-primary btn-sm" data-action="android-google-sync">Retry Backup Now</button>
                </div>
              </div>
            ` : ''}
          ` : `
            <p class="sync-desc">
              Tap once to choose the Google Account already signed in on your phone and grant Drive backup permission. All changes sync automatically—no configuration or Google Drive app needed.
            </p>
            <div class="row-wrap">
              <button class="btn btn-primary btn-sm" data-action="android-google-connect" ${state.syncing ? 'disabled' : ''}>
                ${state.syncing ? 'Connecting...' : 'Back up to Google Account'}
              </button>
            </div>
          `}

          ${state.androidAuthSetupInfo ? `
            <div class="info-banner warning" style="margin-top:12px;flex-direction:column;align-items:stretch;gap:8px">
              <div style="font-size:12.5px;line-height:1.45">
                <strong>Google Cloud Registration Required${state.androidAuthSetupInfo.statusCode ? ` (Code ${esc(state.androidAuthSetupInfo.statusCode)})` : ''}:</strong>
                ${state.androidAuthSetupInfo.rawError ? `<div style="margin-top:3px;opacity:0.85">${esc(state.androidAuthSetupInfo.rawError)}</div>` : ''}
                <div style="margin-top:4px">Register this app once in <strong>Google Cloud Console</strong> (enable <strong>Google Drive API</strong> → <strong>OAuth Consent Screen</strong> → add your Gmail as Test User → <strong>Credentials → Create OAuth Client ID → Android</strong>):</div>
              </div>
              <div class="code-box">
                <span>${esc(state.androidAuthSetupInfo.packageName)}</span>
                <button type="button" class="btn btn-subtle btn-sm" data-copy="${esc(state.androidAuthSetupInfo.packageName)}">Copy</button>
              </div>
              ${state.androidAuthSetupInfo.sha1 ? `
                <div class="code-box">
                  <span style="font-size:11px;word-break:break-all">${esc(state.androidAuthSetupInfo.sha1)}</span>
                  <button type="button" class="btn btn-subtle btn-sm" data-copy="${esc(state.androidAuthSetupInfo.sha1)}">Copy SHA-1</button>
                </div>
              ` : ''}
            </div>
          ` : ''}
        ` : `
          <p class="sync-desc">
            Syncs a private <code>PICU-Logbook-Sync.json</code> directly to your Google Drive using the restricted <code>drive.file</code> scope.
          </p>
          ${cfg.googleClientId ? `
            <div class="toggle-row" style="padding:4px 0 10px">
              <div class="toggle-info">
                <strong>Auto-sync on every change</strong>
                <span>Automatically sync changes when signed in to Google Drive</span>
              </div>
              <label class="switch">
                <input type="checkbox" id="toggle-autosync" ${cfg.autoSync !== false ? 'checked' : ''} />
                <span class="switch-slider"></span>
              </label>
            </div>
            <div class="row-wrap" style="margin-bottom:8px">
              ${gConnected ? `
                <button class="btn btn-primary btn-sm" data-action="google-sync" ${state.syncing ? 'disabled' : ''}>
                  ${state.syncing ? 'Syncing...' : 'Back Up Now'}
                </button>
                <button class="btn btn-secondary btn-sm" data-action="google-connect" ${state.syncing ? 'disabled' : ''}>
                  Switch Account
                </button>
              ` : `
                <button class="btn btn-primary btn-sm" data-action="google-connect" ${state.syncing ? 'disabled' : ''}>
                  ${state.syncing ? 'Signing in...' : 'Sign in with Google'}
                </button>
              `}
              ${(gConnected || googleActive || cfg.googleEmail) ? `
                <button class="btn btn-subtle btn-sm" style="color:var(--danger)" data-action="disconnect-sync">
                  Save Locally Only
                </button>
              ` : ''}
            </div>
            <details class="setup-guide">
              <summary>Change or Remove Google OAuth Client ID</summary>
              <div class="field-wrap" style="margin:10px 0">
                <label class="field-label">Google OAuth Web Client ID</label>
                <input id="google-client-id" class="input" placeholder="1234567890-xxxx.apps.googleusercontent.com" value="${esc(cfg.googleClientId)}" />
              </div>
              <div class="row-wrap" style="margin-bottom:8px">
                <button class="btn btn-primary btn-sm" data-action="google-connect">Save &amp; Sign in</button>
                <button class="btn btn-subtle btn-sm" style="color:var(--danger)" data-action="google-clear-client">Remove Client ID</button>
              </div>
            </details>
          ` : `
            <div class="field-wrap" style="margin:8px 0 10px">
              <label class="field-label">Google OAuth Web Client ID</label>
              <input id="google-client-id" class="input" placeholder="1234567890-xxxx.apps.googleusercontent.com" value="${esc(cfg.googleClientId)}" />
            </div>
            <div class="row-wrap" style="margin-bottom:8px">
              <button class="btn btn-primary btn-sm" data-action="google-connect" ${state.syncing ? 'disabled' : ''}>
                ${state.syncing ? 'Opening Google...' : 'Save &amp; Sign in with Google'}
              </button>
            </div>
            <details class="setup-guide">
              <summary>Web Google Cloud Setup Guide (1-time)</summary>
              <ol>
                <li>Enable <strong>Google Drive API</strong> in Google Cloud Console.</li>
                <li>Create an <strong>OAuth Client ID (Web Application)</strong> and add this Authorized JavaScript Origin:
                  <div class="code-box" style="margin-top:6px">
                    <span>${esc(displayOrigin)}</span>
                    <button type="button" class="btn btn-subtle btn-sm" data-copy="${esc(displayOrigin)}">Copy</button>
                  </div>
                </li>
                <li>Paste your Client ID above and tap <strong>Save &amp; Sign in</strong>.</li>
              </ol>
            </details>
          `}
        `}
      </div>

      <!-- 2. Local On-Device Storage & Manual File Backup -->
      <div class="sync-card">
        <div class="sync-card-head">
          <div class="sync-provider-id">
            <div class="sync-provider-icon" style="background:var(--primary-soft);color:var(--primary)">
              ${UI_ICONS.device}
            </div>
            <div>
              <div class="sync-provider-title">Save Locally (On-Device)</div>
              <div class="sync-provider-meta">${state.storageStats.count} entries · ${formatBytes(state.storageStats.jsonBytes)} · Offline-first</div>
            </div>
          </div>
          <span class="provider-badge ${!googleActive ? 'connected' : 'idle'}">
            ${!googleActive ? 'Active Mode' : (state.storagePersisted ? 'Local Copy' : 'Offline Cache')}
          </span>
        </div>
        <p class="sync-desc">
          Your full logbook is always stored privately on this device and works 100% offline. You can also export or restore a portable JSON backup anytime.
        </p>
        <div class="row-wrap">
          ${googleActive ? `
            <button class="btn btn-secondary btn-sm" data-action="disconnect-sync">Use Local Only</button>
          ` : ''}
          <button class="btn btn-secondary btn-sm" data-action="${onAndroid ? 'export-json' : 'drive-backup-save'}">Export Backup File</button>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            Restore &amp; Merge
            <input type="file" id="${onAndroid ? 'android-import-input' : 'icloud-import-input'}" accept=".json,.picubook.json,application/json" hidden />
          </label>
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div>
          <h3 class="panel-title">Appearance, Theme &amp; Shift Mode</h3>
          <p class="panel-sub">Light/Dark/System theme, UI color palettes, Material sync, and automatic 8 AM / 8 PM shifts.</p>
        </div>
        <span class="provider-badge connected">${esc(state.currentShift)} Shift</span>
      </div>
      ${renderAppearanceControls()}
    </section>

    <section class="panel">
      <div class="panel-header">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="avatar-circle">
            ${p.avatarUrl ? `<img src="${esc(p.avatarUrl)}" alt="Profile" />` : esc(initials)}
          </div>
          <div>
            <h3 class="panel-title">${esc(p.name || 'Clinician Profile')}</h3>
            <p class="panel-sub">${esc(p.email || p.role || 'Used on ARCP Portfolio printouts')}</p>
          </div>
        </div>
        <span class="provider-badge ${p.authProvider === 'google' ? 'connected' : 'idle'}">
          ${p.authProvider === 'google' ? 'Google Linked' : 'Local Profile'}
        </span>
      </div>

      <form id="profile-form" class="form-grid">
        <div class="field-wrap">
          <label class="field-label">Full Name</label>
          <input class="input" name="name" placeholder="Dr. A. Sharma" value="${esc(p.name)}" />
        </div>
        <div class="field-wrap">
          <label class="field-label">Grade / Role</label>
          <select class="select" name="rolePreset" id="profile-role-preset">
            ${PRESET_ROLES.map((r) => `
              <option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>
            `).join('')}
            <option value="__custom__" ${p.role && !PRESET_ROLES.includes(p.role) ? 'selected' : ''}>Custom role…</option>
          </select>
        </div>
        <div class="field-wrap" id="profile-custom-role-wrap" style="${p.role && !PRESET_ROLES.includes(p.role) ? '' : 'display:none'}">
          <label class="field-label">Custom Role</label>
          <input class="input" id="profile-custom-role" name="customRole" placeholder="e.g. ST3 Paediatrics, ECMO Fellow" value="${esc(p.role && !PRESET_ROLES.includes(p.role) ? p.role : '')}" ${p.role && !PRESET_ROLES.includes(p.role) ? 'required' : ''} />
        </div>
        <div class="field-wrap">
          <label class="field-label">Hospital / PICU Unit</label>
          <input class="input" name="unit" placeholder="e.g. Regional PICU" value="${esc(p.unit)}" />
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
          <h3 class="panel-title">Privacy &amp; Data Management</h3>
        </div>
      </div>
      <div class="action-list">
        <button type="button" class="action-row" data-action="open-privacy">
          <div>
            <strong>Privacy Policy &amp; Clinical Disclaimer</strong>
            <span>Zero PHI policy, educational portfolio notice &amp; data rights</span>
          </div>
          ${UI_ICONS.chevron}
        </button>
        <button type="button" class="action-row" data-action="export-json">
          <div>
            <strong>Export Full JSON Backup</strong>
            <span>Download all entries &amp; attachments as a portable file</span>
          </div>
          ${UI_ICONS.chevron}
        </button>
        <button type="button" class="action-row" data-action="load-samples">
          <div>
            <strong>Load Sample PICU Cases</strong>
            <span>Add 9 anonymized example entries to preview Portfolio charts</span>
          </div>
          ${UI_ICONS.chevron}
        </button>
        <button type="button" class="action-row danger" data-action="wipe-all">
          <div>
            <strong>Erase All Local Data</strong>
            <span>Permanently clear entries from this device</span>
          </div>
          ${UI_ICONS.chevron}
        </button>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="brand-mark" style="width:44px;height:44px;border-radius:12px">${renderLogoSvg('about')}</div>
          <div>
            <h3 class="panel-title">About PICU Logbook</h3>
            <p class="panel-sub">Developed for PICU trainees and doctors</p>
          </div>
        </div>
        <span class="provider-badge connected">v${esc(APP_VERSION)}</span>
      </div>

      <p class="sync-desc" style="margin-bottom:12px">
        An offline-first clinical logbook and ARCP training portfolio built for Paediatric Intensive Care Unit trainees, grid registrars, fellows, and consultants to document daily procedures, cases, transports, and learning securely.
      </p>

      ${state.updateStatus ? `
        <div class="sync-card" style="margin-bottom:12px;border-color:${state.updateStatus.state === 'available' ? 'var(--primary)' : 'var(--border)'}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div>
              <strong style="font-size:13.5px;display:block">
                ${state.updateStatus.state === 'available'
                  ? `Update Available: v${esc(state.updateStatus.latestVersion)}`
                  : state.updateStatus.state === 'latest'
                    ? `Up to date (v${esc(APP_VERSION)})`
                    : 'Update Check Unavailable'}
              </strong>
              <span style="font-size:12px;color:var(--text-muted)">${esc(state.updateStatus.message || '')}</span>
            </div>
            ${state.updateStatus.state === 'available' ? `
              <div class="row-wrap">
                ${isAndroidApp() && state.updateStatus.apkUrl ? `
                  <a class="btn btn-primary btn-sm" href="${esc(state.updateStatus.apkUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Download Update (APK)</a>
                ` : !isAndroidApp() ? `
                  <button type="button" class="btn btn-primary btn-sm" data-action="apply-web-update">Update &amp; Reload</button>
                ` : `
                  <a class="btn btn-primary btn-sm" href="${esc(state.updateStatus.releaseUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">View Release</a>
                `}
              </div>
            ` : ''}
          </div>
        </div>
      ` : ''}

      <div class="action-list">
        <button type="button" class="action-row" data-action="check-update" ${state.checkingUpdate ? 'disabled' : ''}>
          <div>
            <strong>${state.checkingUpdate ? 'Checking for Updates...' : 'Check for App Updates'}</strong>
            <span>Current version v${esc(APP_VERSION)} · ${isAndroidApp() ? 'Check latest Android release' : 'Check latest web & PWA build'}</span>
          </div>
          ${UI_ICONS.chevron}
        </button>
        <button type="button" class="action-row" data-action="open-changelog">
          <div>
            <strong>Version History</strong>
            <span>View release notes from v1.0.0 to v${esc(APP_VERSION)}</span>
          </div>
          ${UI_ICONS.chevron}
        </button>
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

  if (state.modal.type === 'appearance') {
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Appearance and Theme Settings">
          <div class="modal-header">
            <h3 class="modal-title">UI Colors &amp; Theme</h3>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body">
            ${renderAppearanceControls()}
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" data-action="close-modal">Done</button>
          </div>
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

  if (state.modal.type === 'sync-switcher') {
    const cfg = state.syncConfig || {};
    const nativeAndroidAuth = hasNativeAndroidGoogleAuth();
    const gConnected = isGoogleConnected();
    const googleActive = cfg.storageMode === 'google_drive';
    const pill = getSyncPillInfo();

    let modeSubtitle = 'All entries stay offline on this device only.';
    if (googleActive) {
      if (nativeAndroidAuth) {
        modeSubtitle = `${cfg.googleEmail || 'Google Account'} · Auto-syncs on every change${cfg.googleLastSyncAt ? ` · Last synced ${formatTimeAgo(cfg.googleLastSyncAt)}` : ''}`;
      } else {
        modeSubtitle = gConnected
          ? `${cfg.googleEmail || 'Google Drive'}${cfg.googleLastSyncAt ? ` · Synced ${formatTimeAgo(cfg.googleLastSyncAt)}` : ''}`
          : `${cfg.googleEmail ? `${cfg.googleEmail} · ` : ''}Session expired — tap Sync to sign in`;
      }
    }

    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Backup and Storage Mode" style="max-width:460px">
          <div class="modal-header">
            <div class="modal-title-group">
              <h3 class="modal-title">Backup &amp; Storage</h3>
              <span class="provider-badge ${googleActive ? 'connected' : 'idle'}">${esc(pill.label)}</span>
            </div>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body">
            <div class="sync-card" style="margin-bottom:12px">
              <div style="font-size:13.5px;font-weight:700;margin-bottom:3px">${googleActive ? 'Google Account Backup (Auto-Sync)' : 'Saving Locally Only'}</div>
              <div style="font-size:12.5px;color:var(--text-secondary);line-height:1.45">${esc(modeSubtitle)}</div>
              ${state.lastSyncError ? `
                <div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(217,119,6,0.12);color:var(--warning);font-size:12px;line-height:1.4">
                  <strong>Sync issue:</strong> ${esc(state.lastSyncError)}
                </div>
              ` : ''}
            </div>

            <div class="action-list">
              ${nativeAndroidAuth ? `
                ${googleActive ? `
                  <button type="button" class="action-row" data-action="android-google-sync">
                    <div>
                      <strong>Back Up to Google Drive Now</strong>
                      <span>Sync ${esc(cfg.googleEmail || 'your Google Account')} immediately</span>
                    </div>
                    ${UI_ICONS.chevron}
                  </button>
                  <button type="button" class="action-row" data-action="android-google-switch">
                    <div>
                      <strong>Change Google Account</strong>
                      <span>Pick another Google Account signed in on this phone</span>
                    </div>
                    ${UI_ICONS.chevron}
                  </button>
                  <button type="button" class="action-row danger" data-action="disconnect-sync">
                    <div>
                      <strong>Save Locally Only</strong>
                      <span>Turn off Google Drive backup and store strictly on this device</span>
                    </div>
                    ${UI_ICONS.chevron}
                  </button>
                ` : `
                  <button type="button" class="action-row" data-action="android-google-connect">
                    <div>
                      <strong>Back up to Google Account</strong>
                      <span>1-tap permission using your phone&apos;s Google Account — auto-syncs every change</span>
                    </div>
                    ${UI_ICONS.chevron}
                  </button>
                `}
              ` : `
                ${cfg.googleClientId ? `
                  <button type="button" class="action-row" data-action="google-sync">
                    <div>
                      <strong>${gConnected ? 'Back Up to Google Drive Now' : 'Sign in &amp; Sync Google Drive'}</strong>
                      <span>${esc(cfg.googleEmail || 'Direct cloud sync to Google Drive')}</span>
                    </div>
                    ${UI_ICONS.chevron}
                  </button>
                  ${googleActive ? `
                    <button type="button" class="action-row danger" data-action="disconnect-sync">
                      <div>
                        <strong>Save Locally Only</strong>
                        <span>Turn off Google Drive sync and store strictly on this device</span>
                      </div>
                      ${UI_ICONS.chevron}
                    </button>
                  ` : ''}
                ` : `
                  <button type="button" class="action-row" data-action="open-sync-tab">
                    <div>
                      <strong>Connect Google Drive</strong>
                      <span>Set up direct cloud sync to your Google Drive</span>
                    </div>
                    ${UI_ICONS.chevron}
                  </button>
                `}
              `}

              <button type="button" class="action-row" data-action="open-sync-tab">
                <div>
                  <strong>Open Backup &amp; Storage Settings</strong>
                  <span>Manage Google backup, export JSON, or restore entries</span>
                </div>
                ${UI_ICONS.chevron}
              </button>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-subtle" data-action="close-modal">Close</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.modal.type === 'changelog') {
    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="true">
        <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Version History">
          <div class="modal-header">
            <div class="modal-title-group">
              <h3 class="modal-title">Version History</h3>
              <span class="provider-badge connected">v${esc(APP_VERSION)}</span>
            </div>
            <button class="icon-btn" data-action="close-modal" aria-label="Close">${UI_ICONS.close}</button>
          </div>
          <div class="modal-body">
            ${VERSION_HISTORY.map((rel, idx) => `
              <div class="sync-card" style="margin-bottom:10px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
                  <strong style="font-size:14.5px;color:${idx === 0 ? 'var(--primary)' : 'var(--text)'}">v${esc(rel.version)}${idx === 0 ? ' (Current)' : ''}</strong>
                  <span style="font-size:12px;color:var(--text-muted)">${esc(rel.date)}</span>
                </div>
                <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-secondary);line-height:1.5">
                  ${rel.highlights.map((h) => `<li style="margin-bottom:3px">${esc(h)}</li>`).join('')}
                </ul>
              </div>
            `).join('')}
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" data-action="close-modal">Close</button>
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
            <p><strong>4. Optional User-Controlled Cloud Sync:</strong> If you enable Google Drive sync (<code>drive.file</code> scope) or save backup files to your personal Google Drive, data is transferred directly from your device to your personal account under your credentials. You may disconnect your account or permanently erase all local data at any time from the Sync &amp; Account tab.</p>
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
      draft.shift = state.currentShift || detectCurrentShift();
    }
  } else {
    draft = {
      date: getTodayISO(),
      shift: state.currentShift || detectCurrentShift(),
      ageUnit: 'Months'
    };
    if (cat.id === 'academics' || cat.id === 'transports') {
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
    const body = document.querySelector('#modal-root .modal-body');
    if (body) body.scrollTop = 0;
    // Only auto-focus title on non-touch desktop when title is the very first field (avoids jumping down Transport form)
    const isTitleFirst = cat.fields?.[0]?.key === 'title';
    if (!existingEntry && !isAndroidApp() && isTitleFirst) {
      const firstInput = document.querySelector('#entry-form input[data-field="title"]');
      if (firstInput) firstInput.focus();
    }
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

  triggerBackgroundAutoSync();
  return saved;
}

async function triggerBackgroundAutoSync({ silent = true } = {}) {
  const cfg = state.syncConfig || {};
  if (cfg.storageMode !== 'google_drive' || cfg.autoSync === false) return null;
  if (!navigator.onLine) return null;

  state.syncing = true;
  render();
  try {
    const syncRes = await maybeAutoSync();
    if (syncRes) {
      state.androidAuthSetupInfo = null;
      state.lastSyncError = null;
      await reloadAll();
      if (!silent) showToast('Backed up to Google Drive', 'success');
    }
    return syncRes;
  } catch (err) {
    if (err.message !== 'Cancelled') {
      state.lastSyncError = err.message || 'Auto-sync failed';
    }
    if (err.developerSetupRequired) {
      state.androidAuthSetupInfo = {
        packageName: err.packageName || 'com.piculogbook.app',
        sha1: err.sha1 || '',
        statusCode: err.statusCode || 10,
        rawError: err.rawError || err.message || ''
      };
    }
    console.warn('Auto-sync skipped:', err.message);
    return null;
  } finally {
    state.syncing = false;
    await reloadAll();
  }
}

async function checkForAppUpdate() {
  if (state.checkingUpdate) return;
  state.checkingUpdate = true;
  render();
  try {
    // Trigger PWA Service Worker update check in parallel when on web
    if ('serviceWorker' in navigator && !isAndroidApp()) {
      navigator.serviceWorker.getRegistrations()
        .then((regs) => regs.forEach((r) => r.update().catch(() => {})))
        .catch(() => {});
    }

    const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store'
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const latestTag = String(data.tag_name || '').replace(/^v/i, '') || APP_VERSION;
    const apkAsset = Array.isArray(data.assets)
      ? data.assets.find((a) => /\.apk$/i.test(a.name || ''))
      : null;

    if (compareSemver(latestTag, APP_VERSION) > 0) {
      state.updateStatus = {
        state: 'available',
        latestVersion: latestTag,
        releaseUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
        apkUrl: apkAsset?.browser_download_url || null,
        message: data.name || `New release v${latestTag} is ready to install.`,
        checkedAt: new Date().toISOString()
      };
      showToast(`Update v${latestTag} available!`, 'success');
    } else {
      state.updateStatus = {
        state: 'latest',
        latestVersion: latestTag,
        releaseUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases`,
        message: 'You are running the latest version of PICU Logbook.',
        checkedAt: new Date().toISOString()
      };
      showToast(`PICU Logbook v${APP_VERSION} is up to date`, 'success');
    }
  } catch (err) {
    state.updateStatus = {
      state: 'error',
      message: navigator.onLine
        ? 'Could not reach GitHub Releases right now. Try again shortly.'
        : 'You are currently offline. Connect to the internet to check for updates.',
      checkedAt: new Date().toISOString()
    };
    showToast('Unable to check for updates', 'error');
  } finally {
    state.checkingUpdate = false;
    render();
  }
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
        triggerBackgroundAutoSync();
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

  // Theme & Accent color selectors
  if (target.dataset.setTheme) {
    const nextTheme = target.dataset.setTheme;
    await saveSettings({ theme: nextTheme });
    state.settings = { ...state.settings, theme: nextTheme };
    applyTheme();
    render();
    showToast(`Theme set to ${nextTheme.charAt(0).toUpperCase() + nextTheme.slice(1)}`);
    return;
  }
  if (target.dataset.setAccent) {
    const nextAccent = target.dataset.setAccent;
    await saveSettings({ accentColor: nextAccent, materialSync: false });
    state.settings = { ...state.settings, accentColor: nextAccent, materialSync: false };
    applyTheme();
    render();
    showToast(`Accent set to ${COLOR_PALETTES[nextAccent]?.name || nextAccent}`);
    return;
  }
  if (target.dataset.setShift) {
    const nextShift = target.dataset.setShift;
    await saveSettings({ defaultShiftMode: nextShift, autoShiftMode: false });
    state.settings = { ...state.settings, defaultShiftMode: nextShift, autoShiftMode: false };
    applyTheme();
    render();
    showToast(`Homepage switched to ${nextShift} Shift`);
    return;
  }

  // Named actions
  const action = target.dataset.action;
  if (!action) return;

  if (action === 'open-picker') {
    state.modal = { type: 'picker' };
    renderModal();
  } else if (action === 'open-appearance') {
    state.modal = { type: 'appearance' };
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
  } else if (action === 'open-changelog') {
    state.modal = { type: 'changelog' };
    renderModal();
  } else if (action === 'check-update') {
    await checkForAppUpdate();
  } else if (action === 'apply-web-update') {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (_) {}
    window.location.reload();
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
    state.modal = { type: 'sync-switcher' };
    renderModal();
  } else if (action === 'open-sync-tab') {
    state.modal = null;
    state.tab = 'account';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else if (action === 'android-google-connect') {
    state.modal = null;
    try {
      // First connect uses native Play Services AuthorizationClient directly (1-step account + Drive consent!)
      const res = await runWithSyncSpinner(() =>
        syncWithGoogleDrive({ interactive: true, pickAccount: false })
      );
      state.androidAuthSetupInfo = null;
      state.lastSyncError = null;
      showToast(`Google Drive backup active (+${res.added} restored, synced)`, 'success');
    } catch (err) {
      if (err.developerSetupRequired) {
        state.androidAuthSetupInfo = {
          packageName: err.packageName || 'com.piculogbook.app',
          sha1: err.sha1 || '',
          statusCode: err.statusCode || 10,
          rawError: err.rawError || err.message || ''
        };
        state.tab = 'account';
        render();
        showToast('Google Cloud Android registration needed (see Backup & Storage)', 'error');
      } else if (err.message !== 'Cancelled') {
        state.lastSyncError = err.message;
        render();
        showToast(err.message, 'error');
      }
    }
  } else if (action === 'android-google-switch') {
    state.modal = null;
    try {
      const res = await runWithSyncSpinner(() =>
        syncWithGoogleDrive({ interactive: true, pickAccount: true })
      );
      state.androidAuthSetupInfo = null;
      state.lastSyncError = null;
      showToast(`Switched Google Account & synced (+${res.added} restored)`, 'success');
    } catch (err) {
      if (err.developerSetupRequired) {
        state.androidAuthSetupInfo = {
          packageName: err.packageName || 'com.piculogbook.app',
          sha1: err.sha1 || '',
          statusCode: err.statusCode || 10,
          rawError: err.rawError || err.message || ''
        };
        state.tab = 'account';
        render();
        showToast('Google Cloud Android registration needed (see Backup & Storage)', 'error');
      } else if (err.message !== 'Cancelled') {
        state.lastSyncError = err.message;
        render();
        showToast(err.message, 'error');
      }
    }
  } else if (action === 'android-google-sync') {
    state.modal = null;
    try {
      const res = await runWithSyncSpinner(() =>
        syncWithGoogleDrive({ interactive: true, pickAccount: false })
      );
      state.androidAuthSetupInfo = null;
      state.lastSyncError = null;
      showToast(`Backed up to Google Drive (+${res.added} new, ${res.updated} updated)`, 'success');
    } catch (err) {
      if (err.developerSetupRequired) {
        state.androidAuthSetupInfo = {
          packageName: err.packageName || 'com.piculogbook.app',
          sha1: err.sha1 || '',
          statusCode: err.statusCode || 10,
          rawError: err.rawError || err.message || ''
        };
        state.tab = 'account';
        render();
        showToast('Google Cloud Android registration needed (see Backup & Storage)', 'error');
      } else if (err.message !== 'Cancelled') {
        state.lastSyncError = err.message;
        render();
        showToast(err.message, 'error');
      }
    }
  } else if (action === 'disconnect-sync') {
    state.modal = null;
    state.androidAuthSetupInfo = null;
    state.lastSyncError = null;
    await disconnectAllSync();
    await reloadAll();
    showToast('Switched to Local Only storage', 'success');
  } else if (action === 'google-connect') {
    state.modal = null;
    const clientId = document.getElementById('google-client-id')?.value || state.syncConfig?.googleClientId || '';
    try {
      await runWithSyncSpinner(async () => {
        await signInGoogle(clientId);
        return syncWithGoogleDrive();
      });
      showToast('Connected & synced with Google Drive!', 'success');
    } catch (err) {
      if (err.message !== 'Cancelled') showToast(err.message, 'error');
    }
  } else if (action === 'google-sync') {
    state.modal = null;
    const clientId = document.getElementById('google-client-id')?.value || state.syncConfig?.googleClientId || '';
    try {
      if (clientId) await saveSyncConfig({ googleClientId: clientId });
      const res = await runWithSyncSpinner(() => syncWithGoogleDrive());
      showToast(`Google Drive synced (+${res.added} added, ${res.updated} updated)`, 'success');
    } catch (err) {
      if (err.message !== 'Cancelled') showToast(err.message, 'error');
    }
  } else if (action === 'google-clear-client') {
    state.modal = null;
    await clearGoogleClientId();
    await reloadAll();
    showToast('Removed Google OAuth Client ID & switched to Local Only');
  } else if (action === 'google-signout') {
    state.modal = null;
    await signOutGoogle();
    await reloadAll();
    showToast('Disconnected from Google Drive');
  } else if (action === 'drive-backup-save') {
    state.modal = null;
    try {
      const res = await runWithSyncSpinner(() => saveBackupFile());
      if (res.method === 'web_share' || res.method === 'android_share') {
        showToast('Choose Google Drive or Files to save your backup', 'success');
      } else if (res.method === 'google_drive_app') {
        showToast('Opened Google Drive to save your backup', 'success');
      } else {
        showToast(`Saved backup ${res.fileName}`, 'success');
      }
    } catch (err) {
      if (err.message !== 'Cancelled') showToast(err.message, 'error');
    }
  } else if (action === 'wipe-all') {
    state.modal = {
      type: 'confirm',
      title: 'Erase All Local Data?',
      message: 'This permanently deletes all PICU Logbook entries stored on this device. Make sure you have exported a backup or synced to Google Drive first.',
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

  if (el.id === 'profile-role-preset') {
    const isCustom = el.value === '__custom__';
    const wrap = document.getElementById('profile-custom-role-wrap');
    const input = document.getElementById('profile-custom-role');
    if (wrap) wrap.style.display = isCustom ? '' : 'none';
    if (input) {
      input.required = isCustom;
      if (isCustom) input.focus();
    }
    return;
  }

  if (el.id === 'toggle-autosync') {
    await saveSyncConfig({ autoSync: el.checked });
    state.syncConfig = { ...state.syncConfig, autoSync: el.checked };
    showToast(el.checked ? 'Auto-sync enabled' : 'Auto-sync paused');
    return;
  }

  if (el.id === 'toggle-material-sync') {
    await saveSettings({ materialSync: el.checked });
    state.settings = { ...state.settings, materialSync: el.checked };
    applyTheme();
    render();
    showToast(el.checked ? 'Material Colors Sync enabled' : 'Using custom UI color palette');
    return;
  }

  if (el.id === 'toggle-autoshift') {
    await saveSettings({ autoShiftMode: el.checked });
    state.settings = { ...state.settings, autoShiftMode: el.checked };
    applyTheme();
    render();
    showToast(el.checked ? 'Auto 8 AM / 8 PM Day & Night shift enabled' : 'Auto shift switch paused');
    return;
  }

  if (el.id === 'material-seed-picker') {
    await saveSettings({ materialSeed: el.value, materialSync: true });
    state.settings = { ...state.settings, materialSeed: el.value, materialSync: true };
    applyTheme();
    render();
    return;
  }

  if ((el.id === 'icloud-import-input' || el.id === 'android-import-input') && el.files?.[0]) {
    try {
      const res = await runWithSyncSpinner(() => importAndMergeFromFile(el.files[0]));
      showToast(`Merged ${res.fileName}: +${res.added} added, ${res.updated} updated`, 'success');
      triggerBackgroundAutoSync();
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
    const rolePreset = String(fd.get('rolePreset') || 'PICU Trainee');
    const customRole = String(fd.get('customRole') || '').trim();
    if (rolePreset === '__custom__' && !customRole) {
      showToast('Please enter your custom role', 'error');
      document.getElementById('profile-custom-role')?.focus();
      return;
    }
    await saveProfile({
      name: String(fd.get('name') || '').trim(),
      role: rolePreset === '__custom__' ? customRole : rolePreset,
      unit: String(fd.get('unit') || '').trim(),
      trainingId: String(fd.get('trainingId') || '').trim()
    });
    await reloadAll();
    showToast('Clinician profile saved', 'success');
    triggerBackgroundAutoSync();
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
  if (isAndroidApp()) {
    document.documentElement.classList.add('android-app');
  }
  if ('serviceWorker' in navigator && !isAndroidApp()) {
    let swReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!swReloaded) {
        swReloaded = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }
  // Request persistent storage to protect iOS Safari / Android WebView IndexedDB from eviction
  if (navigator.storage && navigator.storage.persist) {
    try {
      state.storagePersisted = await navigator.storage.persist();
    } catch (_) {}
  }
  await reloadAll();

  // Live listeners for OS theme changes & automatic 8:00 AM / 8:00 PM Day/Night shift switch
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemThemeChange = () => {
      if ((state.settings?.theme || 'system') === 'system') {
        applyTheme();
        render();
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystemThemeChange);
  }

  const checkShiftBoundary = () => {
    const latestShift = detectCurrentShift();
    if (state.settings?.autoShiftMode !== false && latestShift !== state.currentShift) {
      state.currentShift = latestShift;
      applyTheme();
      render();
    }
  };
  setInterval(checkShiftBoundary, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      checkShiftBoundary();
      if (state.syncConfig?.storageMode === 'google_drive' && state.syncConfig?.dirty && navigator.onLine) {
        triggerBackgroundAutoSync();
      }
    }
  });

  // Automatically flush any offline changes to Google Drive the moment connection returns
  window.addEventListener('online', () => {
    if (state.syncConfig?.storageMode === 'google_drive' && state.syncConfig?.dirty) {
      triggerBackgroundAutoSync();
    }
  });

  // Auto-sync any pending offline edits on startup
  if (state.syncConfig?.storageMode === 'google_drive' && state.syncConfig?.dirty && navigator.onLine) {
    triggerBackgroundAutoSync();
  }

  // Support PWA / Android App Shortcuts (?quick=airway, etc.)
  const params = new URLSearchParams(window.location.search);
  const quickCat = params.get('quick');
  if (quickCat && CATEGORY_MAP[quickCat]) {
    openFormForCategory(quickCat);
  }
}

boot();
