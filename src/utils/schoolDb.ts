// Persistent IndexedDB database (v2) for Institut Rue Ali Belhouane – Nabeul
// Stores all school collections, local hashed user accounts, versioned backup snapshots,
// plus offline-first sync queue, per-record version metadata, conflict records, audit log, and device registry.

import type {
  AuditLogEntry,
  DeviceSyncInfo,
  RecordSyncMeta,
  SyncConflict,
  SyncQueueItem,
} from '../types/sync';

const DB_NAME = 'institut_ali_belhouane_db';
const DB_VERSION = 2;

export const STORE_KV = 'kv';
export const STORE_USERS = 'users';
export const STORE_BACKUPS = 'backups';
export const STORE_SYNC_QUEUE = 'sync_queue';
export const STORE_RECORD_META = 'record_meta';
export const STORE_CONFLICTS = 'conflicts';
export const STORE_AUDIT_LOG = 'audit_log';
export const STORE_DEVICES = 'devices';

export interface BackupSnapshot {
  id: string;
  createdAt: string;
  label: string;
  kind: 'auto' | 'manual' | 'pre-restore';
  createdBy: string;
  counts: {
    students: number;
    teachers: number;
    staff: number;
    classes: number;
    attendance: number;
    grades: number;
    visitors: number;
    sanctions: number;
  };
  payload: Record<string, unknown>;
}

const MAX_BACKUPS = 15;
const MAX_AUDIT_ENTRIES = 800;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
  } catch {
    return false;
  }
}

export function openSchoolDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (!isIndexedDbAvailable()) {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_USERS)) {
          const usersStore = db.createObjectStore(STORE_USERS, { keyPath: 'id' });
          usersStore.createIndex('username', 'username', { unique: true });
        }
        if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
          const backupStore = db.createObjectStore(STORE_BACKUPS, { keyPath: 'id' });
          backupStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
          const qStore = db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: 'opId' });
          qStore.createIndex('clientUpdatedAt', 'clientUpdatedAt', { unique: false });
          qStore.createIndex('collectionKey', 'collectionKey', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_RECORD_META)) {
          const mStore = db.createObjectStore(STORE_RECORD_META, { keyPath: 'key' });
          mStore.createIndex('collectionKey', 'collectionKey', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_CONFLICTS)) {
          const cStore = db.createObjectStore(STORE_CONFLICTS, { keyPath: 'id' });
          cStore.createIndex('status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_AUDIT_LOG)) {
          const aStore = db.createObjectStore(STORE_AUDIT_LOG, { keyPath: 'id' });
          aStore.createIndex('timestamp', 'timestamp', { unique: false });
          aStore.createIndex('category', 'category', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_DEVICES)) {
          db.createObjectStore(STORE_DEVICES, { keyPath: 'deviceId' });
        }
      };

      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = () => {
        console.warn('IndexedDB failed to open; falling back to localStorage.', req.error);
        resolve(null);
      };

      req.onblocked = () => {
        console.warn('IndexedDB open blocked by another tab.');
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted?.();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported storage manager
  }
  return false;
}

export async function kvGetAll(keys: string[]): Promise<{ values: Record<string, unknown>; backend: 'indexeddb' | 'localstorage' }> {
  const values: Record<string, unknown> = {};
  const db = await openSchoolDb();

  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_KV, 'readonly');
        const store = tx.objectStore(STORE_KV);
        let remaining = keys.length;
        if (remaining === 0) {
          resolve();
          return;
        }
        for (const key of keys) {
          const req = store.get(key);
          req.onsuccess = () => {
            if (req.result !== undefined) {
              values[key] = req.result;
            }
            remaining -= 1;
            if (remaining === 0) resolve();
          };
          req.onerror = () => {
            remaining -= 1;
            if (remaining === 0) resolve();
          };
        }
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return { values, backend: 'indexeddb' };
  }

  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) values[key] = JSON.parse(raw);
    } catch {
      // Ignore malformed entries
    }
  }
  return { values, backend: 'localstorage' };
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  const db = await openSchoolDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_KV, 'readwrite');
        tx.objectStore(STORE_KV).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function kvSetMany(entries: Record<string, unknown>): Promise<void> {
  const db = await openSchoolDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_KV, 'readwrite');
        const store = tx.objectStore(STORE_KV);
        for (const [k, v] of Object.entries(entries)) {
          store.put(v, k);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  for (const [k, v] of Object.entries(entries)) {
    try {
      window.localStorage.setItem(k, JSON.stringify(v));
    } catch {
      // Ignore storage quota errors
    }
  }
}

// --- Generic helpers for v2 sync stores ---

async function storeGetAll<T>(storeName: string, fallbackKey: string): Promise<T[]> {
  const db = await openSchoolDb();
  if (db && db.objectStoreNames.contains(storeName)) {
    return new Promise<T[]>((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve((req.result as T[] | undefined) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }
  try {
    const raw = window.localStorage.getItem(fallbackKey);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

async function storePutMany<T>(
  storeName: string,
  items: T[],
  fallbackKey: string,
  keyField: keyof T
): Promise<void> {
  if (items.length === 0) return;
  const db = await openSchoolDb();
  if (db && db.objectStoreNames.contains(storeName)) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }
  try {
    const existing = await storeGetAll<T>(storeName, fallbackKey);
    const map = new Map<unknown, T>(existing.map((it) => [it[keyField], it]));
    for (const item of items) {
      map.set(item[keyField], item);
    }
    window.localStorage.setItem(fallbackKey, JSON.stringify(Array.from(map.values())));
  } catch {
    // Ignore storage quota
  }
}

async function storeDeleteMany<T>(
  storeName: string,
  keys: string[],
  fallbackKey: string,
  keyField: keyof T
): Promise<void> {
  if (keys.length === 0) return;
  const db = await openSchoolDb();
  if (db && db.objectStoreNames.contains(storeName)) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        for (const k of keys) {
          store.delete(k);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }
  try {
    const keySet = new Set(keys);
    const existing = await storeGetAll<T>(storeName, fallbackKey);
    window.localStorage.setItem(
      fallbackKey,
      JSON.stringify(existing.filter((it) => !keySet.has(String(it[keyField]))))
    );
  } catch {
    // Ignore
  }
}

// --- Sync Queue ---

const FB_QUEUE = 'school_sync_queue_fb_v1';
const FB_META = 'school_record_meta_fb_v1';
const FB_CONFLICTS = 'school_conflicts_fb_v1';
const FB_AUDIT = 'school_audit_log_fb_v1';
const FB_DEVICES = 'school_devices_fb_v1';

export async function listSyncQueue(): Promise<SyncQueueItem[]> {
  const items = await storeGetAll<SyncQueueItem>(STORE_SYNC_QUEUE, FB_QUEUE);
  return items.sort((a, b) => a.clientUpdatedAt.localeCompare(b.clientUpdatedAt));
}

export async function putSyncQueueItems(items: SyncQueueItem[]): Promise<void> {
  await storePutMany<SyncQueueItem>(STORE_SYNC_QUEUE, items, FB_QUEUE, 'opId');
}

export async function removeSyncQueueItems(opIds: string[]): Promise<void> {
  await storeDeleteMany<SyncQueueItem>(STORE_SYNC_QUEUE, opIds, FB_QUEUE, 'opId');
}

// --- Record Version Metadata ---

export async function listRecordMeta(): Promise<RecordSyncMeta[]> {
  return storeGetAll<RecordSyncMeta>(STORE_RECORD_META, FB_META);
}

export async function putRecordMeta(items: RecordSyncMeta[]): Promise<void> {
  await storePutMany<RecordSyncMeta>(STORE_RECORD_META, items, FB_META, 'key');
}

// --- Conflicts ---

export async function listConflicts(): Promise<SyncConflict[]> {
  const items = await storeGetAll<SyncConflict>(STORE_CONFLICTS, FB_CONFLICTS);
  return items.sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}

export async function putConflicts(items: SyncConflict[]): Promise<void> {
  await storePutMany<SyncConflict>(STORE_CONFLICTS, items, FB_CONFLICTS, 'id');
}

// --- Audit Log ---

export async function listAuditLog(): Promise<AuditLogEntry[]> {
  const items = await storeGetAll<AuditLogEntry>(STORE_AUDIT_LOG, FB_AUDIT);
  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function appendAuditEntries(entries: AuditLogEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await storePutMany<AuditLogEntry>(STORE_AUDIT_LOG, entries, FB_AUDIT, 'id');
  const all = await listAuditLog();
  if (all.length > MAX_AUDIT_ENTRIES) {
    const excess = all.slice(MAX_AUDIT_ENTRIES).map((e) => e.id);
    await storeDeleteMany<AuditLogEntry>(STORE_AUDIT_LOG, excess, FB_AUDIT, 'id');
  }
}

// --- Devices ---

export async function listDevices(): Promise<DeviceSyncInfo[]> {
  const items = await storeGetAll<DeviceSyncInfo>(STORE_DEVICES, FB_DEVICES);
  return items.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
}

export async function putDevices(items: DeviceSyncInfo[]): Promise<void> {
  await storePutMany<DeviceSyncInfo>(STORE_DEVICES, items, FB_DEVICES, 'deviceId');
}

// --- Versioned Local Backup Snapshots ---

export async function listBackups(): Promise<BackupSnapshot[]> {
  const db = await openSchoolDb();
  if (!db) return [];
  return new Promise<BackupSnapshot[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readonly');
      const req = tx.objectStore(STORE_BACKUPS).getAll();
      req.onsuccess = () => {
        const items = (req.result as BackupSnapshot[] | undefined) ?? [];
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveBackup(snapshot: BackupSnapshot): Promise<BackupSnapshot[]> {
  const db = await openSchoolDb();
  if (!db) return [];
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readwrite');
      tx.objectStore(STORE_BACKUPS).put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  const all = await listBackups();
  if (all.length > MAX_BACKUPS) {
    const toDelete = all.slice(MAX_BACKUPS);
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_BACKUPS, 'readwrite');
        const store = tx.objectStore(STORE_BACKUPS);
        for (const old of toDelete) {
          store.delete(old.id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return all.slice(0, MAX_BACKUPS);
  }
  return all;
}

export async function deleteBackup(id: string): Promise<BackupSnapshot[]> {
  const db = await openSchoolDb();
  if (!db) return [];
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readwrite');
      tx.objectStore(STORE_BACKUPS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  return listBackups();
}

export async function estimateStorageUsage(): Promise<{ usageBytes: number; quotaBytes: number } | null> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 0,
      };
    }
  } catch {
    // Ignore
  }
  return null;
}
