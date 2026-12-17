// Cloud & Local Sync Engine for PICU Logbook
// Supports:
// 1. Local IndexedDB (offline-first source of truth)
// 2. Native Android Google Drive Sync (Direct Upload to Google Drive App + Persistent SAF Auto-Sync)
// 3. Web Google Drive OAuth 2.0 (Google Identity Services + Drive REST API v3, scope: drive.file)
// 4. Direct Backup File Save / Restore & Smart Merge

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
export const ANDROID_OAUTH_REDIRECT_URI = 'https://ashwanikoul.github.io/picu-logbook/oauth-callback.html';
export const WEB_OAUTH_ORIGIN = 'https://ashwanikoul.github.io';

let googleAccessToken = null;
let googleTokenExpiry = 0;
let linkedFileHandle = null; // File System Access API handle for desktop browsers

// Hydrate any still-valid Google OAuth token saved natively on Android
export function restoreAndroidGoogleToken() {
  if (typeof window === 'undefined' || !window.AndroidBridge) return false;
  try {
    if (typeof window.AndroidBridge.getStoredGoogleToken === 'function') {
      const parsed = JSON.parse(window.AndroidBridge.getStoredGoogleToken() || '{}');
      if (parsed.valid && parsed.accessToken) {
        googleAccessToken = parsed.accessToken;
        googleTokenExpiry = Number(parsed.expiresAt) || (Date.now() + 3000 * 1000);
        return true;
      }
    }
  } catch (_) {}
  return false;
}

if (typeof window !== 'undefined') {
  restoreAndroidGoogleToken();
  window.__picuAndroidOAuthRestored = (data) => {
    if (data && data.accessToken) {
      googleAccessToken = data.accessToken;
      googleTokenExpiry = Number(data.expiresAt) || (Date.now() + (Number(data.expiresIn) || 3600) * 1000);
      window.dispatchEvent(new CustomEvent('picu-oauth-restored'));
    }
  };
}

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
      reject(new Error('This Android build does not support this sync action. Please update the app.'));
      return;
    }
    const requestId = `req_${Date.now()}_${++androidReqSeq}`;
    const timer = setTimeout(() => {
      pendingAndroidRequests.delete(requestId);
      reject(new Error('Sync request timed out. Please try again.'));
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

// ================= SMART MERGE =================

export async function buildSyncPayload() {
  const [entries, profile] = await Promise.all([
    getAllEntries({ includeDeleted: true }),
    getProfile()
  ]);
  return {
    format: 'picu-logbook-v1',
    appVersion: '1.9.0',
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

  // Merge non-empty profile fields if local profile is empty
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

// ================= DYNAMIC SCRIPT LOADER =================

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

// ================= PLATFORM HELPERS =================

export function isAndroidApp() {
  return typeof window !== 'undefined' && Boolean(window.AndroidBridge);
}

export function supportsFileSystemAccess() {
  return typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
}

export function hasLinkedBackupFile() {
  if (isAndroidApp()) {
    return getAndroidBackupStatus().linked;
  }
  return Boolean(linkedFileHandle);
}

export function getAndroidBackupStatus() {
  if (!isAndroidApp()) {
    return { linked: false, displayName: '', provider: '', hasGoogleDriveApp: false, supportsDirectOAuth: false };
  }
  try {
    if (typeof window.AndroidBridge.getBackupStatus === 'function') {
      const parsed = JSON.parse(window.AndroidBridge.getBackupStatus() || '{}');
      return {
        linked: Boolean(parsed.linked),
        displayName: parsed.displayName || '',
        provider: parsed.provider || '',
        hasGoogleDriveApp: Boolean(parsed.hasGoogleDriveApp),
        supportsDirectOAuth: Boolean(parsed.supportsDirectOAuth)
      };
    }
  } catch (_) {}
  return { linked: false, displayName: '', provider: '', hasGoogleDriveApp: false, supportsDirectOAuth: false };
}

// ================= NATIVE ANDROID GOOGLE DRIVE SYNC =================

export async function sendBackupToGoogleDriveApp() {
  const payload = await buildSyncPayload();
  const jsonStr = JSON.stringify(payload, null, 2);
  const fileName = `PICU-Logbook-${new Date().toISOString().slice(0, 10)}.picubook.json`;

  const res = await callAndroidBridgeAsync('shareToGoogleDrive', [fileName, jsonStr]);
  if (!res.ok) {
    throw new Error(res.error || 'Could not open Google Drive.');
  }

  const syncedAt = new Date().toISOString();
  const currentCfg = await getSyncConfig();
  const androidStatus = getAndroidBackupStatus();

  // Only switch top-level mode to android_drive if not already linked to a persistent file
  if (androidStatus.linked) {
    await saveSyncConfig({
      androidLastSyncAt: syncedAt,
      dirty: false
    });
  } else {
    await saveSyncConfig({
      storageMode: 'android_drive',
      androidLinked: false,
      androidFileName: res.fileName || fileName,
      androidProvider: 'google_drive',
      androidLastSyncAt: syncedAt,
      icloudLastSyncAt: null,
      icloudFileName: '',
      dirty: false
    });
  }

  return {
    method: res.directDrive ? 'google_drive_app' : 'android_share',
    directDrive: Boolean(res.directDrive),
    confirmed: Boolean(res.confirmed),
    fileName: res.fileName || fileName,
    syncedAt
  };
}

export async function linkAndroidSyncFile() {
  const payload = await buildSyncPayload();
  const jsonStr = JSON.stringify(payload, null, 2);
  const suggestedName = DRIVE_FILE_NAME;

  const res = await callAndroidBridgeAsync('linkSyncFile', [suggestedName, jsonStr]);
  if (res.cancelled) {
    throw new Error('Cancelled');
  }
  if (!res.ok) {
    throw new Error(res.error || 'Unable to link sync file.');
  }

  const syncedAt = new Date().toISOString();
  const provider = res.provider || 'device';
  const mode = provider === 'google_drive' ? 'android_drive' : 'android_file';

  await saveSyncConfig({
    storageMode: mode,
    androidLinked: Boolean(res.persisted),
    androidFileName: res.displayName || suggestedName,
    androidProvider: provider,
    androidLastSyncAt: syncedAt,
    icloudLastSyncAt: null,
    icloudFileName: '',
    dirty: false
  });

  return {
    persisted: Boolean(res.persisted),
    displayName: res.displayName || suggestedName,
    provider,
    syncedAt
  };
}

export async function syncAndroidLinkedFile() {
  const readRes = await callAndroidBridgeAsync('readLinkedFile', []);
  if (!readRes.ok) {
    if (readRes.permissionLost) {
      await saveSyncConfig({
        storageMode: 'local',
        androidLinked: false,
        androidFileName: '',
        androidProvider: ''
      });
    }
    throw new Error(readRes.error || 'Unable to read linked sync file.');
  }

  let mergeStats = { added: 0, updated: 0 };
  if (readRes.content && readRes.content.trim()) {
    try {
      const remoteJson = JSON.parse(readRes.content);
      if (remoteJson && Array.isArray(remoteJson.entries)) {
        mergeStats = await mergeRemotePayload(remoteJson);
      }
    } catch (_) {
      // Newly created or empty file — overwrite with current payload
    }
  }

  const finalPayload = await buildSyncPayload();
  const writeRes = await callAndroidBridgeAsync('writeLinkedFile', [
    JSON.stringify(finalPayload, null, 2)
  ]);
  if (!writeRes.ok) {
    if (writeRes.permissionLost) {
      await saveSyncConfig({
        storageMode: 'local',
        androidLinked: false,
        androidFileName: '',
        androidProvider: ''
      });
    }
    throw new Error(writeRes.error || 'Unable to save to linked sync file.');
  }

  const syncedAt = new Date().toISOString();
  const provider = writeRes.provider || readRes.provider || 'google_drive';
  const mode = provider === 'google_drive' ? 'android_drive' : 'android_file';

  await saveSyncConfig({
    storageMode: mode,
    androidLinked: true,
    androidFileName: writeRes.displayName || readRes.displayName || DRIVE_FILE_NAME,
    androidProvider: provider,
    androidLastSyncAt: syncedAt,
    icloudLastSyncAt: null,
    icloudFileName: '',
    dirty: false
  });

  return {
    provider: provider === 'google_drive' ? 'Google Drive' : 'Linked File',
    displayName: writeRes.displayName || DRIVE_FILE_NAME,
    syncedAt,
    ...mergeStats
  };
}

// ================= WEB GOOGLE DRIVE OAUTH SYNC =================

export function isGoogleConnected() {
  if (!googleAccessToken && isAndroidApp()) {
    restoreAndroidGoogleToken();
  }
  return Boolean(googleAccessToken && Date.now() < googleTokenExpiry - 30000);
}

async function fetchAndSaveGoogleProfile() {
  try {
    const userResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${googleAccessToken}` }
    });
    if (userResp.ok) {
      const info = await userResp.json();
      const current = await getProfile();
      await saveProfile({
        name: current.name || info.name || '',
        email: info.email || current.email || '',
        avatarUrl: info.picture || '',
        authProvider: 'google'
      });
      await saveSyncConfig({
        storageMode: 'google_drive',
        googleEmail: info.email || ''
      });
      return { email: info.email, name: info.name, picture: info.picture };
    }
  } catch (_) {}
  await saveSyncConfig({ storageMode: 'google_drive' });
  return { email: '' };
}

export async function signInGoogle(clientId) {
  const trimmed = (clientId || '').trim();
  if (!trimmed) {
    throw new Error('Please enter your Google OAuth Web Client ID first.');
  }
  await saveSyncConfig({ googleClientId: trimmed });

  // Native Android direct OAuth via system browser (works WITHOUT Google Drive app installed!)
  if (isAndroidApp() && typeof window.AndroidBridge.startGoogleOAuth === 'function') {
    const res = await callAndroidBridgeAsync('startGoogleOAuth', [
      trimmed,
      ANDROID_OAUTH_REDIRECT_URI,
      DRIVE_SCOPES
    ]);
    if (res.cancelled) {
      throw new Error('Cancelled');
    }
    if (!res.ok || !res.accessToken) {
      throw new Error(res.error || 'Google sign-in did not complete. Please try again.');
    }
    googleAccessToken = res.accessToken;
    googleTokenExpiry = Number(res.expiresAt) || (Date.now() + (Number(res.expiresIn) || 3600) * 1000);
    return fetchAndSaveGoogleProfile();
  }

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

export async function signOutGoogle() {
  return disconnectAllSync();
}

export async function clearGoogleClientId() {
  await disconnectAllSync();
  await saveSyncConfig({ googleClientId: '' });
}

export async function disconnectAllSync() {
  if (googleAccessToken) {
    if (window.google?.accounts?.oauth2) {
      try {
        window.google.accounts.oauth2.revoke(googleAccessToken);
      } catch (_) {}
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

  if (isAndroidApp()) {
    if (typeof window.AndroidBridge.clearStoredGoogleToken === 'function') {
      try { window.AndroidBridge.clearStoredGoogleToken(); } catch (_) {}
    }
    if (typeof window.AndroidBridge.unlinkSyncFile === 'function') {
      try { window.AndroidBridge.unlinkSyncFile(); } catch (_) {}
    }
  }

  await saveSyncConfig({
    storageMode: 'local',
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

async function driveFetch(url, options = {}) {
  if (!isGoogleConnected()) {
    throw new Error('Google Drive session expired. Tap "Reconnect Google" to sign in.');
  }
  const resp = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${googleAccessToken}`,
      ...(options.headers || {})
    }
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Google Drive error (${resp.status}): ${errText.slice(0, 140)}`);
  }
  return resp;
}

async function findDriveSyncFile() {
  const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const resp = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`
  );
  const data = await resp.json();
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

async function uploadDriveSyncFile(fileId, payload) {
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

  const resp = await driveFetch(url, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body
  });
  return resp.json();
}

export async function syncWithGoogleDrive() {
  const cfg = await getSyncConfig();
  if (!isGoogleConnected()) {
    await signInGoogle(cfg.googleClientId);
  }

  let file = null;
  if (cfg.googleFileId) {
    try {
      const metaResp = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${cfg.googleFileId}?fields=id,name,trashed`
      );
      const meta = await metaResp.json();
      if (!meta.trashed) file = meta;
    } catch (_) {
      file = null;
    }
  }
  if (!file) {
    file = await findDriveSyncFile();
  }

  let mergeStats = { added: 0, updated: 0 };
  if (file) {
    const dlResp = await driveFetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`);
    const remoteJson = await dlResp.json();
    mergeStats = await mergeRemotePayload(remoteJson);
  }

  const finalPayload = await buildSyncPayload();
  const uploaded = await uploadDriveSyncFile(file?.id || null, finalPayload);

  const syncedAt = new Date().toISOString();
  await saveSyncConfig({
    storageMode: 'google_drive',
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

// ================= DIRECT BACKUP FILE SAVE (WEB / DESKTOP / LEGACY FALLBACK) =================

export async function saveBackupFile() {
  // On Android, route directly to the native Google Drive uploader instead of Downloads
  if (isAndroidApp()) {
    if (typeof window.AndroidBridge.shareToGoogleDrive === 'function') {
      return sendBackupToGoogleDriveApp();
    }
  }

  const payload = await buildSyncPayload();
  const jsonStr = JSON.stringify(payload, null, 2);
  const fileName = `PICU-Logbook-${new Date().toISOString().slice(0, 10)}.picubook.json`;

  // Path 1: File System Access API (desktop Chrome/Edge)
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
        storageMode: 'drive_file',
        icloudLastSyncAt: syncedAt,
        icloudFileName: linkedFileHandle.name,
        dirty: false
      });
      return { method: 'fs_handle', fileName: linkedFileHandle.name, syncedAt };
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Cancelled');
    }
  }

  // Path 2: Native Web Share Sheet
  const file = new File([jsonStr], fileName, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: 'PICU Logbook Backup',
        text: 'Save to Google Drive or Files to keep your PICU Logbook backed up.',
        files: [file]
      });
      const syncedAt = new Date().toISOString();
      await saveSyncConfig({
        storageMode: 'drive_file',
        icloudLastSyncAt: syncedAt,
        icloudFileName: fileName,
        dirty: false
      });
      return { method: 'web_share', fileName, syncedAt };
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Cancelled');
    }
  }

  // Path 3: Browser file download fallback
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  const syncedAt = new Date().toISOString();
  await saveSyncConfig({
    storageMode: 'drive_file',
    icloudLastSyncAt: syncedAt,
    icloudFileName: fileName,
    dirty: false
  });
  return { method: 'download', fileName, syncedAt };
}

// Backwards-compatible export alias
export const saveToICloudDrive = saveBackupFile;

export async function importAndMergeFromFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const stats = await mergeRemotePayload(parsed);
  const syncedAt = new Date().toISOString();
  const syncUpdate = isAndroidApp()
    ? { androidLastSyncAt: syncedAt, dirty: false }
    : { icloudLastSyncAt: syncedAt, dirty: false };
  await saveSyncConfig(syncUpdate);
  return { fileName: file.name, syncedAt, ...stats };
}

// ================= AUTO-SYNC HOOK =================

export async function maybeAutoSync() {
  const cfg = await getSyncConfig();
  if (!cfg.autoSync) return null;

  if (cfg.storageMode === 'google_drive' && isGoogleConnected()) {
    return syncWithGoogleDrive();
  }
  if (isAndroidApp()) {
    const status = getAndroidBackupStatus();
    if (status.linked) {
      return syncAndroidLinkedFile();
    }
    return null;
  }
  if ((cfg.storageMode === 'drive_file' || cfg.storageMode === 'icloud_drive') && linkedFileHandle) {
    return saveBackupFile();
  }
  return null;
}
