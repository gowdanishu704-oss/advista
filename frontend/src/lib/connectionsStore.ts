import fs from "fs";
import path from "path";

export type ChannelType = "facebook" | "instagram" | "whatsapp";

export type ConnectionStatus =
  | "not_connected"
  | "connecting"
  | "connected"
  | "action_required"
  | "expired"
  | "failed";

export interface ConnectedAccount {
  id: string;
  userId: string;
  channel: ChannelType;
  channelTitle: string;
  accountName: string;
  accountId: string;
  status: ConnectionStatus;
  connectedAt: string;
  lastSyncedAt: string;
  permissions: string[];
  isSimulatedDemoConnection?: boolean;
}

const INITIAL_CONNECTIONS: Record<string, ConnectedAccount[]> = {
  usr_alex_101: [],
  usr_demo_102: [
    {
      id: "conn_fb_demo",
      userId: "usr_demo_102",
      channel: "facebook",
      channelTitle: "Facebook Page",
      accountName: "Advista Media Official",
      accountId: "page_109283746",
      status: "connected",
      connectedAt: "2026-11-20T08:30:00Z",
      lastSyncedAt: "2026-11-30T10:00:00Z",
      permissions: ["pages_manage_ads", "pages_read_engagement", "leads_retrieval"],
      isSimulatedDemoConnection: true,
    },
  ],
  usr_demo_client_dev: [
    {
      id: "conn_fb_demo_dev",
      userId: "usr_demo_client_dev",
      channel: "facebook",
      channelTitle: "Facebook Page",
      accountName: "[DEMO] ADVISTA Demo Brand Page",
      accountId: "page_demo_sample_101",
      status: "connected",
      connectedAt: "2026-11-30T00:00:00Z",
      lastSyncedAt: "2026-11-30T10:00:00Z",
      permissions: ["pages_manage_ads", "pages_read_engagement", "leads_retrieval"],
      isSimulatedDemoConnection: true,
    },
    {
      id: "conn_ig_demo_dev",
      userId: "usr_demo_client_dev",
      channel: "instagram",
      channelTitle: "Instagram",
      accountName: "@[DEMO]advistademo",
      accountId: "ig_demo_sample_102",
      status: "connected",
      connectedAt: "2026-11-30T00:00:00Z",
      lastSyncedAt: "2026-11-30T10:00:00Z",
      permissions: ["instagram_basic", "instagram_manage_insights", "ads_management"],
      isSimulatedDemoConnection: true,
    },
  ],
};

function resolveConnectionsStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-connections.json")
    : path.join(cwd, "frontend", ".advista-connections.json");
}

function loadConnectionsStore(): Record<string, ConnectedAccount[]> {
  const storePath = resolveConnectionsStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Record<string, ConnectedAccount[]>;
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch {
    // Fall back to initial defaults
  }
  const seeded: Record<string, ConnectedAccount[]> = JSON.parse(JSON.stringify(INITIAL_CONNECTIONS));
  saveConnectionsStore(seeded);
  return seeded;
}

function saveConnectionsStore(data: Record<string, ConnectedAccount[]>): void {
  try {
    fs.writeFileSync(resolveConnectionsStorePath(), JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Ignore read-only fs
  }
}

export function getConnectedAccounts(userId: string): ConnectedAccount[] {
  const store = loadConnectionsStore();
  if (!Array.isArray(store[userId])) {
    store[userId] = INITIAL_CONNECTIONS[userId]
      ? JSON.parse(JSON.stringify(INITIAL_CONNECTIONS[userId]))
      : [];
    saveConnectionsStore(store);
  }
  return store[userId];
}

export function saveConnectedAccount(
  userId: string,
  data: {
    channel: ChannelType;
    channelTitle: string;
    accountName: string;
    accountId: string;
    permissions?: string[];
    isSimulatedDemoConnection?: boolean;
  }
): ConnectedAccount {
  const store = loadConnectionsStore();
  const current: ConnectedAccount[] = Array.isArray(store[userId])
    ? [...store[userId]]
    : INITIAL_CONNECTIONS[userId]
    ? JSON.parse(JSON.stringify(INITIAL_CONNECTIONS[userId]))
    : [];

  const existingIndex = current.findIndex((c) => c.channel === data.channel);
  const now = new Date().toISOString();

  const newConn: ConnectedAccount = {
    id: existingIndex >= 0 ? current[existingIndex].id : `conn_${data.channel}_${Date.now()}`,
    userId,
    channel: data.channel,
    channelTitle: data.channelTitle,
    accountName: data.accountName,
    accountId: data.accountId,
    status: "connected",
    connectedAt: existingIndex >= 0 ? current[existingIndex].connectedAt : now,
    lastSyncedAt: now,
    permissions: data.permissions || ["ads_management", "read_insights"],
    isSimulatedDemoConnection: data.isSimulatedDemoConnection ?? false,
  };

  if (existingIndex >= 0) {
    current[existingIndex] = newConn;
  } else {
    current.push(newConn);
  }

  store[userId] = current;
  saveConnectionsStore(store);
  return newConn;
}

export function disconnectAccount(userId: string, accountId: string): boolean {
  const store = loadConnectionsStore();
  const current = Array.isArray(store[userId]) ? store[userId] : [];
  const filtered = current.filter((c) => c.id !== accountId && c.accountId !== accountId);
  if (filtered.length === current.length) return false;
  store[userId] = filtered;
  saveConnectionsStore(store);
  return true;
}

export function reconnectAccount(userId: string, accountId: string): ConnectedAccount | null {
  const store = loadConnectionsStore();
  const current = Array.isArray(store[userId]) ? [...store[userId]] : [];
  const target = current.find((c) => c.id === accountId || c.accountId === accountId);
  if (!target) return null;

  target.status = "connected";
  target.lastSyncedAt = new Date().toISOString();
  store[userId] = current;
  saveConnectionsStore(store);
  return target;
}

export function resetConnectionsForUser(userId: string): ConnectedAccount[] {
  const store = loadConnectionsStore();
  store[userId] = INITIAL_CONNECTIONS[userId]
    ? JSON.parse(JSON.stringify(INITIAL_CONNECTIONS[userId]))
    : [];
  saveConnectionsStore(store);
  return store[userId];
}
