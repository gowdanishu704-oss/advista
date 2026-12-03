import fs from "fs";
import path from "path";
import { INITIAL_CAMPAIGNS, type CampaignItem } from "@/lib/campaignsData";

export interface PersistedCampaignRecord extends CampaignItem {
  organizationId?: string;
  userId?: string;
  strategyId?: string;
  submissionIdempotencyKey?: string;
  metaCampaignId?: string | null;
  walletReservationTxId?: string | null;
  isDraftOnly?: boolean;
}

interface PersistedCampaignsState {
  campaigns: PersistedCampaignRecord[];
}

function resolveCampaignsStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-campaigns.json")
    : path.join(cwd, "frontend", ".advista-campaigns.json");
}

const globalForCampaigns = globalThis as typeof globalThis & {
  __advistaCampaignsState?: PersistedCampaignsState;
};

function loadCampaignsState(): PersistedCampaignsState {
  const storePath = resolveCampaignsStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(storePath, "utf8")
      ) as PersistedCampaignsState;
      if (parsed && Array.isArray(parsed.campaigns)) {
        globalForCampaigns.__advistaCampaignsState = {
          campaigns: parsed.campaigns,
        };
        return globalForCampaigns.__advistaCampaignsState;
      }
    }
  } catch (err) {
    console.warn("Failed to read .advista-campaigns.json:", err);
  }

  if (globalForCampaigns.__advistaCampaignsState) {
    return globalForCampaigns.__advistaCampaignsState;
  }

  const seeded: PersistedCampaignsState = {
    campaigns: [...INITIAL_CAMPAIGNS],
  };
  saveCampaignsState(seeded);
  return seeded;
}

function saveCampaignsState(next: PersistedCampaignsState): void {
  globalForCampaigns.__advistaCampaignsState = next;
  try {
    fs.writeFileSync(
      resolveCampaignsStorePath(),
      JSON.stringify(next, null, 2),
      "utf8"
    );
  } catch (err) {
    console.warn("Failed to persist .advista-campaigns.json:", err);
  }
}

export function listAllCampaigns(organizationId?: string): PersistedCampaignRecord[] {
  const state = loadCampaignsState();
  if (!organizationId) return state.campaigns;
  // Shared demo seed campaigns have no organizationId; user-created records belong strictly to their org
  return state.campaigns.filter(
    (c) => !c.organizationId || c.organizationId === organizationId
  );
}

export function getCampaignById(
  id: string,
  organizationId?: string
): PersistedCampaignRecord | null {
  const state = loadCampaignsState();
  const found = state.campaigns.find((c) => c.id === id);
  if (!found) return null;
  if (
    organizationId &&
    found.organizationId &&
    found.organizationId !== organizationId
  ) {
    return null;
  }
  return found;
}

export function createCampaignRecord(
  record: PersistedCampaignRecord
): PersistedCampaignRecord {
  const state = loadCampaignsState();
  const idx = state.campaigns.findIndex((c) => c.id === record.id);
  const next = [...state.campaigns];
  if (idx >= 0) {
    next[idx] = record;
  } else {
    next.unshift(record);
  }
  saveCampaignsState({ campaigns: next });
  return record;
}

export function updateCampaignRecord(
  id: string,
  patch: Partial<PersistedCampaignRecord>,
  organizationId?: string
): PersistedCampaignRecord | null {
  const state = loadCampaignsState();
  const idx = state.campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const current = state.campaigns[idx];
  if (
    organizationId &&
    current.organizationId &&
    current.organizationId !== organizationId
  ) {
    return null;
  }
  const updated: PersistedCampaignRecord = {
    ...current,
    ...patch,
  };
  const next = [...state.campaigns];
  next[idx] = updated;
  saveCampaignsState({ campaigns: next });
  return updated;
}

export function findCampaignByStrategyId(
  strategyId: string,
  organizationId: string
): PersistedCampaignRecord | null {
  const state = loadCampaignsState();
  return (
    state.campaigns.find(
      (c) => c.strategyId === strategyId && c.organizationId === organizationId
    ) || null
  );
}

export function deleteCampaignRecord(
  id: string,
  organizationId?: string
): PersistedCampaignRecord | null {
  const state = loadCampaignsState();
  const idx = state.campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const current = state.campaigns[idx];
  if (
    organizationId &&
    current.organizationId &&
    current.organizationId !== organizationId
  ) {
    return null;
  }
  const next = state.campaigns.filter((c) => c.id !== id);
  saveCampaignsState({ campaigns: next });
  return current;
}

export function resetDemoCampaignsForUser(
  userId: string,
  organizationId?: string
): PersistedCampaignRecord[] {
  const state = loadCampaignsState();
  const preservedOthers = state.campaigns.filter((c) => {
    const belongsToThisUserOrSeed =
      !c.organizationId ||
      c.userId === userId ||
      (organizationId && c.organizationId === organizationId);
    return !belongsToThisUserOrSeed;
  });
  const freshSeeds: PersistedCampaignRecord[] = INITIAL_CAMPAIGNS.map((c) => ({
    ...JSON.parse(JSON.stringify(c)),
  }));
  const next = [...freshSeeds, ...preservedOthers];
  saveCampaignsState({ campaigns: next });
  return freshSeeds;
}
