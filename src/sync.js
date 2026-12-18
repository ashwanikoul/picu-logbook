// Cloud & Local Sync Engine for PICU Logbook
// Supports:
// 1. Local IndexedDB (offline-first source of truth)
// 2. Native Android Google Account Backup (WhatsApp-style 1-click Google Play Services AuthorizationClient + Drive REST API v3)
// 3. Web Google Drive OAuth 2.0 (Google Identity Services + Drive REST API v3, scope: drive.file)
// 4. Portable JSON Backup Export / Restore & Smart Merge

import {
  getAllEntries,
  putEntriesRaw,
  getProfile,
  saveProfile,
  getSyncConfig,
  saveSyncConfig
} from './db.js';

const DRIVE_FILE_NAME = 'PICU-Logbook-Sync.json';
const DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';
export const WEB_OAUTH_ORIGIN = 'https://ashwanikoul.github.io';

let googleAccessToken = null;
let googleTokenExpiry = 0;
let linkedFileHandle = null; // File System Access API handle for desktop browsers
let inFlightAutoSync = null;
let pendingResyncAfterCurrent = false;

// ================= ANDROID ASYNC BRIDGE CALLBACKS =================

const pendingAndroidRequests = new Map();
let androidReqSeq = 0;

if (typeof window !== 'undefined') {
  window.__picuAndroidSyncCallback = (requestId, payload) => {
    const pending = pendingAndroidRequests.get(requestId);
    if (!pending) return;
    pendingAndroidRequests.delete(requestId);
    clearTimeout(pending.timer);
    pending.resolve(payload || {});
  };
}

function callAndroidBridgeAsync(methodName, args = [], timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const bridge = typeof window !== 'undefined' ? window.AndroidBridge : null;
    if (!bridge || typeof bridge[methodName] !== 'function') {
      reject(new Error('Please update the Android app to use native Google Account backup.'));
      return;
    }
    const requestId = `req_${Date.now()}_${++androidReqSeq}`;
    const timer = setTimeout(() => {
      pendingAndroidRequests.delete(requestId);
      reject(new Error('Google Account sign-in timed out. Please try again.'));
    }, timeoutMs);
    pendingAndroidRequests.set(requestId, { resolve, reject, timer });
    try {
      bridge[methodName](requestId, ...args);
    } catch (err) {
      pendingAndroidRequests.delete(requestId);
      clearTimeout(timer);
      reject(err);
    }
  });
}

// ================= PLATFORM HELPERS =================

export function isAndroidApp() {
  return typeof window !== 'undefined' && Boolean(window.AndroidBridge);
}

export function hasNativeAndroidGoogleAuth() {
  return isAndroidApp() && typeof window.AndroidBridge.authorizeGoogleAccount === 'function';
}

export function getNativeAndroidGoogleInfo() {
  if (!isAndroidApp() || typeof window.AndroidBridge.getNativeGoogleAuthInfo !== 'function') {
    return { supported: false, email: '', tokenValid: false, accessToken: '', expiresAt: 0, packageName: '', sha1: '' };
  }
  try {
    const parsed = JSON.parse(window.AndroidBridge.getNativeGoogleAuthInfo() || '{}');
    if (parsed.tokenValid && parsed.accessToken && !googleAccessToken) {
      googleAccessToken = parsed.accessToken;
      googleTokenExpiry = Number(parsed.expiresAt) || (Date.now() + 3000 * 1000);
    }
    return {
      supported: Boolean(parsed.supported),
      email: parsed.email || '',
      tokenValid: Boolean(parsed.tokenValid),
      accessToken: parsed.accessToken || '',
      expiresAt: Number(parsed.expiresAt) || 0,
      packageName: parsed.packageName || 'com.piculogbook.app',
      sha1: parsed.sha1 || ''
    };
  } catch (_) {
    return { supported: false, email: '', tokenValid: false, accessToken: '', expiresAt: 0, packageName: 'com.piculogbook.app', sha1: '' };
  }
}

export function supportsFileSystemAccess() {
  return typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
}

// Hydrate any valid native Android Google token immediately on startup
if (typeof window !== 'undefined' && hasNativeAndroidGoogleAuth()) {
  getNativeAndroidGoogleInfo();
}

// ================= SMART MERGE =================

export async function buildSyncPayload() {
  const [entries, profile] = await Promise.all([
    getAllEntries({ includeDeleted: true }),
    getProfile()
  ]);
  return {
    format: 'picu-logbook-v1',
    appVersion: '2.0.3',
    exportedAt: new Date().toISOString(),
    profile: {
      name: profile.name,
      email: profile.email,
      role: profile.role,
      unit: profile.unit,
      trainingId: profile.trainingId
    },
    entries
  };
}

export async function mergeRemotePayload(payload) {
  if (!payload || !Array.isArray(payload.entries)) {
    throw new Error('Invalid PICU Logbook backup format.');
  }

  const localEntries = await getAllEntries({ includeDeleted: true });
  const localMap = new Map(localEntries.map((e) => [e.id, e]));

  let added = 0;
  let updated = 0;
  let keptLocal = 0;

  for (const remote of payload.entries) {
    if (!remote || !remote.id) continue;
    const local = localMap.get(remote.id);
    if (!local) {
      localMap.set(remote.id, remote);
      if (!remote.deleted) added++;
    } else {
      const localTs = local.updatedAt || local.createdAt || '';
      const remoteTs = remote.updatedAt || remote.createdAt || '';
      if (remoteTs > localTs) {
        localMap.set(remote.id, remote);
        updated++;
      } else {
        keptLocal++;
      }
    }
  }

  const merged = Array.from(localMap.values());
  await putEntriesRaw(merged);

  if (payload.profile) {
    const currentProfile = await getProfile();
    const updates = {};
    for (const k of ['name', 'role', 'unit', 'trainingId']) {
      if (!currentProfile[k] && payload.profile[k]) {
        updates[k] = payload.profile[k];
      }
    }
    if (Object.keys(updates).length > 0) {
      await saveProfile(updates);
    }
  }

  return { merged, added, updated, keptLocal };
}

// ================= DYNAMIC SCRIPT LOADER (WEB ONLY) =================

function loadExternalScript(src, globalCheck) {
  if (globalCheck()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Network error loading ${src}. Check internet connection.`));
    document.head.appendChild(script);
  });
}

// ================= GOOGLE ACCOUNT & DRIVE SYNC =================

export function isGoogleConnected() {
  if (!googleAccessToken && hasNativeAndroidGoogleAuth()) {
    getNativeAndroidGoogleInfo();
  }
  return Boolean(googleAccessToken && Date.now() < googleTokenExpiry - 30000);
}

async function fetchAndSaveGoogleProfile(fallbackEmail = '') {
  try {
    const userResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${googleAccessToken}` }
    });
    if (userResp.ok) {
      const info = await userResp.json();
      const email = info.email || fallbackEmail || '';
      const current = await getProfile();
      await saveProfile({
        name: current.name || info.name || '',
        email: email || current.email || '',
        avatarUrl: info.picture || ''
      });
      if (email) {
        await saveSyncConfig({ googleEmail: email });
      }
      return { email, name: info.name || '', picture: info.picture || '' };
    }
  } catch (_) {}
  if (fallbackEmail) {
    await saveSyncConfig({ googleEmail: fallbackEmail });
  }
  return { email: fallbackEmail };
}

function handleNativeAuthResponse(res, nativeInfo, savedEmail) {
  if (res.cancelled) {
    throw new Error('Cancelled');
  }
  if (res.needsInteractive) {
    const err = new Error('Tap Google Drive to confirm account permission.');
    err.needsInteractive = true;
    throw err;
  }
  if (!res.ok || !res.accessToken) {
    const err = new Error(res.error || 'Could not authorize Google Account.');
    err.statusCode = res.statusCode;
    err.rawError = res.rawError || '';
    if (res.developerSetupRequired) {
      err.developerSetupRequired = true;
      err.packageName = res.packageName || nativeInfo.packageName;
      err.sha1 = res.sha1 || nativeInfo.sha1;
    }
    throw err;
  }

  googleAccessToken = res.accessToken;
  googleTokenExpiry = Number(res.expiresAt) || (Date.now() + 55 * 60 * 1000);
  return res.email || savedEmail;
}

/**
 * WhatsApp-style native Android Google Account Authorization (zero Client ID config!)
 */
export async function connectAndroidGoogleAccount({ pickAccount = false, interactive = true } = {}) {
  const cfg = await getSyncConfig();
  const nativeInfo = getNativeAndroidGoogleInfo();
  const savedEmail = cfg.googleEmail || nativeInfo.email || '';

  const res = await callAndroidBridgeAsync('authorizeGoogleAccount', [
    savedEmail,
    Boolean(pickAccount),
    Boolean(interactive)
  ]);

  const resolvedEmail = handleNativeAuthResponse(res, nativeInfo, savedEmail);
  return fetchAndSaveGoogleProfile(resolvedEmail);
}

/**
 * Invalidate stale cached Play Services token via AuthorizationClient.clearToken() and fetch a fresh one.
 */
export async function refreshAndroidGoogleToken({ staleToken = '', interactive = true } = {}) {
  const cfg = await getSyncConfig();
  const nativeInfo = getNativeAndroidGoogleInfo();
  const savedEmail = cfg.googleEmail || nativeInfo.email || '';

  if (typeof window.AndroidBridge?.clearAndRefreshGoogleToken === 'function') {
    const res = await callAndroidBridgeAsync('clearAndRefreshGoogleToken', [
      staleToken || '',
      savedEmail,
      Boolean(interactive)
    ]);
    const resolvedEmail = handleNativeAuthResponse(res, nativeInfo, savedEmail);
    return fetchAndSaveGoogleProfile(resolvedEmail);
  }
  return connectAndroidGoogleAccount({ pickAccount: false, interactive });
}

export async function signInGoogle(clientId) {
  if (hasNativeAndroidGoogleAuth()) {
    return connectAndroidGoogleAccount({ pickAccount: true, interactive: true });
  }

  const trimmed = (clientId || '').trim();
  if (!trimmed) {
    throw new Error('Please enter your Google OAuth Web Client ID first.');
  }
  await saveSyncConfig({ googleClientId: trimmed });

  await loadExternalScript(
    'https://accounts.google.com/gsi/client',
    () => Boolean(window.google && window.google.accounts && window.google.accounts.oauth2)
  );

  return new Promise((resolve, reject) => {
    try {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: trimmed,
        scope: DRIVE_SCOPES,
        callback: async (resp) => {
          if (resp.error) {
            reject(new Error(resp.error_description || resp.error));
            return;
          }
          googleAccessToken = resp.access_token;
          googleTokenExpiry = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
          const profileInfo = await fetchAndSaveGoogleProfile();
          resolve(profileInfo);
        },
        error_callback: (err) => {
          reject(new Error(err?.message || 'Google sign-in popup was cancelled or blocked.'));
        }
      });
      tokenClient.requestAccessToken({ prompt: '' });
    } catch (err) {
      reject(err);
    }
  });
}

export async function disconnectAllSync() {
  if (googleAccessToken) {
    if (window.google?.accounts?.oauth2) {
      try { window.google.accounts.oauth2.revoke(googleAccessToken); } catch (_) {}
    } else {
      try {
        fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(googleAccessToken)}`, {
          method: 'POST'
        }).catch(() => {});
      } catch (_) {}
    }
  }
  googleAccessToken = null;
  googleTokenExpiry = 0;
  linkedFileHandle = null;

  if (isAndroidApp() && typeof window.AndroidBridge.disconnectNativeGoogle === 'function') {
    try { window.AndroidBridge.disconnectNativeGoogle(); } catch (_) {}
  }

  await saveSyncConfig({
    storageMode: 'local',
    autoSync: false,
    googleEmail: '',
    googleFileId: '',
    googleLastSyncAt: null,
    icloudLastSyncAt: null,
    icloudFileName: '',
    androidLinked: false,
    androidFileName: '',
    androidProvider: '',
    androidLastSyncAt: null,
    dirty: false
  });
  await saveProfile({ authProvider: 'local', avatarUrl: '' });
}

export async function signOutGoogle() {
  return disconnectAllSync();
}

export async function clearGoogleClientId() {
  await disconnectAllSync();
  await saveSyncConfig({ googleClientId: '' });
}

async function driveFetch(url, options = {}, { interactive = true, retried = false } = {}) {
  if (!isGoogleConnected()) {
    if (hasNativeAndroidGoogleAuth()) {
      await connectAndroidGoogleAccount({ pickAccount: false, interactive });
    } else {
      throw new Error('Google Drive session expired. Tap "Sign in with Google" to reconnect.');
    }
  }

  const resp = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${googleAccessToken}`,
      ...(options.headers || {})
    }
  });

  if (resp.status === 401 && !retried && hasNativeAndroidGoogleAuth()) {
    const staleToken = googleAccessToken || '';
    googleAccessToken = null;
    googleTokenExpiry = 0;
    await refreshAndroidGoogleToken({ staleToken, interactive });
    return driveFetch(url, options, { interactive, retried: true });
  }

  if (!resp.ok) {
    const errText = await resp.text();
    if (resp.status === 401) {
      throw new Error('Google Drive session expired. Tap "Change Account" or "Back Up Now" to refresh sign-in.');
    }
    throw new Error(`Google Drive error (${resp.status}): ${errText.slice(0, 140)}`);
  }
  return resp;
}

async function findDriveSyncFile(opts) {
  const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const resp = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`,
    {},
    opts
  );
  const data = await resp.json();
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

async function uploadDriveSyncFile(fileId, payload, opts) {
  const metadata = {
    name: DRIVE_FILE_NAME,
    mimeType: 'application/json'
  };
  const boundary = 'picu_logbook_boundary_' + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const url = fileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart&fields=id,modifiedTime`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime`;

  const resp = await driveFetch(
    url,
    {
      method: fileId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    },
    opts
  );
  return resp.json();
}

export async function syncWithGoogleDrive({ interactive = true, pickAccount = false } = {}) {
  const cfg = await getSyncConfig();
  if (hasNativeAndroidGoogleAuth()) {
    if (pickAccount || !isGoogleConnected()) {
      await connectAndroidGoogleAccount({ pickAccount, interactive });
    }
  } else if (!isGoogleConnected()) {
    await signInGoogle(cfg.googleClientId);
  }

  const latestCfg = await getSyncConfig();
  const opts = { interactive };

  let file = null;
  if (latestCfg.googleFileId) {
    try {
      const metaResp = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${latestCfg.googleFileId}?fields=id,name,trashed`,
        {},
        opts
      );
      const meta = await metaResp.json();
      if (!meta.trashed) file = meta;
    } catch (_) {
      file = null;
    }
  }
  if (!file) {
    file = await findDriveSyncFile(opts);
  }

  let mergeStats = { added: 0, updated: 0 };
  if (file) {
    const dlResp = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
      {},
      opts
    );
    const remoteJson = await dlResp.json();
    mergeStats = await mergeRemotePayload(remoteJson);
  }

  const finalPayload = await buildSyncPayload();
  const uploaded = await uploadDriveSyncFile(file?.id || null, finalPayload, opts);

  const syncedAt = new Date().toISOString();
  await saveProfile({ authProvider: 'google' });
  await saveSyncConfig({
    storageMode: 'google_drive',
    autoSync: true,
    googleFileId: uploaded.id,
    googleLastSyncAt: syncedAt,
    dirty: false
  });

  return {
    provider: 'Google Drive',
    fileId: uploaded.id,
    syncedAt,
    ...mergeStats
  };
}

// ================= MANUAL PORTABLE FILE BACKUP / RESTORE =================

export async function saveBackupFile() {
  const payload = await buildSyncPayload();
  const jsonStr = JSON.stringify(payload, null, 2);
  const fileName = `PICU-Logbook-${new Date().toISOString().slice(0, 10)}.picubook.json`;

  if (isAndroidApp() && typeof window.AndroidBridge.saveFile === 'function') {
    window.AndroidBridge.saveFile(fileName, 'application/json', jsonStr);
    return { method: 'android_file', fileName };
  }

  if (supportsFileSystemAccess()) {
    try {
      if (!linkedFileHandle) {
        linkedFileHandle = await window.showSaveFilePicker({
          suggestedName: 'PICU-Logbook-Sync.picubook.json',
          types: [
            {
              description: 'PICU Logbook Sync File',
              accept: { 'application/json': ['.json', '.picubook.json'] }
            }
          ]
        });
      }
      const writable = await linkedFileHandle.createWritable();
      await writable.write(jsonStr);
      await writable.close();

      const syncedAt = new Date().toISOString();
      await saveSyncConfig({
        icloudLastSyncAt: syncedAt,
        icloudFileName: linkedFileHandle.name
      });
      return { method: 'fs_handle', fileName: linkedFileHandle.name, syncedAt };
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Cancelled');
    }
  }

  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { method: 'download', fileName };
}

export async function importAndMergeFromFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const stats = await mergeRemotePayload(parsed);
  return { fileName: file.name, syncedAt: new Date().toISOString(), ...stats };
}

// ================= AUTOMATIC SYNC ON EVERY CHANGE =================

export async function maybeAutoSync() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  const cfg = await getSyncConfig();
  if (cfg.storageMode !== 'google_drive' || cfg.autoSync === false) {
    return null;
  }

  // Coalesce rapid edits so we never run concurrent uploads to Drive
  if (inFlightAutoSync) {
    pendingResyncAfterCurrent = true;
    return inFlightAutoSync;
  }

  const runOnce = async () => {
    if (hasNativeAndroidGoogleAuth()) {
      return syncWithGoogleDrive({ interactive: false, pickAccount: false });
    }
    if (isGoogleConnected()) {
      return syncWithGoogleDrive({ interactive: false, pickAccount: false });
    }
    return null;
  };

  inFlightAutoSync = (async () => {
    let result = await runOnce();
    while (pendingResyncAfterCurrent) {
      pendingResyncAfterCurrent = false;
      result = await runOnce();
    }
    return result;
  })();

  try {
    return await inFlightAutoSync;
  } finally {
    inFlightAutoSync = null;
  }
}
