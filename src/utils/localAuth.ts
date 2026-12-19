// Local device account management using Web Crypto PBKDF2-SHA256 + random per-user salt.
// Zero hardcoded passwords. Credentials never leave this device.
// Note: Because cloud Firebase was declined, accounts protect access on this device only.

import type { AuthSession, LocalUserRecord, PublicUser, UserRole } from '../types/auth';
import { ROLE_LABELS } from '../types/auth';
import { openSchoolDb, STORE_USERS } from './schoolDb';

const SESSION_KEY = 'school_auth_session_v1';
const FALLBACK_USERS_KEY = 'school_local_users_fallback_v1';
const PBKDF2_ITERATIONS = 100_000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isWebCryptoAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

async function deriveHash(password: string, saltHex: string, iterations: number): Promise<string> {
  if (!window.crypto?.subtle) {
    throw new Error('WEB_CRYPTO_UNAVAILABLE');
  }
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = fromHex(saltHex);
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(bits));
}

function stripSecrets(rec: LocalUserRecord): PublicUser {
  return {
    id: rec.id,
    username: rec.username,
    displayName: rec.displayName,
    role: rec.role,
    allowedClasses: rec.allowedClasses,
    active: rec.active,
    createdAt: rec.createdAt,
  };
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '.');
}

function isValidRole(role: string): role is UserRole {
  return Object.prototype.hasOwnProperty.call(ROLE_LABELS, role);
}

function generateUserId(): string {
  if (typeof window.crypto?.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return `usr_${toHex(bytes)}`;
}

async function readAllUserRecords(): Promise<LocalUserRecord[]> {
  const db = await openSchoolDb();
  if (db) {
    return new Promise<LocalUserRecord[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_USERS, 'readonly');
        const req = tx.objectStore(STORE_USERS).getAll();
        req.onsuccess = () => resolve((req.result as LocalUserRecord[] | undefined) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }
  try {
    const raw = window.localStorage.getItem(FALLBACK_USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalUserRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeUserRecord(rec: LocalUserRecord): Promise<void> {
  const db = await openSchoolDb();
  if (db) {
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_USERS, 'readwrite');
        tx.objectStore(STORE_USERS).put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    });
    return;
  }
  const all = await readAllUserRecords();
  const next = [...all.filter((u) => u.id !== rec.id), rec];
  window.localStorage.setItem(FALLBACK_USERS_KEY, JSON.stringify(next));
}

async function removeUserRecord(id: string): Promise<void> {
  const db = await openSchoolDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_USERS, 'readwrite');
        tx.objectStore(STORE_USERS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }
  const all = await readAllUserRecords();
  window.localStorage.setItem(FALLBACK_USERS_KEY, JSON.stringify(all.filter((u) => u.id !== id)));
}

export async function listUsers(): Promise<PublicUser[]> {
  const all = await readAllUserRecords();
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(stripSecrets);
}

export type CreateUserErrorCode =
  | 'INVALID'
  | 'WEAK_PASSWORD'
  | 'DUPLICATE'
  | 'CRYPTO_UNAVAILABLE'
  | 'ROLE_FORBIDDEN';

export async function createLocalUser(input: {
  username: string;
  displayName: string;
  role: UserRole;
  password: string;
}): Promise<{ ok: true; user: PublicUser } | { ok: false; code: CreateUserErrorCode }> {
  const username = normalizeUsername(input.username);
  const displayName = input.displayName.trim();
  if (username.length < 3 || displayName.length < 2 || !isValidRole(input.role)) {
    return { ok: false, code: 'INVALID' };
  }
  if (input.password.length < 6) {
    return { ok: false, code: 'WEAK_PASSWORD' };
  }
  if (!isWebCryptoAvailable()) {
    return { ok: false, code: 'CRYPTO_UNAVAILABLE' };
  }

  const existing = await readAllUserRecords();
  if (existing.some((u) => u.username === username)) {
    return { ok: false, code: 'DUPLICATE' };
  }

  const saltBytes = new Uint8Array(16);
  window.crypto.getRandomValues(saltBytes);
  const salt = toHex(saltBytes);
  const passwordHash = await deriveHash(input.password, salt, PBKDF2_ITERATIONS);

  const record: LocalUserRecord = {
    id: generateUserId(),
    username,
    displayName,
    role: input.role,
    passwordHash,
    salt,
    iterations: PBKDF2_ITERATIONS,
    active: true,
    createdAt: new Date().toISOString(),
  };

  await writeUserRecord(record);
  return { ok: true, user: stripSecrets(record) };
}

export async function registerLocalUser(input: {
  username: string;
  displayName: string;
  role: UserRole;
  password: string;
}): Promise<{ ok: true; user: PublicUser } | { ok: false; code: CreateUserErrorCode }> {
  if (!isValidRole(input.role)) {
    return { ok: false, code: 'INVALID' };
  }
  const existing = await readAllUserRecords();
  const hasDirector = existing.some((u) => u.role === 'director' && u.active);
  if (hasDirector && input.role === 'director') {
    return { ok: false, code: 'ROLE_FORBIDDEN' };
  }
  return createLocalUser(input);
}

export async function authenticateLocalUser(
  usernameRaw: string,
  password: string
): Promise<{ ok: true; user: PublicUser } | { ok: false; code: 'INVALID_CREDENTIALS' | 'DISABLED' | 'CRYPTO_UNAVAILABLE' }> {
  if (!isWebCryptoAvailable()) {
    return { ok: false, code: 'CRYPTO_UNAVAILABLE' };
  }
  const username = normalizeUsername(usernameRaw);
  const existing = await readAllUserRecords();
  const user = existing.find((u) => u.username === username);
  if (!user) {
    return { ok: false, code: 'INVALID_CREDENTIALS' };
  }
  if (!user.active) {
    return { ok: false, code: 'DISABLED' };
  }
  const candidate = await deriveHash(password, user.salt, user.iterations || PBKDF2_ITERATIONS);
  if (!constantTimeEqual(candidate, user.passwordHash)) {
    return { ok: false, code: 'INVALID_CREDENTIALS' };
  }
  return { ok: true, user: stripSecrets(user) };
}

export async function updateLocalUserRole(id: string, role: UserRole): Promise<boolean> {
  if (!isValidRole(role)) return false;
  const existing = await readAllUserRecords();
  const target = existing.find((u) => u.id === id);
  if (!target) return false;
  if (target.role === 'director' && role !== 'director') {
    const activeDirectors = existing.filter((u) => u.role === 'director' && u.active);
    if (activeDirectors.length <= 1) return false;
  }
  await writeUserRecord({ ...target, role });
  return true;
}

export async function updateLocalUserAllowedClasses(
  id: string,
  allowedClasses: string[]
): Promise<boolean> {
  const existing = await readAllUserRecords();
  const target = existing.find((u) => u.id === id);
  if (!target) return false;
  const cleaned = Array.from(
    new Set(allowedClasses.filter((c) => typeof c === 'string' && c.trim().length > 0))
  );
  await writeUserRecord({
    ...target,
    allowedClasses: cleaned.length > 0 ? cleaned : undefined,
  });
  return true;
}

export async function toggleLocalUserActive(id: string): Promise<boolean> {
  const existing = await readAllUserRecords();
  const target = existing.find((u) => u.id === id);
  if (!target) return false;
  if (target.role === 'director' && target.active) {
    const activeDirectors = existing.filter((u) => u.role === 'director' && u.active);
    if (activeDirectors.length <= 1) return false;
  }
  await writeUserRecord({ ...target, active: !target.active });
  return true;
}

export async function resetLocalUserPassword(id: string, newPassword: string): Promise<boolean> {
  if (newPassword.length < 6 || !isWebCryptoAvailable()) return false;
  const existing = await readAllUserRecords();
  const target = existing.find((u) => u.id === id);
  if (!target) return false;
  const saltBytes = new Uint8Array(16);
  window.crypto.getRandomValues(saltBytes);
  const salt = toHex(saltBytes);
  const passwordHash = await deriveHash(newPassword, salt, PBKDF2_ITERATIONS);
  await writeUserRecord({ ...target, salt, passwordHash, iterations: PBKDF2_ITERATIONS });
  return true;
}

export async function deleteLocalUser(id: string): Promise<boolean> {
  const existing = await readAllUserRecords();
  const target = existing.find((u) => u.id === id);
  if (!target) return false;
  if (target.role === 'director') {
    const activeDirectors = existing.filter((u) => u.role === 'director' && u.active && u.id !== id);
    if (activeDirectors.length === 0) return false;
  }
  await removeUserRecord(id);
  return true;
}

export async function clearAllLocalUsers(): Promise<void> {
  const db = await openSchoolDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_USERS, 'readwrite');
        tx.objectStore(STORE_USERS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  try {
    window.localStorage.removeItem(FALLBACK_USERS_KEY);
  } catch {
    // Ignore storage restriction
  }
  clearSession();
}

// --- Session persistence (non-secret metadata only) ---

export function saveSession(session: AuthSession, remember: boolean): void {
  try {
    const raw = JSON.stringify(session);
    window.sessionStorage.setItem(SESSION_KEY, raw);
    if (remember) {
      window.localStorage.setItem(SESSION_KEY, raw);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY) ?? window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      parsed &&
      typeof parsed.userId === 'string' &&
      typeof parsed.username === 'string' &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.role === 'string'
    ) {
      return parsed as AuthSession;
    }
  } catch {
    // Ignore malformed session
  }
  return null;
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}
