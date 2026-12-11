// Cloud & Local Sync Engine for PICU Logbook
// Supports:
// 1. Local IndexedDB (offline-first source of truth)
// 2. Google Drive OAuth 2.0 (Google Identity Services + Drive REST API v3, scope: drive.file)
// 3. Apple iCloud Drive Direct Sync (Native iOS Files / Web Share API + File System Access API)
// 4. Apple CloudKit JS Private Database Sync (Sign in with Apple ID + Private CloudKit DB)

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

let googleAccessToken = null;
let googleTokenExpiry = 0;
let linkedFileHandle = null; // File System Access API handle for iCloud Drive / local folder
let cloudKitContainer = null;

// ================= SMART MERGE =================

export async function buildSyncPayload() {
  const [entries, profile] = await Promise.all([
    getAllEntries({ includeDeleted: true }),
    getProfile()
  ]);
  return {
    format: 'picu-logbook-v1',
    appVersion: '1.0.0',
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

// ================= GOOGLE DRIVE SYNC =================

export function isGoogleConnected() {
  return Boolean(googleAccessToken && Date.now() < googleTokenExpiry - 30000);
}

export async function signInGoogle(clientId) {
  const trimmed = (clientId || '').trim();
  if (!trimmed) {
    throw new Error('Please enter your Google OAuth Client ID first.');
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
              resolve({ email: info.email, name: info.name, picture: info.picture });
              return;
            }
          } catch (_) {}
          await saveSyncConfig({ storageMode: 'google_drive' });
          resolve({ email: '' });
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
  if (googleAccessToken && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(googleAccessToken);
    } catch (_) {}
  }
  googleAccessToken = null;
  googleTokenExpiry = 0;
  await saveSyncConfig({
    storageMode: 'local',
    googleEmail: '',
    googleFileId: ''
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

// ================= APPLE iCLOUD DRIVE DIRECT SYNC =================
// Works on iPhone, iPad, Mac (Safari/Chrome) without needing an Apple Developer account!

export function isAndroidApp() {
  return typeof window !== 'undefined' && Boolean(window.AndroidBridge);
}

export function supportsFileSystemAccess() {
  return typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
}

export function hasLinkedICloudFile() {
  return Boolean(linkedFileHandle);
}

export async function saveToICloudDrive() {
  const payload = await buildSyncPayload();
  const jsonStr = JSON.stringify(payload, null, 2);
  const fileName = `PICU-Logbook-${new Date().toISOString().slice(0, 10)}.picubook.json`;

  // Path 0: Native Android Storage Access Framework (saves directly to Google Drive or device Files!)
  if (isAndroidApp() && typeof window.AndroidBridge.saveFile === 'function') {
    window.AndroidBridge.saveFile(fileName, 'application/json', jsonStr);
    const syncedAt = new Date().toISOString();
    await saveSyncConfig({
      storageMode: 'icloud_drive',
      icloudLastSyncAt: syncedAt,
      icloudFileName: fileName,
      dirty: false
    });
    return { method: 'android_saf', fileName, syncedAt };
  }

  // Path 1: File System Access API (macOS/desktop Chrome/Edge — user selects iCloud Drive folder once!)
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
        storageMode: 'icloud_drive',
        icloudLastSyncAt: syncedAt,
        icloudFileName: linkedFileHandle.name,
        dirty: false
      });
      return { method: 'fs_handle', fileName: linkedFileHandle.name, syncedAt };
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Cancelled');
      // Fall through to share/download
    }
  }

  // Path 2: Native iOS / iPadOS / Android Web Share Sheet -> "Save to Files -> iCloud Drive"
  const file = new File([jsonStr], fileName, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: 'PICU Logbook Backup',
        text: 'Save to iCloud Drive (Files) to keep your PICU Logbook synced across Apple devices.',
        files: [file]
      });
      const syncedAt = new Date().toISOString();
      await saveSyncConfig({
        storageMode: 'icloud_drive',
        icloudLastSyncAt: syncedAt,
        icloudFileName: fileName,
        dirty: false
      });
      return { method: 'web_share', fileName, syncedAt };
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Cancelled');
    }
  }

  // Path 3: Universal file download fallback (saves directly to Downloads / iCloud Drive on iOS Safari)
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
    storageMode: 'icloud_drive',
    icloudLastSyncAt: syncedAt,
    icloudFileName: fileName,
    dirty: false
  });
  return { method: 'download', fileName, syncedAt };
}

export async function importAndMergeFromFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const stats = await mergeRemotePayload(parsed);
  const syncedAt = new Date().toISOString();
  await saveSyncConfig({
    icloudLastSyncAt: syncedAt,
    icloudFileName: file.name,
    dirty: false
  });
  return { fileName: file.name, syncedAt, ...stats };
}

// ================= APPLE CLOUDKIT JS PRIVATE DB SYNC =================
// Full real CloudKit JS integration for automatic iCloud Private Database sync

export async function connectCloudKit({ containerId, apiToken, environment = 'production' }) {
  const cId = (containerId || '').trim();
  const tok = (apiToken || '').trim();
  if (!cId || !tok) {
    throw new Error('Enter both your Apple CloudKit Container ID and Web API Token.');
  }
  await saveSyncConfig({
    cloudKitContainerId: cId,
    cloudKitApiToken: tok,
    cloudKitEnvironment: environment
  });

  await loadExternalScript(
    'https://cdn.apple-cloudkit.com/ck/2/cloudkit.js',
    () => Boolean(window.CloudKit)
  );

  window.CloudKit.configure({
    containers: [
      {
        containerIdentifier: cId,
        apiTokenAuth: {
          apiToken: tok,
          persist: true
        },
        environment
      }
    ]
  });

  cloudKitContainer = window.CloudKit.getDefaultContainer();
  const userIdentity = await cloudKitContainer.setUpAuth();

  if (!userIdentity) {
    // CloudKit renders an Apple sign-in button or redirects; prompt user clearly
    throw new Error('CloudKit configured. Complete Apple ID sign-in in the Apple prompt, then tap Sync Now.');
  }

  const recordName = userIdentity.userRecordName || 'apple-user';
  await saveProfile({ authProvider: 'icloud' });
  await saveSyncConfig({
    storageMode: 'icloud_cloudkit',
    cloudKitUserRecordName: recordName
  });

  return { userRecordName: recordName };
}

export async function syncWithCloudKit() {
  const cfg = await getSyncConfig();
  if (!cloudKitContainer) {
    await connectCloudKit({
      containerId: cfg.cloudKitContainerId,
      apiToken: cfg.cloudKitApiToken,
      environment: cfg.cloudKitEnvironment || 'production'
    });
  }

  const privateDB = cloudKitContainer.privateCloudDatabase;
  const recordName = 'picu-logbook-primary';
  let mergeStats = { added: 0, updated: 0 };
  let existingRecordTag = null;

  try {
    const fetchResp = await privateDB.fetchRecords(recordName);
    if (!fetchResp.hasErrors && fetchResp.records?.length) {
      const rec = fetchResp.records[0];
      existingRecordTag = rec.recordChangeTag;
      const rawJson = rec.fields?.payload?.value;
      if (rawJson) {
        mergeStats = await mergeRemotePayload(JSON.parse(rawJson));
      }
    }
  } catch (_) {
    // First-time sync; record does not exist yet
  }

  const finalPayload = await buildSyncPayload();
  const record = {
    recordType: 'PICULogbookBackup',
    recordName,
    ...(existingRecordTag ? { recordChangeTag: existingRecordTag } : {}),
    fields: {
      payload: { value: JSON.stringify(finalPayload) },
      updatedAt: { value: Date.now() }
    }
  };

  const saveResp = await privateDB.saveRecords(record);
  if (saveResp.hasErrors) {
    throw new Error(saveResp.errors?.[0]?.reason || 'CloudKit save failed.');
  }

  const syncedAt = new Date().toISOString();
  await saveSyncConfig({
    storageMode: 'icloud_cloudkit',
    cloudKitLastSyncAt: syncedAt,
    dirty: false
  });

  return { provider: 'Apple iCloud (CloudKit)', syncedAt, ...mergeStats };
}

// ================= AUTO-SYNC HOOK =================

export async function maybeAutoSync() {
  const cfg = await getSyncConfig();
  if (!cfg.autoSync) return null;

  if (cfg.storageMode === 'google_drive' && isGoogleConnected()) {
    return syncWithGoogleDrive();
  }
  if (cfg.storageMode === 'icloud_drive' && linkedFileHandle) {
    return saveToICloudDrive();
  }
  if (cfg.storageMode === 'icloud_cloudkit' && cloudKitContainer) {
    return syncWithCloudKit();
  }
  return null;
}
