// Local-first IndexedDB storage engine for PICU Logbook
// Stores all entries (with soft-delete tombstones for cloud sync), user account profile, and sync config.

const DB_NAME = 'picu_logbook_v1';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const STORE_META = 'meta';

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const store = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
        store.createIndex('date', 'date', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function generateId(prefix = 'log') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// =============== ENTRIES ===============

export async function getAllEntries({ includeDeleted = false } = {}) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const req = tx.objectStore(STORE_ENTRIES).getAll();
    req.onsuccess = () => {
      const items = req.result || [];
      const filtered = includeDeleted ? items : items.filter((i) => !i.deleted);
      filtered.sort((a, b) => {
        const dCmp = (b.date || '').localeCompare(a.date || '');
        if (dCmp !== 0) return dCmp;
        return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
      });
      resolve(filtered);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getEntry(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const req = tx.objectStore(STORE_ENTRIES).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveEntry(entry) {
  const db = await openDB();
  const now = new Date().toISOString();
  const record = {
    ...entry,
    id: entry.id || generateId(entry.category || 'log'),
    date: entry.data?.date || entry.date || now.slice(0, 10),
    createdAt: entry.createdAt || now,
    updatedAt: now,
    deleted: false
  };
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  tx.objectStore(STORE_ENTRIES).put(record);
  await txDone(tx);
  await markLocalDirty();
  return record;
}

export async function deleteEntry(id) {
  const db = await openDB();
  const existing = await getEntry(id);
  if (!existing) return;
  const now = new Date().toISOString();
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  tx.objectStore(STORE_ENTRIES).put({
    ...existing,
    deleted: true,
    updatedAt: now
  });
  await txDone(tx);
  await markLocalDirty();
}

export async function putEntriesRaw(entries) {
  const db = await openDB();
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  const store = tx.objectStore(STORE_ENTRIES);
  for (const item of entries) {
    store.put(item);
  }
  await txDone(tx);
}

export async function clearSampleEntries() {
  const db = await openDB();
  const all = await getAllEntries({ includeDeleted: true });
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  const store = tx.objectStore(STORE_ENTRIES);
  for (const item of all) {
    if (item.isSample) {
      store.delete(item.id);
    }
  }
  await txDone(tx);
}

export async function clearAllEntries() {
  const db = await openDB();
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  tx.objectStore(STORE_ENTRIES).clear();
  await txDone(tx);
  await markLocalDirty();
}

// =============== META / PROFILE / SYNC STATE ===============

export async function getMeta(key, fallback = null) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : fallback);
    req.onerror = () => reject(req.error);
  });
}

export async function setMeta(key, value) {
  const db = await openDB();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key, value });
  await txDone(tx);
  return value;
}

export const DEFAULT_PROFILE = {
  name: '',
  email: '',
  role: 'PICU Trainee',
  unit: '',
  trainingId: '',
  authProvider: 'local', // 'local' | 'google' | 'icloud'
  avatarUrl: '',
  createdAt: ''
};

export const DEFAULT_SYNC_CONFIG = {
  storageMode: 'local', // 'local' | 'google_drive' | 'icloud_drive' | 'icloud_cloudkit'
  autoSync: true,
  dirty: false,
  lastLocalChangeAt: null,
  // Google Drive settings
  googleClientId: '',
  googleFileId: '',
  googleEmail: '',
  googleLastSyncAt: null,
  // iCloud settings
  icloudLastSyncAt: null,
  icloudFileName: 'picu-logbook-backup.picubook.json',
  cloudKitContainerId: '',
  cloudKitApiToken: '',
  cloudKitEnvironment: 'production', // 'development' | 'production'
  cloudKitUserRecordName: '',
  cloudKitLastSyncAt: null
};

export async function getProfile() {
  const stored = await getMeta('profile', null);
  return { ...DEFAULT_PROFILE, ...(stored || {}) };
}

export async function saveProfile(partial) {
  const current = await getProfile();
  const next = {
    ...current,
    ...partial,
    createdAt: current.createdAt || new Date().toISOString()
  };
  await setMeta('profile', next);
  return next;
}

export async function getSyncConfig() {
  const stored = await getMeta('syncConfig', null);
  return { ...DEFAULT_SYNC_CONFIG, ...(stored || {}) };
}

export async function saveSyncConfig(partial) {
  const current = await getSyncConfig();
  const next = { ...current, ...partial };
  await setMeta('syncConfig', next);
  return next;
}

export async function markLocalDirty() {
  await saveSyncConfig({
    dirty: true,
    lastLocalChangeAt: new Date().toISOString()
  });
}

export async function getSettings() {
  const stored = await getMeta('settings', null);
  return {
    theme: 'system', // 'light' | 'dark' | 'system'
    accentColor: 'teal', // 'teal' | 'ocean' | 'indigo' | 'emerald' | 'rose' | 'amber' | 'slate'
    materialSync: false, // Sync Android Material You / OS dynamic accent color
    materialSeed: '#0f766e', // Fallback Material 3 seed color on web/iOS
    autoShiftMode: true, // Auto-switch homepage (and shift theme) at 8:00 AM / 8:00 PM
    defaultShiftMode: 'auto', // 'auto' | 'Day' | 'Night'
    ...stored
  };
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await setMeta('settings', next);
  return next;
}

export async function getStorageStats() {
  const entries = await getAllEntries({ includeDeleted: false });
  const jsonBytes = new Blob([JSON.stringify(entries)]).size;
  let quota = null;
  let usage = null;
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quota = est.quota;
      usage = est.usage;
    } catch (_) {}
  }
  return { count: entries.length, jsonBytes, quota, usage };
}
