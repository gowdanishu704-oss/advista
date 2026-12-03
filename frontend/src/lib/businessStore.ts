import fs from "fs";
import path from "path";
export {
  SUPPORTED_INDUSTRIES,
  SUPPORTED_COUNTRIES,
  COUNTRY_STATES,
} from "@/lib/businessConstants";

export interface BusinessProfile {
  id: string;
  userId: string;
  businessName: string;
  industry: string;
  businessEmail: string;
  businessPhone: string;
  website: string;
  country: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  verificationStatus: "unverified" | "pending" | "verified";
  updatedAt?: string;
}

const INITIAL_BUSINESS_PROFILES: Record<string, BusinessProfile> = {
  usr_alex_101: {
    id: "biz_alex_101",
    userId: "usr_alex_101",
    businessName: "Alex Marketing Studio",
    industry: "Marketing & Advertising",
    businessEmail: "hello@alexmarketing.in",
    businessPhone: "+91 98765 43210",
    website: "www.alexmarketing.in",
    country: "India",
    addressLine1: "24 Park Street",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560001",
    verificationStatus: "unverified",
    updatedAt: "2026-11-20T10:00:00Z",
  },
  usr_demo_102: {
    id: "biz_demo_102",
    userId: "usr_demo_102",
    businessName: "Advista Media Labs",
    industry: "Technology & Software",
    businessEmail: "contact@advista.ai",
    businessPhone: "+91 98765 12345",
    website: "https://advista.ai",
    country: "India",
    addressLine1: "100 Outer Ring Road",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560103",
    verificationStatus: "unverified",
    updatedAt: "2026-11-25T11:00:00Z",
  },
  usr_demo_client_dev: {
    id: "biz_demo_client_dev",
    userId: "usr_demo_client_dev",
    businessName: "ADVISTA Demo Business",
    industry: "Technology & Software",
    businessEmail: "demo@advista.com",
    businessPhone: "+91 99999 88888",
    website: "https://demo.advista.com",
    country: "India",
    addressLine1: "101 Sample Innovation Hub, Tech City",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560100",
    verificationStatus: "unverified",
    updatedAt: "2026-11-30T00:00:00Z",
  },
};

function resolveBusinessStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-business.json")
    : path.join(cwd, "frontend", ".advista-business.json");
}

function loadBusinessStore(): Record<string, BusinessProfile> {
  const storePath = resolveBusinessStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Record<string, BusinessProfile>;
      if (parsed && typeof parsed === "object") {
        return { ...INITIAL_BUSINESS_PROFILES, ...parsed };
      }
    }
  } catch {
    // Fall back to defaults
  }
  const initial = { ...INITIAL_BUSINESS_PROFILES };
  saveBusinessStore(initial);
  return initial;
}

function saveBusinessStore(profiles: Record<string, BusinessProfile>): void {
  try {
    fs.writeFileSync(resolveBusinessStorePath(), JSON.stringify(profiles, null, 2), "utf8");
  } catch {
    // Ignore read-only fs
  }
}

export function getBusinessProfileByUserId(userId: string): BusinessProfile {
  const profiles = loadBusinessStore();
  let profile = profiles[userId];
  if (!profile) {
    profile = {
      id: `biz_${userId}_${Date.now()}`,
      userId,
      businessName: "Alex Marketing Studio",
      industry: "Marketing & Advertising",
      businessEmail: "hello@alexmarketing.in",
      businessPhone: "+91 98765 43210",
      website: "www.alexmarketing.in",
      country: "India",
      addressLine1: "24 Park Street",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
      verificationStatus: "unverified",
      updatedAt: new Date().toISOString(),
    };
    profiles[userId] = profile;
    saveBusinessStore(profiles);
  }
  return profile;
}

export function updateBusinessProfile(
  userId: string,
  updates: Partial<Omit<BusinessProfile, "id" | "userId">>
): BusinessProfile {
  const profiles = loadBusinessStore();
  const current = profiles[userId] || getBusinessProfileByUserId(userId);
  const updated: BusinessProfile = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  profiles[userId] = updated;
  saveBusinessStore(profiles);
  return updated;
}

export function resetBusinessProfileForUser(userId: string): BusinessProfile {
  const profiles = loadBusinessStore();
  if (INITIAL_BUSINESS_PROFILES[userId]) {
    profiles[userId] = { ...INITIAL_BUSINESS_PROFILES[userId] };
  } else {
    delete profiles[userId];
  }
  saveBusinessStore(profiles);
  return getBusinessProfileByUserId(userId);
}
