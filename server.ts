import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'player-analytics.json');
const MAX_EVENTS = 5000;

type AnalyticsEventType = 'visit' | 'account_created' | 'game_played';
type DeviceCategory = 'phone' | 'tablet' | 'desktop';
type PlayMode = '3d' | '2d';

interface StoredAnalyticsEvent {
  eventId: string;
  deviceId: string;
  eventType: AnalyticsEventType;
  phoneModel: string;
  deviceCategory: DeviceCategory;
  os: string;
  browser: string;
  screenSize: string;
  isPwa: boolean;
  playMode?: PlayMode;
  accountName?: string;
  accountRole?: string;
  clientTimestamp: string;
  serverTimestamp: string;
}

interface AnalyticsStore {
  version: 1;
  events: StoredAnalyticsEvent[];
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function loadStore(): AnalyticsStore {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return { version: 1, events: [] };
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AnalyticsStore>;
    if (parsed && Array.isArray(parsed.events)) {
      return { version: 1, events: parsed.events };
    }
  } catch (err) {
    console.warn('Could not read player analytics store:', err);
  }
  return { version: 1, events: [] };
}

function saveStore(store: AnalyticsStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.warn('Could not persist player analytics store:', err);
  }
}

function normalizeEvent(raw: unknown): StoredAnalyticsEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const eventId = cleanText(obj.eventId, 120);
  const deviceId = cleanText(obj.deviceId, 120);
  const eventType = obj.eventType;
  if (
    !eventId ||
    !deviceId ||
    (eventType !== 'visit' && eventType !== 'account_created' && eventType !== 'game_played')
  ) {
    return null;
  }

  const rawCategory = obj.deviceCategory;
  const deviceCategory: DeviceCategory =
    rawCategory === 'phone' || rawCategory === 'tablet' || rawCategory === 'desktop'
      ? rawCategory
      : 'desktop';

  const rawMode = obj.playMode;
  const playMode: PlayMode | undefined =
    rawMode === '3d' || rawMode === '2d' ? rawMode : undefined;

  const clientTsRaw = cleanText(obj.timestamp, 40);
  const parsedClientMs = clientTsRaw ? Date.parse(clientTsRaw) : NaN;
  const clientTimestamp = Number.isFinite(parsedClientMs)
    ? new Date(parsedClientMs).toISOString()
    : new Date().toISOString();

  const phoneModel = cleanText(obj.phoneModel, 80) || 'غير معروف';
  const os = cleanText(obj.os, 40) || 'Unknown';
  const browser = cleanText(obj.browser, 40) || 'Browser';
  const screenSize = cleanText(obj.screenSize, 24) || '';
  const accountName = cleanText(obj.accountName, 60) || undefined;
  const accountRole = cleanText(obj.accountRole, 40) || undefined;

  return {
    eventId,
    deviceId,
    eventType,
    phoneModel,
    deviceCategory,
    os,
    browser,
    screenSize,
    isPwa: Boolean(obj.isPwa),
    ...(playMode ? { playMode } : {}),
    ...(accountName ? { accountName } : {}),
    ...(accountRole ? { accountRole } : {}),
    clientTimestamp,
    serverTimestamp: new Date().toISOString(),
  };
}

function buildSummary(store: AnalyticsStore) {
  const deviceMap = new Map<
    string,
    {
      deviceId: string;
      phoneModel: string;
      deviceCategory: DeviceCategory;
      os: string;
      browser: string;
      screenSize: string;
      isPwa: boolean;
      createdAccount: boolean;
      accountsCount: number;
      accountName?: string;
      accountRole?: string;
      playedGame: boolean;
      playCount: number;
      playModes: Set<PlayMode>;
      firstSeenAt: string;
      lastSeenAt: string;
    }
  >();

  let totalPlaySessions = 0;
  let play3dSessions = 0;
  let play2dSessions = 0;
  const uniqueAccounts = new Set<string>();

  for (const ev of store.events) {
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
        playModes: new Set<PlayMode>(),
        firstSeenAt: ev.clientTimestamp,
        lastSeenAt: ev.clientTimestamp,
      };
      deviceMap.set(ev.deviceId, dev);
    }

    if (ev.phoneModel && ev.phoneModel !== 'غير معروف') {
      dev.phoneModel = ev.phoneModel;
    }
    if (ev.deviceCategory) dev.deviceCategory = ev.deviceCategory;
    if (ev.os) dev.os = ev.os;
    if (ev.browser) dev.browser = ev.browser;
    if (ev.screenSize) dev.screenSize = ev.screenSize;
    if (ev.isPwa) dev.isPwa = true;
    if (ev.clientTimestamp < dev.firstSeenAt) dev.firstSeenAt = ev.clientTimestamp;
    if (ev.clientTimestamp > dev.lastSeenAt) dev.lastSeenAt = ev.clientTimestamp;

    if (ev.eventType === 'account_created') {
      dev.createdAccount = true;
      dev.accountsCount += 1;
      if (ev.accountName) dev.accountName = ev.accountName;
      if (ev.accountRole) dev.accountRole = ev.accountRole;
      const acctKey = ev.accountName
        ? `${ev.deviceId}::${ev.accountName.toLowerCase()}`
        : `${ev.deviceId}::${ev.eventId}`;
      uniqueAccounts.add(acctKey);
    }

    if (ev.eventType === 'game_played') {
      dev.playedGame = true;
      dev.playCount += 1;
      totalPlaySessions += 1;
      if (ev.playMode === '2d') {
        play2dSessions += 1;
        dev.playModes.add('2d');
      } else {
        play3dSessions += 1;
        dev.playModes.add('3d');
      }
    }
  }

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
  let phoneCount = 0;
  let tabletCount = 0;
  let desktopCount = 0;

  const devicesList = Array.from(deviceMap.values())
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .map((d) => {
      if (d.playedGame) totalPlayers += 1;
      if (d.createdAccount) totalDevicesWithAccount += 1;
      if (d.isPwa) pwaInstalls += 1;
      if (d.deviceCategory === 'phone') phoneCount += 1;
      else if (d.deviceCategory === 'tablet') tabletCount += 1;
      else desktopCount += 1;

      osAgg.set(d.os, (osAgg.get(d.os) ?? 0) + 1);

      const pKey = `${d.phoneModel}||${d.os}`;
      const existingPhone = phoneAgg.get(pKey) ?? {
        model: d.phoneModel,
        category: d.deviceCategory,
        os: d.os,
        uniqueDevices: 0,
        accounts: 0,
        players: 0,
        sessions: 0,
      };
      existingPhone.uniqueDevices += 1;
      if (d.createdAccount) existingPhone.accounts += 1;
      if (d.playedGame) existingPhone.players += 1;
      existingPhone.sessions += d.playCount;
      phoneAgg.set(pKey, existingPhone);

      return {
        deviceId: d.deviceId,
        phoneModel: d.phoneModel,
        deviceCategory: d.deviceCategory,
        os: d.os,
        browser: d.browser,
        screenSize: d.screenSize,
        isPwa: d.isPwa,
        createdAccount: d.createdAccount,
        accountsCount: d.accountsCount,
        accountName: d.accountName,
        accountRole: d.accountRole,
        playedGame: d.playedGame,
        playCount: d.playCount,
        playModes: Array.from(d.playModes),
        firstSeenAt: d.firstSeenAt,
        lastSeenAt: d.lastSeenAt,
      };
    });

  const phoneBreakdown = Array.from(phoneAgg.values()).sort(
    (a, b) => b.uniqueDevices - a.uniqueDevices || b.sessions - a.sessions
  );

  const osBreakdown = Array.from(osAgg.entries())
    .map(([os, count]) => ({ os, count }))
    .sort((a, b) => b.count - a.count);

  const recentEvents = store.events
    .slice(-40)
    .reverse()
    .map((e) => ({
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
      timestamp: e.clientTimestamp,
    }));

  return {
    updatedAt: new Date().toISOString(),
    totalUniqueDevices: deviceMap.size,
    totalAccountsCreated: uniqueAccounts.size,
    totalDevicesWithAccount,
    totalPlayers,
    totalPlaySessions,
    play3dSessions,
    play2dSessions,
    pwaInstalls,
    categoryCounts: {
      phone: phoneCount,
      tablet: tabletCount,
      desktop: desktopCount,
    },
    phoneBreakdown,
    osBreakdown,
    devices: devicesList.slice(0, 120),
    recentEvents,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  const store = loadStore();
  const seenIds = new Set<string>(store.events.map((e) => e.eventId));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analytics/event', (req, res) => {
    const incoming: unknown[] = Array.isArray(req.body?.events)
      ? req.body.events
      : [req.body];

    let accepted = 0;
    for (const rawItem of incoming.slice(0, 50)) {
      const normalized = normalizeEvent(rawItem);
      if (!normalized || seenIds.has(normalized.eventId)) continue;
      seenIds.add(normalized.eventId);
      store.events.push(normalized);
      accepted += 1;
    }

    if (accepted > 0) {
      if (store.events.length > MAX_EVENTS) {
        const overflow = store.events.length - MAX_EVENTS;
        const dropped = store.events.splice(0, overflow);
        for (const d of dropped) seenIds.delete(d.eventId);
      }
      saveStore(store);
    }

    res.json({ ok: true, accepted });
  });

  app.get('/api/analytics/summary', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildSummary(store));
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
