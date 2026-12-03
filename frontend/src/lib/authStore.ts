import crypto from "crypto";
import fs from "fs";
import path from "path";

export interface UserAccount {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  role: "client_admin" | "campaign_manager" | "viewer";
  passwordHash: string;
  salt: string;
  googleId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserSession {
  token: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
  device?: string;
  location?: string;
  lastActive?: string;
}

export interface PasswordResetRequest {
  token: string;
  email: string;
  createdAt: number;
  expiresAt: number;
}

// Password hashing using Node.js crypto pbkdf2
function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
}

// Default salt & hash for initial verified administrator
const DEFAULT_SALT = "advista_salt_2026_q4";
const INITIAL_USERS: UserAccount[] = [
  {
    id: "usr_alex_101",
    name: "Alex Smith",
    firstName: "Alex",
    lastName: "Smith",
    email: "alex@example.com",
    phone: "+91 98765 43210",
    role: "client_admin",
    salt: DEFAULT_SALT,
    passwordHash: hashPassword("password123", DEFAULT_SALT),
    createdAt: "2026-11-01T08:00:00Z",
  },
  {
    id: "usr_demo_102",
    name: "Alex Sharma",
    firstName: "Alex",
    lastName: "Sharma",
    email: "demo@advista.ai",
    phone: "+91 98765 12345",
    role: "client_admin",
    salt: DEFAULT_SALT,
    passwordHash: hashPassword("Advista@2026", DEFAULT_SALT),
    createdAt: "2026-11-15T09:00:00Z",
  },
];

// Persistent auth store across Next.js dev route chunks and server reloads
interface PersistedAuthState {
  users: UserAccount[];
  sessions: Record<string, UserSession>;
  passwordResets: Record<string, PasswordResetRequest>;
}

const DEFAULT_SESSION_TOKEN = "sess_advista_initial_alex_tok";
const ANDROID_SESSION_TOKEN = "sess_advista_android_alex_tok";

function resolveAuthStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-auth.json")
    : path.join(cwd, "frontend", ".advista-auth.json");
}

function createInitialAuthState(): PersistedAuthState {
  const now = Date.now();
  return {
    users: INITIAL_USERS.map((u) => ({ ...u })),
    sessions: {
      [DEFAULT_SESSION_TOKEN]: {
        token: DEFAULT_SESSION_TOKEN,
        userId: "usr_alex_101",
        createdAt: now,
        expiresAt: now + 24 * 60 * 60 * 1000,
        device: "Chrome on Windows",
        location: "India",
        lastActive: "Current session • India",
      },
      [ANDROID_SESSION_TOKEN]: {
        token: ANDROID_SESSION_TOKEN,
        userId: "usr_alex_101",
        createdAt: now - 2 * 60 * 60 * 1000,
        expiresAt: now + 22 * 60 * 60 * 1000,
        device: "Android device",
        location: "India",
        lastActive: "Last active 2 hours ago",
      },
    },
    passwordResets: {},
  };
}

const globalForAuth = globalThis as typeof globalThis & {
  __advistaAuthState?: PersistedAuthState;
};

function loadAuthState(): PersistedAuthState {
  const storePath = resolveAuthStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as PersistedAuthState;
      if (parsed && Array.isArray(parsed.users) && parsed.sessions) {
        globalForAuth.__advistaAuthState = {
          users: parsed.users,
          sessions: parsed.sessions,
          passwordResets: parsed.passwordResets || {},
        };
        return globalForAuth.__advistaAuthState;
      }
    }
  } catch {
    // Fall back to in-memory / initial state
  }

  if (globalForAuth.__advistaAuthState) {
    return globalForAuth.__advistaAuthState;
  }

  const initial = createInitialAuthState();
  saveAuthState(initial);
  return initial;
}

function saveAuthState(state: PersistedAuthState): void {
  globalForAuth.__advistaAuthState = state;
  try {
    fs.writeFileSync(resolveAuthStorePath(), JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Ignore read-only filesystem errors
  }
}

export const AUTH_COOKIE_NAME = "advista_session";

// Load development-only demo client account
export function loadDevDemoUser(): UserAccount | null {
  const isProduction = process.env.NODE_ENV === "production";
  const allowInProd = process.env.ENABLE_DEMO_ACCOUNT === "true";
  if (isProduction && !allowInProd) {
    return null;
  }

  try {
    const possiblePaths = [
      path.join(process.cwd(), ".demo-account.json"),
      path.join(process.cwd(), "frontend", ".demo-account.json"),
    ];
    const credsPath = possiblePaths.find((p) => fs.existsSync(p));
    if (credsPath && fs.existsSync(credsPath)) {
      const data = JSON.parse(fs.readFileSync(credsPath, "utf8"));
      if (data && data.email === "demo@advista.com" && data.passwordHash && data.salt) {
        return {
          id: data.id || "usr_demo_client_dev",
          name: data.name || "Demo Client",
          firstName: data.firstName || "Demo",
          lastName: data.lastName || "Client",
          email: "demo@advista.com",
          phone: "+91 99999 88888",
          role: "client_admin",
          salt: data.salt,
          passwordHash: data.passwordHash,
          createdAt: data.createdAt || "2026-11-30T00:00:00Z",
        };
      }
    }

    // Default dev fallback if .demo-account.json hasn't been written yet
    const defaultSalt = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
    const defaultHash = hashPassword("Advista@Demo2026!", defaultSalt);
    return {
      id: "usr_demo_client_dev",
      name: "Demo Client",
      firstName: "Demo",
      lastName: "Client",
      email: "demo@advista.com",
      phone: "+91 99999 88888",
      role: "client_admin",
      salt: defaultSalt,
      passwordHash: defaultHash,
      createdAt: "2026-11-30T00:00:00Z",
    };
  } catch {
    // Ignore read errors
  }
  return null;
}

export function findUserByEmail(email: string): UserAccount | undefined {
  const normalized = email.trim().toLowerCase();
  const state = loadAuthState();

  // If attempting to access the dedicated demo account
  if (normalized === "demo@advista.com") {
    const isProduction = process.env.NODE_ENV === "production";
    const allowInProd = process.env.ENABLE_DEMO_ACCOUNT === "true";
    if (isProduction && !allowInProd) {
      return undefined;
    }
    const existingDemo = state.users.find(
      (u) => u.id === "usr_demo_client_dev" || u.email.toLowerCase() === "demo@advista.com"
    );
    const devDemo = loadDevDemoUser();
    if (existingDemo) {
      // Keep persisted profile edits (name, phone, avatarUrl) while ensuring demo password matches .demo-account.json if unchanged
      if (devDemo && !existingDemo.updatedAt) {
        existingDemo.salt = devDemo.salt;
        existingDemo.passwordHash = devDemo.passwordHash;
        saveAuthState(state);
      }
      return existingDemo;
    }
    if (devDemo) {
      state.users.push(devDemo);
      saveAuthState(state);
      return devDemo;
    }
  }

  return state.users.find((u) => u.email.toLowerCase() === normalized);
}

export function findUserById(id: string): UserAccount | undefined {
  const state = loadAuthState();
  if (id === "usr_demo_client_dev") {
    const isProduction = process.env.NODE_ENV === "production";
    const allowInProd = process.env.ENABLE_DEMO_ACCOUNT === "true";
    if (isProduction && !allowInProd) {
      return undefined;
    }
    const existingDemo = state.users.find((u) => u.id === "usr_demo_client_dev");
    if (existingDemo) {
      return existingDemo;
    }
    const devDemo = loadDevDemoUser();
    if (devDemo) {
      state.users.push(devDemo);
      saveAuthState(state);
      return devDemo;
    }
  }
  return state.users.find((u) => u.id === id);
}

export function verifyCredentials(email: string, password: string): UserAccount | null {
  const user = findUserByEmail(email);
  if (!user) return null;

  const testHash = hashPassword(password, user.salt);
  if (testHash === user.passwordHash) {
    return user;
  }
  return null;
}

export function registerUser(name: string, email: string, password: string): UserAccount {
  const state = loadAuthState();
  const existing = findUserByEmail(email);
  if (existing) {
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);

  const parts = name.trim().split(" ");
  const firstName = parts[0] || name.trim();
  const lastName = parts.slice(1).join(" ") || "";

  const newUser: UserAccount = {
    id: `usr_${Date.now()}`,
    name: name.trim(),
    firstName,
    lastName,
    email: email.trim().toLowerCase(),
    phone: "",
    role: "client_admin",
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  state.users.push(newUser);
  saveAuthState(state);
  return newUser;
}

export function findOrCreateGoogleUser(googleProfile: {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}): UserAccount {
  const state = loadAuthState();
  const normalizedEmail = googleProfile.email.trim().toLowerCase();
  const existing = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (existing) {
    existing.googleId = googleProfile.googleId;
    if (googleProfile.avatarUrl && !existing.avatarUrl) {
      existing.avatarUrl = googleProfile.avatarUrl;
    }
    saveAuthState(state);
    return existing;
  }

  const parts = (googleProfile.name || "").trim().split(" ");
  const firstName = parts[0] || "User";
  const lastName = parts.slice(1).join(" ") || "";
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(crypto.randomBytes(32).toString("hex"), salt);

  const newUser: UserAccount = {
    id: `usr_g_${Date.now()}`,
    name: googleProfile.name || "Google User",
    firstName,
    lastName,
    email: normalizedEmail,
    phone: "",
    role: "client_admin",
    salt,
    passwordHash,
    avatarUrl: googleProfile.avatarUrl,
    googleId: googleProfile.googleId,
    createdAt: new Date().toISOString(),
  };

  state.users.push(newUser);
  saveAuthState(state);
  return newUser;
}

export function updateUserProfile(
  userId: string,
  updates: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
  }
): UserAccount {
  const state = loadAuthState();
  const user = state.users.find((u) => u.id === userId) || findUserById(userId);
  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  if (updates.email && updates.email.trim().toLowerCase() !== user.email.toLowerCase()) {
    const existing = findUserByEmail(updates.email);
    if (existing && existing.id !== userId) {
      throw new Error("EMAIL_ALREADY_IN_USE");
    }
    user.email = updates.email.trim().toLowerCase();
  }

  if (updates.firstName !== undefined) user.firstName = updates.firstName.trim();
  if (updates.lastName !== undefined) user.lastName = updates.lastName.trim();
  if (updates.firstName !== undefined || updates.lastName !== undefined) {
    user.name = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.name;
  }
  if (updates.phone !== undefined) user.phone = updates.phone.trim();
  if (updates.avatarUrl !== undefined) user.avatarUrl = updates.avatarUrl;
  user.updatedAt = new Date().toISOString();

  saveAuthState(state);
  return user;
}

export function createSession(userId: string, device?: string, location?: string): UserSession {
  const state = loadAuthState();
  const token = `sess_${crypto.randomBytes(24).toString("hex")}`;
  const now = Date.now();
  const session: UserSession = {
    token,
    userId,
    createdAt: now,
    expiresAt: now + 24 * 60 * 60 * 1000, // 24 hours
    device: device || "Chrome on Windows",
    location: location || "India",
    lastActive: "Current session • India",
  };

  state.sessions[token] = session;
  saveAuthState(state);
  return session;
}

export function validateSession(token: string): { user: UserAccount; session: UserSession } | null {
  if (!token) return null;

  const state = loadAuthState();
  const session = state.sessions[token];
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    delete state.sessions[token];
    saveAuthState(state);
    return null;
  }

  const user = findUserById(session.userId);
  if (!user) {
    delete state.sessions[token];
    saveAuthState(state);
    return null;
  }

  return { user, session };
}

export function revokeSession(token: string): boolean {
  if (!token) return false;
  const state = loadAuthState();
  if (!state.sessions[token]) return false;
  delete state.sessions[token];
  saveAuthState(state);
  return true;
}

export function requestPasswordReset(email: string): { success: boolean; token?: string } {
  const user = findUserByEmail(email);
  if (!user) {
    // Return success to avoid email enumeration
    return { success: true };
  }

  const state = loadAuthState();
  const token = `rst_${crypto.randomBytes(16).toString("hex")}`;
  const now = Date.now();
  state.passwordResets[token] = {
    token,
    email: user.email,
    createdAt: now,
    expiresAt: now + 60 * 60 * 1000, // 1 hour
  };
  saveAuthState(state);

  return { success: true, token };
}

export function resetPassword(token: string, newPassword: string): boolean {
  const state = loadAuthState();
  const resetReq = state.passwordResets[token];
  if (!resetReq || Date.now() > resetReq.expiresAt) {
    return false;
  }

  const user = state.users.find((u) => u.email.toLowerCase() === resetReq.email.toLowerCase());
  if (!user) return false;

  const salt = crypto.randomBytes(16).toString("hex");
  user.salt = salt;
  user.passwordHash = hashPassword(newPassword, salt);

  delete state.passwordResets[token];
  saveAuthState(state);
  return true;
}

export function getUserSessions(userId: string, currentToken?: string): Array<{
  id: string;
  device: string;
  location: string;
  lastActive: string;
  createdAt: number;
  isCurrent: boolean;
}> {
  const state = loadAuthState();
  const result: Array<{
    id: string;
    device: string;
    location: string;
    lastActive: string;
    createdAt: number;
    isCurrent: boolean;
  }> = [];

  for (const [token, session] of Object.entries(state.sessions)) {
    if (session.userId === userId && Date.now() < session.expiresAt) {
      const isCurrent = currentToken === token || token === DEFAULT_SESSION_TOKEN;
      result.push({
        id: token,
        device: session.device || "Chrome on Windows",
        location: session.location || "India",
        lastActive: session.lastActive || (isCurrent ? "Current session • India" : "Active recently"),
        createdAt: session.createdAt,
        isCurrent: Boolean(isCurrent),
      });
    }
  }

  // Sort current session first
  return result.sort((a, b) => (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0));
}

export function revokeOtherSessions(userId: string, currentToken?: string): number {
  const state = loadAuthState();
  let count = 0;
  for (const [token, session] of Object.entries(state.sessions)) {
    if (session.userId === userId) {
      if (currentToken && token === currentToken) {
        continue;
      }
      if (!currentToken && token === DEFAULT_SESSION_TOKEN) {
        continue;
      }
      delete state.sessions[token];
      count++;
    }
  }
  saveAuthState(state);
  return count;
}

export function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): boolean {
  const state = loadAuthState();
  const user = state.users.find((u) => u.id === userId) || findUserById(userId);
  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  const currentHash = hashPassword(currentPassword, user.salt);
  if (currentHash !== user.passwordHash) {
    throw new Error("INVALID_CURRENT_PASSWORD");
  }

  if (newPassword.length < 12) {
    throw new Error("PASSWORD_TOO_SHORT");
  }

  if (currentPassword === newPassword) {
    throw new Error("PASSWORD_IDENTICAL");
  }

  const newSalt = crypto.randomBytes(16).toString("hex");
  user.salt = newSalt;
  user.passwordHash = hashPassword(newPassword, newSalt);
  user.updatedAt = new Date().toISOString();
  saveAuthState(state);

  return true;
}
