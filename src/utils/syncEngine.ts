// Offline-first synchronization engine for Institut Rue Ali Belhouane – Nabeul
// Handles record-level diffing, persistent offline outbox operations, three-way conflict detection
// & resolution, immutable audit logging, live BroadcastChannel multi-tab sync, and versioned
// cross-device .sync.json delta packages (without requiring a cloud server).

import type { Language } from '../types/school';
import type { UserRole } from '../types/auth';
import type {
  AuditAction,
  AuditCategory,
  AuditLogEntry,
  DeviceSyncInfo,
  RecordSyncMeta,
  SyncConflict,
  SyncPackageV1,
  SyncQueueItem,
} from '../types/sync';
import { COLLECTION_LABELS, GUARD_ALLOWED_SYNC_KEYS } from '../types/sync';

export const SYNC_CHANNEL_NAME = 'institut_ali_belhouane_sync_v1';
export const DEVICE_ID_STORAGE_KEY = 'sync_device_id_v1';
export const DEVICE_LABEL_STORAGE_KEY = 'sync_device_label_v1';
export const LAST_SYNC_STORAGE_KEY = 'sync_last_synced_at_v1';

export type SyncPeerMessage =
  | { type: 'PING'; tabId?: string; device: DeviceSyncInfo }
  | { type: 'PONG'; tabId?: string; device: DeviceSyncInfo }
  | {
      type: 'DELTA';
      senderId: string;
      tabId: string;
      device: DeviceSyncInfo;
      operations: SyncQueueItem[];
      meta: RecordSyncMeta[];
      audit: AuditLogEntry[];
    }
  | {
      type: 'CONFLICT_RESOLVED';
      senderId: string;
      tabId: string;
      conflictId: string;
    };

export interface SyncActorContext {
  deviceId: string;
  deviceLabel: string;
  actorName: string;
  actorRole: UserRole;
  offline: boolean;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSyncId(prefix = 'id'): string {
  if (typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function') {
    return `${prefix}_${window.crypto.randomUUID()}`;
  }
  const bytes = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  }
  return `${prefix}_${Date.now()}_${toHex(bytes)}`;
}

export function detectPlatformLabel(): { labelAr: string; platform: string } {
  if (typeof navigator === 'undefined') {
    return { labelAr: 'جهاز المعهد', platform: 'Web' };
  }
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return { labelAr: 'هاتف / لوحة Android', platform: 'Android' };
  if (/iphone|ipad|ipod/.test(ua)) return { labelAr: 'جهاز iPhone / iPad', platform: 'iOS' };
  if (ua.includes('windows')) return { labelAr: 'حاسوب Windows', platform: 'Windows' };
  if (ua.includes('mac os')) return { labelAr: 'حاسوب Mac', platform: 'macOS' };
  if (ua.includes('linux')) return { labelAr: 'حاسوب Linux', platform: 'Linux' };
  return { labelAr: 'متصفح الويب', platform: 'Web' };
}

export function metaKey(collectionKey: string, recordId: string): string {
  return `${collectionKey}::${recordId}`;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(',')}}`;
}

export function isDeepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  return stableStringify(a) === stableStringify(b);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function isEntityArray(v: unknown): v is Array<Record<string, unknown>> {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.every((item) => isPlainObject(item) && (typeof item.id === 'string' || typeof item.id === 'number'))
  );
}

export function summarizeRecord(collectionKey: string, record: unknown): string {
  if (collectionKey === 'school_gate_open') {
    return record ? 'مفتوحة' : 'مغلقة';
  }
  if (!isPlainObject(record)) return String(record ?? '');
  const candidate =
    record.name ??
    record.personName ??
    record.studentName ??
    record.teacherName ??
    record.title ??
    record.subject ??
    record.decisionNumber ??
    record.reference ??
    record.text ??
    record.date ??
    record.id;
  const text = String(candidate ?? '').trim();
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

export function makeAuditEntry(
  ctx: SyncActorContext,
  input: {
    category: AuditCategory;
    action: AuditAction;
    collectionKey?: string;
    recordId?: string;
    summaryAr: string;
    summaryFr: string;
  }
): AuditLogEntry {
  return {
    id: generateSyncId('aud'),
    timestamp: new Date().toISOString(),
    actorName: ctx.actorName,
    actorRole: ctx.actorRole,
    deviceId: ctx.deviceId,
    deviceLabel: ctx.deviceLabel,
    category: input.category,
    action: input.action,
    collectionKey: input.collectionKey,
    recordId: input.recordId,
    summaryAr: input.summaryAr,
    summaryFr: input.summaryFr,
    offline: ctx.offline,
  };
}

export function diffCollectionChange(
  collectionKey: string,
  prevValue: unknown,
  nextValue: unknown,
  metaMap: Map<string, RecordSyncMeta>,
  ctx: SyncActorContext
): {
  operations: SyncQueueItem[];
  updatedMeta: RecordSyncMeta[];
  auditEntries: AuditLogEntry[];
} {
  const operations: SyncQueueItem[] = [];
  const updatedMeta: RecordSyncMeta[] = [];
  const auditEntries: AuditLogEntry[] = [];
  const now = new Date().toISOString();
  const label = COLLECTION_LABELS[collectionKey] ?? { ar: collectionKey, fr: collectionKey };
  const targetSyncState = ctx.offline ? 'pending' : 'synced';

  // Scalar or non-id array (e.g. school_gate_open, school_missions_v2)
  const bothEmptyOrEntity =
    Array.isArray(prevValue) &&
    Array.isArray(nextValue) &&
    (isEntityArray(prevValue) || isEntityArray(nextValue)) &&
    collectionKey !== 'school_missions_v2';

  if (!bothEmptyOrEntity) {
    if (isDeepEqual(prevValue, nextValue)) {
      return { operations, updatedMeta, auditEntries };
    }
    const recordId = '__singleton__';
    const existing = metaMap.get(metaKey(collectionKey, recordId));
    const baseVersion = existing?.version ?? 0;
    const summaryAr = `تحديث ${label.ar}: ${summarizeRecord(collectionKey, nextValue)}`;
    const summaryFr = `Mise à jour ${label.fr}`;

    operations.push({
      opId: generateSyncId('op'),
      collectionKey,
      recordId,
      action: 'set',
      summaryAr,
      summaryFr,
      payload: nextValue,
      basePayload: prevValue,
      baseVersion,
      baseUpdatedAt: existing?.updatedAt ?? null,
      clientUpdatedAt: now,
      deviceId: ctx.deviceId,
      deviceLabel: ctx.deviceLabel,
      actorName: ctx.actorName,
      actorRole: ctx.actorRole,
      status: 'pending',
      retries: 0,
    });
    updatedMeta.push({
      key: metaKey(collectionKey, recordId),
      collectionKey,
      recordId,
      version: baseVersion + 1,
      updatedAt: now,
      updatedBy: ctx.actorName,
      deviceId: ctx.deviceId,
      syncState: targetSyncState,
      snapshot: nextValue,
    });
    auditEntries.push(
      makeAuditEntry(ctx, {
        category: 'data',
        action: 'update',
        collectionKey,
        recordId,
        summaryAr,
        summaryFr,
      })
    );
    return { operations, updatedMeta, auditEntries };
  }

  const prevArr = prevValue as Array<Record<string, unknown>>;
  const nextArr = nextValue as Array<Record<string, unknown>>;
  const prevMap = new Map<string, Record<string, unknown>>();
  for (const item of prevArr) {
    if (isPlainObject(item) && (typeof item.id === 'string' || typeof item.id === 'number')) {
      prevMap.set(String(item.id), item);
    }
  }
  const nextMap = new Map<string, Record<string, unknown>>();
  for (const item of nextArr) {
    if (isPlainObject(item) && (typeof item.id === 'string' || typeof item.id === 'number')) {
      nextMap.set(String(item.id), item);
    }
  }

  // Created & updated
  for (const [id, nextItem] of nextMap.entries()) {
    const prevItem = prevMap.get(id);
    const existing = metaMap.get(metaKey(collectionKey, id));
    const baseVersion = existing?.version ?? (prevItem ? 1 : 0);

    if (!prevItem) {
      const name = summarizeRecord(collectionKey, nextItem);
      const summaryAr = `إضافة في ${label.ar}: ${name}`;
      const summaryFr = `Ajout dans ${label.fr} : ${name}`;
      operations.push({
        opId: generateSyncId('op'),
        collectionKey,
        recordId: id,
        action: 'create',
        summaryAr,
        summaryFr,
        payload: nextItem,
        basePayload: null,
        baseVersion: 0,
        baseUpdatedAt: null,
        clientUpdatedAt: now,
        deviceId: ctx.deviceId,
        deviceLabel: ctx.deviceLabel,
        actorName: ctx.actorName,
        actorRole: ctx.actorRole,
        status: 'pending',
        retries: 0,
      });
      updatedMeta.push({
        key: metaKey(collectionKey, id),
        collectionKey,
        recordId: id,
        version: 1,
        updatedAt: now,
        updatedBy: ctx.actorName,
        deviceId: ctx.deviceId,
        syncState: targetSyncState,
        snapshot: nextItem,
      });
      auditEntries.push(
        makeAuditEntry(ctx, {
          category: 'data',
          action: 'create',
          collectionKey,
          recordId: id,
          summaryAr,
          summaryFr,
        })
      );
    } else if (!isDeepEqual(prevItem, nextItem)) {
      const name = summarizeRecord(collectionKey, nextItem);
      const summaryAr = `تعديل في ${label.ar}: ${name}`;
      const summaryFr = `Modification dans ${label.fr} : ${name}`;
      operations.push({
        opId: generateSyncId('op'),
        collectionKey,
        recordId: id,
        action: 'update',
        summaryAr,
        summaryFr,
        payload: nextItem,
        basePayload: prevItem,
        baseVersion,
        baseUpdatedAt: existing?.updatedAt ?? null,
        clientUpdatedAt: now,
        deviceId: ctx.deviceId,
        deviceLabel: ctx.deviceLabel,
        actorName: ctx.actorName,
        actorRole: ctx.actorRole,
        status: 'pending',
        retries: 0,
      });
      updatedMeta.push({
        key: metaKey(collectionKey, id),
        collectionKey,
        recordId: id,
        version: baseVersion + 1,
        updatedAt: now,
        updatedBy: ctx.actorName,
        deviceId: ctx.deviceId,
        syncState: targetSyncState,
        snapshot: nextItem,
      });
      auditEntries.push(
        makeAuditEntry(ctx, {
          category: 'data',
          action: 'update',
          collectionKey,
          recordId: id,
          summaryAr,
          summaryFr,
        })
      );
    }
  }

  // Deleted
  for (const [id, prevItem] of prevMap.entries()) {
    if (!nextMap.has(id)) {
      const existing = metaMap.get(metaKey(collectionKey, id));
      const baseVersion = existing?.version ?? 1;
      const name = summarizeRecord(collectionKey, prevItem);
      const summaryAr = `حذف من ${label.ar}: ${name}`;
      const summaryFr = `Suppression dans ${label.fr} : ${name}`;
      operations.push({
        opId: generateSyncId('op'),
        collectionKey,
        recordId: id,
        action: 'delete',
        summaryAr,
        summaryFr,
        payload: null,
        basePayload: prevItem,
        baseVersion,
        baseUpdatedAt: existing?.updatedAt ?? null,
        clientUpdatedAt: now,
        deviceId: ctx.deviceId,
        deviceLabel: ctx.deviceLabel,
        actorName: ctx.actorName,
        actorRole: ctx.actorRole,
        status: 'pending',
        retries: 0,
      });
      updatedMeta.push({
        key: metaKey(collectionKey, id),
        collectionKey,
        recordId: id,
        version: baseVersion + 1,
        updatedAt: now,
        updatedBy: ctx.actorName,
        deviceId: ctx.deviceId,
        syncState: targetSyncState,
        snapshot: null,
      });
      auditEntries.push(
        makeAuditEntry(ctx, {
          category: 'data',
          action: 'delete',
          collectionKey,
          recordId: id,
          summaryAr,
          summaryFr,
        })
      );
    }
  }

  return { operations, updatedMeta, auditEntries };
}

export function computeDiffFields(localData: unknown, remoteData: unknown): string[] {
  if (!isPlainObject(localData) || !isPlainObject(remoteData)) {
    return isDeepEqual(localData, remoteData) ? [] : ['value'];
  }
  const keys = new Set([...Object.keys(localData), ...Object.keys(remoteData)]);
  const diffs: string[] = [];
  for (const k of keys) {
    if (k === 'id') continue;
    if (!isDeepEqual(localData[k], remoteData[k])) {
      diffs.push(k);
    }
  }
  return diffs;
}

export function threeWayMerge(
  base: unknown,
  local: unknown,
  remote: unknown,
  localUpdatedAt: string,
  remoteUpdatedAt: string
): unknown {
  if (!isPlainObject(local) || !isPlainObject(remote)) {
    return remoteUpdatedAt > localUpdatedAt ? remote : local;
  }
  const baseObj = isPlainObject(base) ? base : {};
  const keys = new Set([...Object.keys(baseObj), ...Object.keys(local), ...Object.keys(remote)]);
  const merged: Record<string, unknown> = { ...local };

  for (const k of keys) {
    if (k === 'id') {
      merged[k] = local[k] ?? remote[k];
      continue;
    }
    const bVal = baseObj[k];
    const lVal = local[k];
    const rVal = remote[k];
    const localChanged = !isDeepEqual(bVal, lVal);
    const remoteChanged = !isDeepEqual(bVal, rVal);

    if (localChanged && !remoteChanged) {
      merged[k] = lVal;
    } else if (!localChanged && remoteChanged) {
      merged[k] = rVal;
    } else if (localChanged && remoteChanged && !isDeepEqual(lVal, rVal)) {
      merged[k] = remoteUpdatedAt > localUpdatedAt ? rVal : lVal;
    }
  }
  return merged;
}

export function applyOperationToCollection(
  currentValue: unknown,
  op: Pick<SyncQueueItem, 'collectionKey' | 'recordId' | 'action' | 'payload'>
): unknown {
  if (op.recordId === '__singleton__' || op.action === 'set') {
    return op.payload;
  }
  const arr = Array.isArray(currentValue)
    ? ([...currentValue] as Array<Record<string, unknown>>)
    : [];
  const idx = arr.findIndex(
    (item) =>
      isPlainObject(item) &&
      (typeof item.id === 'string' || typeof item.id === 'number') &&
      String(item.id) === op.recordId
  );

  if (op.action === 'delete') {
    if (idx >= 0) arr.splice(idx, 1);
    return arr;
  }
  if (isPlainObject(op.payload)) {
    if (idx >= 0) {
      arr[idx] = op.payload;
    } else {
      arr.push(op.payload);
    }
  }
  return arr;
}

export interface MergeResult {
  patchedCollections: Record<string, unknown>;
  updatedMeta: RecordSyncMeta[];
  newConflicts: SyncConflict[];
  appliedCount: number;
  skippedCount: number;
}

export function mergeIncomingOperations(
  currentCollections: Record<string, unknown>,
  metaMap: Map<string, RecordSyncMeta>,
  operations: SyncQueueItem[],
  senderRole: UserRole
): MergeResult {
  const working = { ...currentCollections };
  const patchedCollections: Record<string, unknown> = {};
  const updatedMeta: RecordSyncMeta[] = [];
  const newConflicts: SyncConflict[] = [];
  let appliedCount = 0;
  let skippedCount = 0;

  for (const op of operations) {
    if (senderRole === 'guard' && !GUARD_ALLOWED_SYNC_KEYS.has(op.collectionKey)) {
      skippedCount += 1;
      continue;
    }
    const key = metaKey(op.collectionKey, op.recordId);
    const localMeta = metaMap.get(key);

    // Determine current local data for this record
    let localData: unknown = undefined;
    if (op.recordId === '__singleton__' || op.action === 'set') {
      localData = working[op.collectionKey];
    } else if (Array.isArray(working[op.collectionKey])) {
      const arr = working[op.collectionKey] as Array<Record<string, unknown>>;
      localData = arr.find(
        (it) => isPlainObject(it) && String(it.id) === op.recordId
      );
    }

    // Already identical -> mark synced without conflict
    if (op.action !== 'delete' && isDeepEqual(localData, op.payload)) {
      skippedCount += 1;
      continue;
    }
    if (op.action === 'delete' && localData === undefined) {
      skippedCount += 1;
      continue;
    }

    // Conflict detection: local has a pending edit OR local was modified concurrently by a different device
    const localHasPending =
      localMeta?.syncState === 'pending' || localMeta?.syncState === 'conflict';
    const localModifiedAfterBase =
      localMeta !== undefined &&
      localMeta.deviceId !== op.deviceId &&
      localMeta.version > op.baseVersion &&
      op.baseVersion > 0;

    if (localHasPending || localModifiedAfterBase) {
      const diffFields = computeDiffFields(localData, op.payload);
      newConflicts.push({
        id: generateSyncId('cnf'),
        collectionKey: op.collectionKey,
        recordId: op.recordId,
        label: summarizeRecord(op.collectionKey, localData ?? op.payload ?? op.basePayload),
        detectedAt: new Date().toISOString(),
        localVersion: localMeta?.version ?? 1,
        localUpdatedAt: localMeta?.updatedAt ?? new Date().toISOString(),
        localActor: localMeta?.updatedBy ?? 'المستخدم المحلي',
        localDevice: localMeta?.deviceId ?? 'local',
        localData: localData ?? null,
        remoteVersion: op.baseVersion + 1,
        remoteUpdatedAt: op.clientUpdatedAt,
        remoteActor: op.actorName,
        remoteDevice: op.deviceLabel || op.deviceId,
        remoteData: op.payload ?? null,
        baseData: op.basePayload ?? null,
        diffFields,
        status: 'open',
      });
      if (localMeta) {
        updatedMeta.push({ ...localMeta, syncState: 'conflict' });
      }
      continue;
    }

    // Safe to apply incoming operation
    const nextCol = applyOperationToCollection(working[op.collectionKey], op);
    working[op.collectionKey] = nextCol;
    patchedCollections[op.collectionKey] = nextCol;
    const nextMeta: RecordSyncMeta = {
      key,
      collectionKey: op.collectionKey,
      recordId: op.recordId,
      version: Math.max((localMeta?.version ?? 0) + 1, op.baseVersion + 1),
      updatedAt: op.clientUpdatedAt,
      updatedBy: op.actorName,
      deviceId: op.deviceId,
      syncState: 'synced',
      snapshot: op.payload ?? null,
    };
    metaMap.set(key, nextMeta);
    updatedMeta.push(nextMeta);
    appliedCount += 1;
  }

  return { patchedCollections, updatedMeta, newConflicts, appliedCount, skippedCount };
}

export function buildSyncPackage(
  device: DeviceSyncInfo,
  actorName: string,
  actorRole: UserRole,
  allCollections: Record<string, unknown>,
  meta: RecordSyncMeta[],
  operations: SyncQueueItem[],
  audit: AuditLogEntry[]
): SyncPackageV1 {
  const isGuard = actorRole === 'guard';
  const filteredCollections: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(allCollections)) {
    if (!isGuard || GUARD_ALLOWED_SYNC_KEYS.has(k)) {
      filteredCollections[k] = v;
    }
  }
  const filteredMeta = isGuard
    ? meta.filter((m) => GUARD_ALLOWED_SYNC_KEYS.has(m.collectionKey))
    : meta;
  const filteredOps = isGuard
    ? operations.filter((o) => GUARD_ALLOWED_SYNC_KEYS.has(o.collectionKey))
    : operations;
  const filteredAudit = isGuard
    ? audit.filter((a) => !a.collectionKey || GUARD_ALLOWED_SYNC_KEYS.has(a.collectionKey)).slice(0, 150)
    : audit.slice(0, 200);

  return {
    format: 'iab_sync_delta_v1',
    exportedAt: new Date().toISOString(),
    sourceDevice: { ...device, isCurrent: false },
    exportedBy: actorName,
    exportedRole: actorRole,
    collections: filteredCollections,
    meta: filteredMeta,
    operations: filteredOps,
    audit: filteredAudit,
  };
}

export function parseSyncPackage(raw: unknown): SyncPackageV1 | null {
  if (!isPlainObject(raw)) return null;
  if (raw.format !== 'iab_sync_delta_v1') return null;
  if (!isPlainObject(raw.collections) || !isPlainObject(raw.sourceDevice)) return null;
  if (typeof raw.exportedAt !== 'string' || typeof raw.exportedRole !== 'string') return null;
  return {
    format: 'iab_sync_delta_v1',
    exportedAt: raw.exportedAt,
    sourceDevice: raw.sourceDevice as unknown as DeviceSyncInfo,
    exportedBy: typeof raw.exportedBy === 'string' ? raw.exportedBy : 'جهاز آخر',
    exportedRole: raw.exportedRole as UserRole,
    collections: raw.collections,
    meta: Array.isArray(raw.meta) ? (raw.meta as RecordSyncMeta[]) : [],
    operations: Array.isArray(raw.operations) ? (raw.operations as SyncQueueItem[]) : [],
    audit: Array.isArray(raw.audit) ? (raw.audit as AuditLogEntry[]) : [],
  };
}

export function convertPackageToOperations(
  pkg: SyncPackageV1,
  currentCollections: Record<string, unknown>,
  localMetaMap: Map<string, RecordSyncMeta>
): SyncQueueItem[] {
  const ops: SyncQueueItem[] = [...pkg.operations];
  const seen = new Set(ops.map((o) => metaKey(o.collectionKey, o.recordId)));
  const pkgMetaMap = new Map(pkg.meta.map((m) => [m.key, m]));

  for (const [colKey, remoteVal] of Object.entries(pkg.collections)) {
    if (pkg.exportedRole === 'guard' && !GUARD_ALLOWED_SYNC_KEYS.has(colKey)) continue;
    const localVal = currentCollections[colKey];
    if (isDeepEqual(localVal, remoteVal)) continue;

    if (Array.isArray(remoteVal) && isEntityArray(remoteVal) && colKey !== 'school_missions_v2') {
      const localArr = Array.isArray(localVal) ? (localVal as Array<Record<string, unknown>>) : [];
      const localMap = new Map(
        localArr
          .filter((it) => isPlainObject(it) && (typeof it.id === 'string' || typeof it.id === 'number'))
          .map((it) => [String(it.id), it])
      );
      for (const rItem of remoteVal) {
        const id = String(rItem.id);
        const mk = metaKey(colKey, id);
        if (seen.has(mk)) continue;
        const lItem = localMap.get(id);
        if (isDeepEqual(lItem, rItem)) continue;
        const rMeta = pkgMetaMap.get(mk);
        const lMeta = localMetaMap.get(mk);
        const label = COLLECTION_LABELS[colKey] ?? { ar: colKey, fr: colKey };
        const name = summarizeRecord(colKey, rItem);
        ops.push({
          opId: generateSyncId('pkg'),
          collectionKey: colKey,
          recordId: id,
          action: lItem ? 'update' : 'create',
          summaryAr: `${lItem ? 'تعديل' : 'إضافة'} من جهاز آخر (${label.ar}): ${name}`,
          summaryFr: `Import (${label.fr}) : ${name}`,
          payload: rItem,
          basePayload: lItem ?? null,
          baseVersion: lItem ? Math.min(rMeta?.version ? rMeta.version - 1 : 0, lMeta?.version ?? 0) : 0,
          baseUpdatedAt: rMeta?.updatedAt ?? pkg.exportedAt,
          clientUpdatedAt: rMeta?.updatedAt ?? pkg.exportedAt,
          deviceId: pkg.sourceDevice.deviceId,
          deviceLabel: pkg.sourceDevice.label,
          actorName: rMeta?.updatedBy ?? pkg.exportedBy,
          actorRole: pkg.exportedRole,
          status: 'pending',
          retries: 0,
        });
        seen.add(mk);
      }
    } else if (colKey === 'school_gate_open' && typeof remoteVal === 'boolean') {
      const mk = metaKey(colKey, '__singleton__');
      if (!seen.has(mk)) {
        const rMeta = pkgMetaMap.get(mk);
        const lMeta = localMetaMap.get(mk);
        ops.push({
          opId: generateSyncId('pkg'),
          collectionKey: colKey,
          recordId: '__singleton__',
          action: 'set',
          summaryAr: `تحديث حالة البوابة الرئيسية من جهاز آخر: ${remoteVal ? 'مفتوحة' : 'مغلقة'}`,
          summaryFr: `Mise à jour portail : ${remoteVal ? 'Ouvert' : 'Fermé'}`,
          payload: remoteVal,
          basePayload: typeof localVal === 'boolean' ? localVal : null,
          baseVersion: Math.min(rMeta?.version ? rMeta.version - 1 : 0, lMeta?.version ?? 0),
          baseUpdatedAt: rMeta?.updatedAt ?? pkg.exportedAt,
          clientUpdatedAt: rMeta?.updatedAt ?? pkg.exportedAt,
          deviceId: pkg.sourceDevice.deviceId,
          deviceLabel: pkg.sourceDevice.label,
          actorName: rMeta?.updatedBy ?? pkg.exportedBy,
          actorRole: pkg.exportedRole,
          status: 'pending',
          retries: 0,
        });
        seen.add(mk);
      }
    }
  }
  return ops;
}

export function openSyncChannel(
  onMessage: (msg: SyncPeerMessage) => void
): { post: (msg: SyncPeerMessage) => void; close: () => void } {
  if (typeof window === 'undefined' || typeof window.BroadcastChannel === 'undefined') {
    return { post: () => {}, close: () => {} };
  }
  try {
    const channel = new window.BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.onmessage = (ev: MessageEvent<SyncPeerMessage>) => {
      if (ev.data && typeof ev.data === 'object' && typeof ev.data.type === 'string') {
        onMessage(ev.data);
      }
    };
    return {
      post: (msg: SyncPeerMessage) => {
        try {
          channel.postMessage(msg);
        } catch {
          // Ignore closed channel
        }
      },
      close: () => {
        try {
          channel.close();
        } catch {
          // Ignore
        }
      },
    };
  } catch {
    return { post: () => {}, close: () => {} };
  }
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportAuditLogCsv(entries: AuditLogEntry[], lang: Language): void {
  const headers =
    lang === 'fr'
      ? ['Date/Heure', 'Utilisateur', 'Rôle', 'Appareil', 'Catégorie', 'Action', 'Hors ligne', 'Détails']
      : ['التاريخ والوقت', 'المستخدم', 'الدور', 'الجهاز', 'الصنف', 'الإجراء', 'دون إنترنت', 'التفاصيل'];

  const rows = entries.map((e) => [
    e.timestamp,
    e.actorName,
    e.actorRole,
    e.deviceLabel,
    e.category,
    e.action,
    e.offline ? (lang === 'fr' ? 'Oui' : 'نعم') : lang === 'fr' ? 'Non' : 'لا',
    lang === 'fr' ? e.summaryFr : e.summaryAr,
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-log-ali-belhouane-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
