// Offline-first player, account, and phone-type analytics client.
// Collects non-sensitive telemetry (NEVER passwords or student records),
// queues events in IndexedDB when offline, and flushes to /api/analytics/event when online.

import type {
  AnalyticsEventType,
  DeviceActivityRow,
  DeviceCategory,
  PlayMode,
  PlayerAnalyticsEvent,
  PlayerAnalyticsSummary,
} from '../types/analytics';
import type { Language } from '../types/school';
import { kvGetAll, kvSet } from './schoolDb';
import { DEVICE_ID_STORAGE_KEY, generateSyncId } from './syncEngine';

const OUTBOX_KEY = 'player_analytics_outbox_v1';
const CACHE_KEY = 'player_analytics_cache_v1';
const MAX_OUTBOX = 200;

export interface DetectedDeviceInfo {
  phoneModel: string;
  deviceCategory: DeviceCategory;
  os: string;
  browser: string;
  screenSize: string;
  isPwa: boolean;
}

interface NavigatorUAData {
  mobile?: boolean;
  platform?: string;
  brands?: Array<{ brand: string; version: string }>;
  getHighEntropyValues?: (hints: string[]) => Promise<{
    model?: string;
    platform?: string;
    platformVersion?: string;
  }>;
}

const SAMSUNG_SERIES_MAP: Array<[RegExp, string]> = [
  [/^SM-S92\d/i, 'Samsung Galaxy S24'],
  [/^SM-S91\d/i, 'Samsung Galaxy S23'],
  [/^SM-S90\d/i, 'Samsung Galaxy S22'],
  [/^SM-G99\d/i, 'Samsung Galaxy S21'],
  [/^SM-G98\d/i, 'Samsung Galaxy S20'],
  [/^SM-A55\d/i, 'Samsung Galaxy A55'],
  [/^SM-A54\d/i, 'Samsung Galaxy A54'],
  [/^SM-A53\d/i, 'Samsung Galaxy A53'],
  [/^SM-A52\d/i, 'Samsung Galaxy A52'],
  [/^SM-A35\d/i, 'Samsung Galaxy A35'],
  [/^SM-A34\d/i, 'Samsung Galaxy A34'],
  [/^SM-A25\d/i, 'Samsung Galaxy A25'],
  [/^SM-A24\d/i, 'Samsung Galaxy A24'],
  [/^SM-A15\d/i, 'Samsung Galaxy A15'],
  [/^SM-A14\d/i, 'Samsung Galaxy A14'],
  [/^SM-A13\d/i, 'Samsung Galaxy A13'],
  [/^SM-A05\d/i, 'Samsung Galaxy A05'],
  [/^SM-A04\d/i, 'Samsung Galaxy A04'],
  [/^SM-M/i, 'Samsung Galaxy M'],
  [/^SM-F/i, 'Samsung Galaxy Z Fold/Flip'],
  [/^SM-T/i, 'Samsung Galaxy Tab'],
  [/^SM-X/i, 'Samsung Galaxy Tab'],
  [/^SM-N/i, 'Samsung Galaxy Note'],
  [/^SM-/i, 'Samsung Galaxy'],
];

function prettifyModelCode(rawModel: string): string {
  const model = rawModel.trim().replace(/\s+Build\/.*$/i, '').replace(/;\s*wv$/i, '');
  if (!model || model.toLowerCase() === 'k') return '';

  for (const [pattern, friendly] of SAMSUNG_SERIES_MAP) {
    if (pattern.test(model)) {
      return `${friendly} (${model})`;
    }
  }
  if (/^(redmi|poco|mi\s)/i.test(model)) {
    return `Xiaomi ${model}`;
  }
  if (/^2\d{3}[0-9A-Z]{4,}/i.test(model) || /^M\d{4}[A-Z]/i.test(model)) {
    return `Xiaomi / Redmi (${model})`;
  }
  if (/^pixel\s/i.test(model)) {
    return `Google ${model}`;
  }
  if (/^rmx\d+/i.test(model)) {
    return `Realme (${model})`;
  }
  if (/^cph\d+/i.test(model)) {
    return `OPPO (${model})`;
  }
  if (/^(infinix|tecno|itel)/i.test(model)) {
    return model;
  }
  if (/^moto\s/i.test(model)) {
    return `Motorola ${model}`;
  }
  if (/^(v\d{4}|vivo)/i.test(model)) {
    return `Vivo (${model})`;
  }
  if (/^(sm-|gt-)/i.test(model)) {
    return `Samsung (${model})`;
  }
  return model;
}

function detectBrowser(ua: string): string {
  if (/edg(a|ios)?\//i.test(ua)) return 'Edge';
  if (/samsungbrowser\//i.test(ua)) return 'Samsung Internet';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/firefox\/|fxios\//i.test(ua)) return 'Firefox';
  if (/crios\/|chrome\//i.test(ua)) return 'Chrome';
  if (/safari\//i.test(ua)) return 'Safari';
  return 'Browser';
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const mq = window.matchMedia?.('(display-mode: standalone)').matches;
    const iosStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
    return Boolean(mq || iosStandalone);
  } catch {
    return false;
  }
}

function getScreenSize(): string {
  if (typeof window === 'undefined' || !window.screen) return '';
  return `${Math.round(window.screen.width)}×${Math.round(window.screen.height)}`;
}

let cachedDeviceInfo: DetectedDeviceInfo | null = null;

export async function detectDeviceInfo(): Promise<DetectedDeviceInfo> {
  if (cachedDeviceInfo) return cachedDeviceInfo;
  if (typeof navigator === 'undefined') {
    return {
      phoneModel: 'جهاز غير معروف',
      deviceCategory: 'desktop',
      os: 'Unknown',
      browser: 'Browser',
      screenSize: '',
      isPwa: false,
    };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const browser = detectBrowser(ua);
  const screenSize = getScreenSize();
  const isPwa = isStandalonePwa();

  let os = 'Unknown';
  let deviceCategory: DeviceCategory = 'desktop';
  let phoneModel = 'متصفح ويب';

  // Parse OS and base category from UA
  if (/ipad/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) {
    os = 'iPadOS';
    deviceCategory = 'tablet';
    phoneModel = 'Apple iPad';
  } else if (/iphone/i.test(ua)) {
    const ver = ua.match(/OS (\d+[_\.]\d+)/i)?.[1]?.replace('_', '.');
    os = ver ? `iOS ${ver}` : 'iOS';
    deviceCategory = 'phone';
    const w = window.screen?.width ?? 0;
    const h = window.screen?.height ?? 0;
    phoneModel = w && h ? `Apple iPhone (${Math.min(w, h)}×${Math.max(w, h)})` : 'Apple iPhone';
  } else if (/ipod/i.test(ua)) {
    os = 'iOS';
    deviceCategory = 'phone';
    phoneModel = 'Apple iPod Touch';
  } else if (/android/i.test(ua)) {
    const ver = ua.match(/Android (\d+(?:\.\d+)?)/i)?.[1];
    os = ver ? `Android ${ver}` : 'Android';
    const isMobileUa = /mobile/i.test(ua);
    deviceCategory = isMobileUa ? 'phone' : 'tablet';

    // Try UA-CH high entropy model first (gives exact model on Android Chrome/Edge)
    let modelName = '';
    const uaData = (navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData;
    if (uaData?.getHighEntropyValues) {
      try {
        const hi = await uaData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
        if (hi.model) {
          modelName = prettifyModelCode(hi.model);
        }
        if (hi.platformVersion && hi.platform?.toLowerCase() === 'android') {
          const major = hi.platformVersion.split('.')[0];
          if (major && major !== '0') os = `Android ${major}`;
        }
      } catch {
        // Permission or unsupported — fall back to UA string parsing
      }
    }

    if (!modelName) {
      const androidModelMatch = ua.match(/Android [^;)]+;\s*([^)]+?)\s*(?:Build\/|\))/i);
      if (androidModelMatch?.[1]) {
        modelName = prettifyModelCode(androidModelMatch[1]);
      }
    }

    if (!modelName) {
      if (uaLower.includes('samsung') || uaLower.includes('sm-')) modelName = 'Samsung Galaxy';
      else if (uaLower.includes('redmi')) modelName = 'Xiaomi Redmi';
      else if (uaLower.includes('poco')) modelName = 'Xiaomi POCO';
      else if (uaLower.includes('xiaomi')) modelName = 'Xiaomi';
      else if (uaLower.includes('huawei') || uaLower.includes('hms')) modelName = 'Huawei';
      else if (uaLower.includes('honor')) modelName = 'Honor';
      else if (uaLower.includes('oppo')) modelName = 'OPPO';
      else if (uaLower.includes('realme')) modelName = 'Realme';
      else if (uaLower.includes('vivo')) modelName = 'Vivo';
      else if (uaLower.includes('infinix')) modelName = 'Infinix';
      else if (uaLower.includes('tecno')) modelName = 'Tecno';
      else if (uaLower.includes('pixel')) modelName = 'Google Pixel';
      else if (uaLower.includes('oneplus')) modelName = 'OnePlus';
      else if (uaLower.includes('nokia')) modelName = 'Nokia';
      else if (uaLower.includes('motorola') || uaLower.includes('moto')) modelName = 'Motorola';
      else modelName = isMobileUa ? 'هاتف Android' : 'لوحة Android';
    }

    phoneModel = modelName;
  } else if (/windows/i.test(ua)) {
    os = /windows nt 10\.0/i.test(ua) ? 'Windows 10/11' : 'Windows';
    deviceCategory = 'desktop';
    phoneModel = 'حاسوب Windows';
  } else if (/mac os x|macintosh/i.test(ua)) {
    os = 'macOS';
    deviceCategory = 'desktop';
    phoneModel = 'حاسوب Mac';
  } else if (/cros/i.test(ua)) {
    os = 'ChromeOS';
    deviceCategory = 'desktop';
    phoneModel = 'Chromebook';
  } else if (/linux/i.test(ua)) {
    os = 'Linux';
    deviceCategory = 'desktop';
    phoneModel = 'حاسوب Linux';
  }

  cachedDeviceInfo = {
    phoneModel,
    deviceCategory,
    os,
    browser,
    screenSize,
    isPwa,
  };
  return cachedDeviceInfo;
}

export function getOrCreateAnalyticsDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const created = generateSyncId('dev');
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSyncId('dev');
  }
}

async function readOutbox(): Promise<PlayerAnalyticsEvent[]> {
  const { values } = await kvGetAll([OUTBOX_KEY]);
  const raw = values[OUTBOX_KEY];
  return Array.isArray(raw) ? (raw as PlayerAnalyticsEvent[]) : [];
}

async function writeOutbox(items: PlayerAnalyticsEvent[]): Promise<void> {
  await kvSet(OUTBOX_KEY, items.slice(-MAX_OUTBOX));
}

async function readCachedSummary(): Promise<PlayerAnalyticsSummary | null> {
  const { values } = await kvGetAll([CACHE_KEY]);
  const raw = values[CACHE_KEY] as PlayerAnalyticsSummary | undefined;
  return raw && typeof raw.totalUniqueDevices === 'number' ? raw : null;
}

async function writeCachedSummary(summary: PlayerAnalyticsSummary): Promise<void> {
  await kvSet(CACHE_KEY, summary);
}

let flushInFlight = false;

export async function flushPlayerAnalyticsOutbox(): Promise<number> {
  if (flushInFlight || typeof navigator === 'undefined' || !navigator.onLine) {
    return 0;
  }
  flushInFlight = true;
  try {
    const outbox = await readOutbox();
    if (outbox.length === 0) return 0;

    const res = await fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events: outbox }),
    });
    if (!res.ok) return 0;

    await writeOutbox([]);
    return outbox.length;
  } catch {
    return 0;
  } finally {
    flushInFlight = false;
  }
}

export async function trackPlayerEvent(params: {
  eventType: AnalyticsEventType;
  playMode?: PlayMode;
  accountName?: string;
  accountRole?: string;
}): Promise<void> {
  try {
    const info = await detectDeviceInfo();
    const event: PlayerAnalyticsEvent = {
      eventId: generateSyncId('ev'),
      deviceId: getOrCreateAnalyticsDeviceId(),
      eventType: params.eventType,
      phoneModel: info.phoneModel,
      deviceCategory: info.deviceCategory,
      os: info.os,
      browser: info.browser,
      screenSize: info.screenSize,
      isPwa: info.isPwa,
      ...(params.playMode ? { playMode: params.playMode } : {}),
      ...(params.accountName ? { accountName: params.accountName.slice(0, 60) } : {}),
      ...(params.accountRole ? { accountRole: params.accountRole.slice(0, 40) } : {}),
      timestamp: new Date().toISOString(),
    };

    const outbox = await readOutbox();
    outbox.push(event);
    await writeOutbox(outbox);

    if (typeof navigator !== 'undefined' && navigator.onLine) {
      await flushPlayerAnalyticsOutbox();
    }
  } catch {
    // Analytics must never interrupt gameplay or account creation
  }
}

function mergeEventsIntoSummary(
  base: PlayerAnalyticsSummary | null,
  extraEvents: PlayerAnalyticsEvent[]
): PlayerAnalyticsSummary {
  const deviceMap = new Map<string, DeviceActivityRow>();
  if (base) {
    for (const d of base.devices) {
      deviceMap.set(d.deviceId, { ...d, playModes: [...d.playModes] });
    }
  }

  let totalPlaySessions = base?.totalPlaySessions ?? 0;
  let play3dSessions = base?.play3dSessions ?? 0;
  let play2dSessions = base?.play2dSessions ?? 0;
  let extraAccounts = 0;

  for (const ev of extraEvents) {
    let dev = deviceMap.get(ev.deviceId);
    if (!dev) {
      dev = {
        deviceId: ev.deviceId,
        phoneModel: ev.phoneModel,
        deviceCategory: ev.deviceCategory,
        os: ev.os,
        browser: ev.browser,
        screenSize: ev.screenSize,
        isPwa: ev.isPwa,
        createdAccount: false,
        accountsCount: 0,
        playedGame: false,
        playCount: 0,
        playModes: [],
        firstSeenAt: ev.timestamp,
        lastSeenAt: ev.timestamp,
      };
      deviceMap.set(ev.deviceId, dev);
    }
    if (ev.timestamp > dev.lastSeenAt) dev.lastSeenAt = ev.timestamp;
    if (ev.isPwa) dev.isPwa = true;
    if (ev.eventType === 'account_created') {
      dev.createdAccount = true;
      dev.accountsCount += 1;
      extraAccounts += 1;
      if (ev.accountName) dev.accountName = ev.accountName;
      if (ev.accountRole) dev.accountRole = ev.accountRole;
    }
    if (ev.eventType === 'game_played') {
      dev.playedGame = true;
      dev.playCount += 1;
      totalPlaySessions += 1;
      const mode: PlayMode = ev.playMode === '2d' ? '2d' : '3d';
      if (mode === '2d') play2dSessions += 1;
      else play3dSessions += 1;
      if (!dev.playModes.includes(mode)) dev.playModes.push(mode);
    }
  }

  const devices = Array.from(deviceMap.values()).sort((a, b) =>
    b.lastSeenAt.localeCompare(a.lastSeenAt)
  );
  const phoneAgg = new Map<
    string,
    {
      model: string;
      category: DeviceCategory;
      os: string;
      uniqueDevices: number;
      accounts: number;
      players: number;
      sessions: number;
    }
  >();
  const osAgg = new Map<string, number>();

  let totalPlayers = 0;
  let totalDevicesWithAccount = 0;
  let pwaInstalls = 0;
  let phone = 0;
  let tablet = 0;
  let desktop = 0;

  for (const d of devices) {
    if (d.playedGame) totalPlayers += 1;
    if (d.createdAccount) totalDevicesWithAccount += 1;
    if (d.isPwa) pwaInstalls += 1;
    if (d.deviceCategory === 'phone') phone += 1;
    else if (d.deviceCategory === 'tablet') tablet += 1;
    else desktop += 1;
    osAgg.set(d.os, (osAgg.get(d.os) ?? 0) + 1);
    const key = `${d.phoneModel}||${d.os}`;
    const prev = phoneAgg.get(key) ?? {
      model: d.phoneModel,
      category: d.deviceCategory,
      os: d.os,
      uniqueDevices: 0,
      accounts: 0,
      players: 0,
      sessions: 0,
    };
    prev.uniqueDevices += 1;
    if (d.createdAccount) prev.accounts += 1;
    if (d.playedGame) prev.players += 1;
    prev.sessions += d.playCount;
    phoneAgg.set(key, prev);
  }

  return {
    updatedAt: new Date().toISOString(),
    totalUniqueDevices: Math.max(base?.totalUniqueDevices ?? 0, devices.length),
    totalAccountsCreated: (base?.totalAccountsCreated ?? 0) + extraAccounts,
    totalDevicesWithAccount,
    totalPlayers,
    totalPlaySessions,
    play3dSessions,
    play2dSessions,
    pwaInstalls,
    categoryCounts: { phone, tablet, desktop },
    phoneBreakdown: Array.from(phoneAgg.values()).sort(
      (a, b) => b.uniqueDevices - a.uniqueDevices || b.sessions - a.sessions
    ),
    osBreakdown: Array.from(osAgg.entries())
      .map(([os, count]) => ({ os, count }))
      .sort((a, b) => b.count - a.count),
    devices,
    recentEvents: [
      ...extraEvents.slice().reverse().map((e) => ({
        eventId: e.eventId,
        deviceId: e.deviceId,
        eventType: e.eventType,
        phoneModel: e.phoneModel,
        deviceCategory: e.deviceCategory,
        os: e.os,
        isPwa: e.isPwa,
        playMode: e.playMode,
        accountName: e.accountName,
        accountRole: e.accountRole,
        timestamp: e.timestamp,
      })),
      ...(base?.recentEvents ?? []),
    ].slice(0, 40),
  };
}

export async function fetchPlayerAnalyticsSummary(): Promise<{
  summary: PlayerAnalyticsSummary;
  source: 'server' | 'offline_cache';
  pendingUpload: number;
}> {
  const outbox = await readOutbox();
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    if (outbox.length > 0) {
      await flushPlayerAnalyticsOutbox();
    }
    try {
      const res = await fetch('/api/analytics/summary', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as PlayerAnalyticsSummary;
        await writeCachedSummary(data);
        const remainingOutbox = await readOutbox();
        return {
          summary:
            remainingOutbox.length > 0 ? mergeEventsIntoSummary(data, remainingOutbox) : data,
          source: 'server',
          pendingUpload: remainingOutbox.length,
        };
      }
    } catch {
      // Fall back to cached snapshot below
    }
  }

  const cached = await readCachedSummary();
  const currentOutbox = await readOutbox();
  return {
    summary: mergeEventsIntoSummary(cached, currentOutbox),
    source: 'offline_cache',
    pendingUpload: currentOutbox.length,
  };
}

function csvCell(v: unknown): string {
  const str = String(v ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPlayerStatsCsv(summary: PlayerAnalyticsSummary, lang: Language): void {
  const headers =
    lang === 'fr'
      ? [
          'Appareil / Téléphone',
          'Catégorie',
          'Système',
          'Navigateur',
          'Écran',
          'PWA installé',
          'Compte créé',
          'Nom du compte',
          'Rôle',
          'A joué',
          'Nb sessions',
          'Modes',
          'Dernière activité',
        ]
      : [
          'نوع الهاتف / الجهاز',
          'الفئة',
          'نظام التشغيل',
          'المتصفح',
          'الشاشة',
          'تطبيق مثبّت (PWA)',
          'أنشأ حسابًا',
          'اسم الحساب',
          'الصفة',
          'لعب اللعبة',
          'عدد المرات',
          'الأوضاع',
          'آخر نشاط',
        ];

  const rows = summary.devices.map((d) => [
    d.phoneModel,
    d.deviceCategory,
    d.os,
    d.browser,
    d.screenSize,
    d.isPwa ? '✓' : '—',
    d.createdAccount ? '✓' : '—',
    d.accountName ?? '',
    d.accountRole ?? '',
    d.playedGame ? '✓' : '—',
    d.playCount,
    d.playModes.join(' / '),
    d.lastSeenAt,
  ]);

  const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `player-devices-stats-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
