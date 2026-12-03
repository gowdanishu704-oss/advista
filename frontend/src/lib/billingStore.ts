import fs from "fs";
import path from "path";
import { computeWalletSummaryForUser } from "@/lib/walletStore";

export interface BillingProfile {
  id: string;
  userId: string;
  billingName: string;
  billingEmail: string;
  gstin: string;
  country: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  updatedAt?: string;
}

export interface WalletSummary {
  availableBalance: number;
  reservedBalance: number;
  totalBalance: number;
  currency: string;
}

const INITIAL_BILLING_PROFILES: Record<string, BillingProfile> = {
  usr_alex_101: {
    id: "bill_alex_101",
    userId: "usr_alex_101",
    billingName: "Alex Marketing Studio",
    billingEmail: "billing@alexmarketing.in",
    gstin: "29ABCDE1234F1Z5",
    country: "India",
    addressLine1: "24 Park Street",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560001",
    updatedAt: "2026-11-20T10:00:00Z",
  },
  usr_demo_102: {
    id: "bill_demo_102",
    userId: "usr_demo_102",
    billingName: "Advista Media Labs",
    billingEmail: "billing@advista.ai",
    gstin: "29AAACA1234A1Z1",
    country: "India",
    addressLine1: "100 Outer Ring Road",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560103",
    updatedAt: "2026-11-25T11:00:00Z",
  },
  usr_demo_client_dev: {
    id: "bill_demo_client_dev",
    userId: "usr_demo_client_dev",
    billingName: "ADVISTA Demo Business",
    billingEmail: "demo@advista.com",
    gstin: "29DEMOB1234F1Z0",
    country: "India",
    addressLine1: "101 Sample Innovation Hub, Tech City",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560100",
    updatedAt: "2026-11-30T00:00:00Z",
  },
};

function resolveBillingStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-billing.json")
    : path.join(cwd, "frontend", ".advista-billing.json");
}

function loadBillingStore(): Record<string, BillingProfile> {
  const storePath = resolveBillingStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Record<string, BillingProfile>;
      if (parsed && typeof parsed === "object") {
        return { ...INITIAL_BILLING_PROFILES, ...parsed };
      }
    }
  } catch {
    // Fall back to defaults
  }
  const initial = { ...INITIAL_BILLING_PROFILES };
  saveBillingStore(initial);
  return initial;
}

function saveBillingStore(profiles: Record<string, BillingProfile>): void {
  try {
    fs.writeFileSync(resolveBillingStorePath(), JSON.stringify(profiles, null, 2), "utf8");
  } catch {
    // Ignore read-only fs
  }
}

export function getBillingProfileByUserId(userId: string): BillingProfile {
  const profiles = loadBillingStore();
  let profile = profiles[userId];
  if (!profile) {
    profile = {
      id: `bill_${userId}_${Date.now()}`,
      userId,
      billingName: "Alex Marketing Studio",
      billingEmail: "billing@alexmarketing.in",
      gstin: "29ABCDE1234F1Z5",
      country: "India",
      addressLine1: "24 Park Street",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
      updatedAt: new Date().toISOString(),
    };
    profiles[userId] = profile;
    saveBillingStore(profiles);
  }
  return profile;
}

export function updateBillingProfile(
  userId: string,
  updates: Partial<Omit<BillingProfile, "id" | "userId">>
): BillingProfile {
  const profiles = loadBillingStore();
  const current = profiles[userId] || getBillingProfileByUserId(userId);
  const updated: BillingProfile = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  profiles[userId] = updated;
  saveBillingStore(profiles);
  return updated;
}

export function getWalletBalanceForUser(userId: string): WalletSummary {
  const s = computeWalletSummaryForUser(userId);
  return {
    availableBalance: Math.round(s.availablePaise / 100),
    reservedBalance: Math.round(s.reservedPaise / 100),
    totalBalance: Math.round((s.availablePaise + s.reservedPaise) / 100),
    currency: s.currency,
  };
}
