export type AnalyticsEventType = 'visit' | 'account_created' | 'game_played';
export type DeviceCategory = 'phone' | 'tablet' | 'desktop';
export type PlayMode = '3d' | '2d';

export interface PlayerAnalyticsEvent {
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
  timestamp: string;
}

export interface PhoneBreakdownRow {
  model: string;
  category: DeviceCategory;
  os: string;
  uniqueDevices: number;
  accounts: number;
  players: number;
  sessions: number;
}

export interface DeviceActivityRow {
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
  playModes: PlayMode[];
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface PlayerAnalyticsRecentEvent {
  eventId: string;
  deviceId: string;
  eventType: AnalyticsEventType;
  phoneModel: string;
  deviceCategory: DeviceCategory;
  os: string;
  isPwa: boolean;
  playMode?: PlayMode;
  accountName?: string;
  accountRole?: string;
  timestamp: string;
}

export interface PlayerAnalyticsSummary {
  updatedAt: string;
  totalUniqueDevices: number;
  totalAccountsCreated: number;
  totalDevicesWithAccount: number;
  totalPlayers: number;
  totalPlaySessions: number;
  play3dSessions: number;
  play2dSessions: number;
  pwaInstalls: number;
  categoryCounts: {
    phone: number;
    tablet: number;
    desktop: number;
  };
  phoneBreakdown: PhoneBreakdownRow[];
  osBreakdown: Array<{ os: string; count: number }>;
  devices: DeviceActivityRow[];
  recentEvents: PlayerAnalyticsRecentEvent[];
}
