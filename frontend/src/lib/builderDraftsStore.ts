import fs from "fs";
import path from "path";
import crypto from "crypto";

/**
 * Server-side Campaign Builder drafts: holds the AI creative generation input,
 * generated / uploaded creative assets, and the selected creative so the choice
 * survives refreshes and step navigation. Scoped to the authenticated organization.
 */

export type BuilderCreativeSource = "ai" | "upload";
export type BuilderCreativeStatus = "ready" | "failed";

export interface BuilderCreativeGenerationInput {
  description: string;
  businessName: string;
  industry: string;
  keywords: string;
  campaignGoal: string;
  targetLocation: string;
  preferredStyle: string;
  /** Extra context collected from earlier Campaign Builder steps. */
  audienceSummary?: string;
  budgetSummary?: string;
  callToAction?: string;
}

export interface BuilderCreativePreviousVersion {
  imageUrl: string;
  title: string;
  description: string;
  savedAt: string;
}

export interface BuilderCreativeAsset {
  id: string;
  draftId: string;
  organizationId: string;
  userId: string;
  source: BuilderCreativeSource;
  /** "ai" (live provider), "demo" (labelled demo generator) or "upload". */
  generationMode: "ai" | "demo" | "upload";
  batchId: string | null;
  title: string;
  description: string;
  headline: string;
  primaryText: string;
  visualDirection: string;
  imageUrl: string | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
  fileName?: string | null;
  status: BuilderCreativeStatus;
  errorMessage: string | null;
  provider: string | null;
  model: string | null;
  promptUsed: string | null;
  previousVersions: BuilderCreativePreviousVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface BuilderDraftRecord {
  id: string;
  organizationId: string;
  userId: string;
  generationInput: BuilderCreativeGenerationInput | null;
  creatives: BuilderCreativeAsset[];
  selectedAssetId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PersistedBuilderDraftsState {
  drafts: BuilderDraftRecord[];
}

function resolveStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-builder-drafts.json")
    : path.join(cwd, "frontend", ".advista-builder-drafts.json");
}

const globalForDrafts = globalThis as typeof globalThis & {
  __advistaBuilderDraftsState?: PersistedBuilderDraftsState;
};

function loadState(): PersistedBuilderDraftsState {
  const storePath = resolveStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as PersistedBuilderDraftsState;
      if (parsed && Array.isArray(parsed.drafts)) {
        globalForDrafts.__advistaBuilderDraftsState = { drafts: parsed.drafts };
        return globalForDrafts.__advistaBuilderDraftsState;
      }
    }
  } catch (err) {
    console.warn("Failed to read .advista-builder-drafts.json:", err);
  }
  if (globalForDrafts.__advistaBuilderDraftsState) {
    return globalForDrafts.__advistaBuilderDraftsState;
  }
  const empty: PersistedBuilderDraftsState = { drafts: [] };
  globalForDrafts.__advistaBuilderDraftsState = empty;
  return empty;
}

function saveState(next: PersistedBuilderDraftsState): void {
  globalForDrafts.__advistaBuilderDraftsState = next;
  try {
    fs.writeFileSync(resolveStorePath(), JSON.stringify(next, null, 2), "utf8");
  } catch (err) {
    console.warn("Failed to persist .advista-builder-drafts.json:", err);
  }
}

export function newBuilderId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}

export function createBuilderDraft(organizationId: string, userId: string): BuilderDraftRecord {
  const state = loadState();
  const now = new Date().toISOString();
  const record: BuilderDraftRecord = {
    id: newBuilderId("bdr"),
    organizationId,
    userId,
    generationInput: null,
    creatives: [],
    selectedAssetId: null,
    createdAt: now,
    updatedAt: now,
  };
  saveState({ drafts: [record, ...state.drafts] });
  return record;
}

export function getBuilderDraft(
  draftId: string,
  organizationId: string
): BuilderDraftRecord | null {
  const found = loadState().drafts.find((d) => d.id === draftId);
  if (!found || found.organizationId !== organizationId) return null;
  return found;
}

export function updateBuilderDraft(
  draftId: string,
  organizationId: string,
  updater: (current: BuilderDraftRecord) => BuilderDraftRecord
): BuilderDraftRecord | null {
  const state = loadState();
  const idx = state.drafts.findIndex(
    (d) => d.id === draftId && d.organizationId === organizationId
  );
  if (idx === -1) return null;
  const updated: BuilderDraftRecord = {
    ...updater(state.drafts[idx]),
    id: state.drafts[idx].id,
    organizationId: state.drafts[idx].organizationId,
    updatedAt: new Date().toISOString(),
  };
  const next = [...state.drafts];
  next[idx] = updated;
  saveState({ drafts: next });
  return updated;
}

export function getSelectedBuilderCreative(
  draft: BuilderDraftRecord
): BuilderCreativeAsset | null {
  return (
    draft.creatives.find(
      (c) => c.id === draft.selectedAssetId && c.status === "ready" && c.imageUrl
    ) || null
  );
}
