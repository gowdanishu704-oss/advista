import fs from "fs";
import path from "path";

export interface NotificationPreferences {
  userId: string;
  campaignSubmitted: boolean;
  campaignStatusChanges: boolean;
  campaignDeliveryIssues: boolean;
  newLeads: boolean;
  lowWalletBalance: boolean;
  accountConnectionIssues: boolean;
  lowBalanceThreshold: number;
  inAppEnabled: boolean;
  updatedAt?: string;
}

export type NotificationType = "campaign" | "lead" | "wallet" | "connection" | "ai";

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  targetUrl: string;
  isRead: boolean;
  createdAt: string;
  dedupeKey?: string;
}

interface PersistedNotificationsState {
  preferences: Record<string, NotificationPreferences>;
  notifications: Record<string, NotificationItem[]>;
}

const DEFAULT_PREFERENCES: Omit<NotificationPreferences, "userId"> = {
  campaignSubmitted: true,
  campaignStatusChanges: true,
  campaignDeliveryIssues: true,
  newLeads: true,
  lowWalletBalance: true,
  accountConnectionIssues: true,
  lowBalanceThreshold: 5000,
  inAppEnabled: true,
};

const INITIAL_PREFERENCES: Record<string, NotificationPreferences> = {
  usr_alex_101: {
    userId: "usr_alex_101",
    ...DEFAULT_PREFERENCES,
    updatedAt: "2026-11-20T10:00:00Z",
  },
  usr_demo_102: {
    userId: "usr_demo_102",
    ...DEFAULT_PREFERENCES,
    lowBalanceThreshold: 3000,
    updatedAt: "2026-11-22T10:00:00Z",
  },
  usr_demo_client_dev: {
    userId: "usr_demo_client_dev",
    ...DEFAULT_PREFERENCES,
    lowBalanceThreshold: 5000,
    updatedAt: "2026-11-30T10:00:00Z",
  },
};

const INITIAL_NOTIFICATIONS: Record<string, NotificationItem[]> = {
  usr_demo_client_dev: [
    {
      id: "notif_demo_1",
      userId: "usr_demo_client_dev",
      title: "[DEMO] Welcome to ADVISTA Demo Workspace",
      message: "All campaigns, wallet top-ups, and Meta channel links run safely in isolated Demo Mode.",
      type: "campaign",
      targetUrl: "/home",
      isRead: false,
      createdAt: "2026-11-30T10:00:00Z",
    },
    {
      id: "notif_demo_2",
      userId: "usr_demo_client_dev",
      title: "[DEMO] Test Lead Captured",
      message: "Simulated test lead received for ADVISTA Demo Business.",
      type: "lead",
      targetUrl: "/leads",
      isRead: false,
      createdAt: "2026-11-30T09:30:00Z",
    },
  ],
  usr_alex_101: [
    {
      id: "notif_1",
      userId: "usr_alex_101",
      title: "Campaign Review Approved",
      message: "Your 'Summer Sale Ads' campaign has been approved by Meta.",
      type: "campaign",
      targetUrl: "/campaigns",
      isRead: false,
      createdAt: "2026-11-30T09:15:00Z",
    },
    {
      id: "notif_2",
      userId: "usr_alex_101",
      title: "New Leads Received",
      message: "4 new leads received from Bengaluru for 'Summer Sale Ads'.",
      type: "lead",
      targetUrl: "/leads",
      isRead: false,
      createdAt: "2026-11-30T08:45:00Z",
    },
    {
      id: "notif_3",
      userId: "usr_alex_101",
      title: "Wallet Balance Alert",
      message: "Available balance is ₹15,000. Recharging ensures unpaused delivery.",
      type: "wallet",
      targetUrl: "/wallet",
      isRead: true,
      createdAt: "2026-11-29T14:30:00Z",
    },
  ],
};

function resolveNotificationsStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-notifications.json")
    : path.join(cwd, "frontend", ".advista-notifications.json");
}

function loadNotificationsState(): PersistedNotificationsState {
  const storePath = resolveNotificationsStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as PersistedNotificationsState;
      if (parsed && parsed.preferences && parsed.notifications) {
        return parsed;
      }
    }
  } catch {
    // Fall back to initial state
  }
  const initial: PersistedNotificationsState = {
    preferences: JSON.parse(JSON.stringify(INITIAL_PREFERENCES)),
    notifications: JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS)),
  };
  saveNotificationsState(initial);
  return initial;
}

function saveNotificationsState(state: PersistedNotificationsState): void {
  try {
    fs.writeFileSync(resolveNotificationsStorePath(), JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Ignore read-only fs
  }
}

export function getNotificationPreferences(userId: string): NotificationPreferences {
  const state = loadNotificationsState();
  let prefs = state.preferences[userId];
  if (!prefs) {
    prefs = {
      userId,
      ...DEFAULT_PREFERENCES,
      updatedAt: new Date().toISOString(),
    };
    state.preferences[userId] = prefs;
    saveNotificationsState(state);
  }
  return prefs;
}

export function updateNotificationPreferences(
  userId: string,
  updates: Partial<Omit<NotificationPreferences, "userId">>
): NotificationPreferences {
  const state = loadNotificationsState();
  const current = state.preferences[userId] || {
    userId,
    ...DEFAULT_PREFERENCES,
  };
  const updated: NotificationPreferences = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  state.preferences[userId] = updated;
  saveNotificationsState(state);
  return updated;
}

export function getInAppNotifications(userId: string): NotificationItem[] {
  const state = loadNotificationsState();
  if (!Array.isArray(state.notifications[userId])) {
    state.notifications[userId] = INITIAL_NOTIFICATIONS[userId]
      ? JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS[userId]))
      : [];
    saveNotificationsState(state);
  }
  return [...state.notifications[userId]].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function createNotification(
  userId: string,
  input: {
    title: string;
    message: string;
    type: NotificationType;
    targetUrl: string;
    preferenceKey?: keyof Omit<NotificationPreferences, "userId" | "lowBalanceThreshold" | "updatedAt">;
    dedupeKey?: string;
  }
): NotificationItem | null {
  const state = loadNotificationsState();
  const prefs = state.preferences[userId] || {
    userId,
    ...DEFAULT_PREFERENCES,
  };

  if (!prefs.inAppEnabled) return null;
  if (input.preferenceKey && prefs[input.preferenceKey] === false) {
    return null;
  }

  const existing = Array.isArray(state.notifications[userId]) ? state.notifications[userId] : [];
  if (input.dedupeKey) {
    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    const duplicate = existing.find(
      (n) => n.dedupeKey === input.dedupeKey && new Date(n.createdAt).getTime() >= fiveMinAgo
    );
    if (duplicate) return duplicate;
  }

  const item: NotificationItem = {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId,
    title: input.title,
    message: input.message,
    type: input.type,
    targetUrl: input.targetUrl,
    isRead: false,
    createdAt: new Date().toISOString(),
    dedupeKey: input.dedupeKey,
  };

  state.notifications[userId] = [item, ...existing].slice(0, 60);
  saveNotificationsState(state);
  return item;
}

export function markNotificationAsRead(userId: string, id: string): boolean {
  const state = loadNotificationsState();
  const items = Array.isArray(state.notifications[userId]) ? [...state.notifications[userId]] : [];
  const item = items.find((n) => n.id === id);
  if (item) {
    item.isRead = true;
    state.notifications[userId] = items;
    saveNotificationsState(state);
    return true;
  }
  return false;
}

export function markAllNotificationsAsRead(userId: string): boolean {
  const state = loadNotificationsState();
  const items = Array.isArray(state.notifications[userId]) ? [...state.notifications[userId]] : [];
  for (const item of items) {
    item.isRead = true;
  }
  state.notifications[userId] = items;
  saveNotificationsState(state);
  return true;
}

export function resetNotificationsForUser(userId: string): void {
  const state = loadNotificationsState();
  state.notifications[userId] = INITIAL_NOTIFICATIONS[userId]
    ? JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS[userId]))
    : [];
  saveNotificationsState(state);
}
