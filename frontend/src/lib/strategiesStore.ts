import fs from "fs";
import path from "path";
import { getBusinessProfileByUserId } from "@/lib/businessStore";
import { BRIEF_BUDGET_LIMITS, validateBriefBudget } from "@/lib/smartCampaignRules";

export type StrategyStatus = "Draft" | "Generating" | "Generated" | "Failed";

export type StrategyPrimaryGoal =
  | "Lead generation"
  | "Engagement"
  | "Awareness"
  | "Traffic";

export type LocationValidationStatus = "validated" | "pending_meta_validation";

export interface TargetLocationBrief {
  rawText: string;
  displayName: string;
  city?: string;
  state?: string;
  region?: string;
  countryCode?: string | null;
  locationType?: string | null;
  metaTargetingKey?: string | null;
  status: LocationValidationStatus;
}

export interface MetaTargetingOption {
  label: string;
  category: "interest" | "behavior" | "demographic" | "custom_note";
  metaTargetingId: string | null;
  validationStatus: "validated" | "requires_meta_api_check";
}

export interface CreativeConceptPlan {
  title: string;
  format: "Single Image" | "Carousel" | "Reel / Short Video";
  visualDirection: string;
  hookText: string;
}

export type EditableStrategySection =
  | "targeting"
  | "copy"
  | "leadPlan"
  | "budget"
  | "concepts";

export type AudienceModeOption =
  | "Advantage+ suggestions"
  | "Manual targeting";

export interface StructuredAiStrategy {
  businessSummary: string;
  proposedCampaignObjective: {
    primaryGoal: StrategyPrimaryGoal;
    metaObjective: string;
    optimizationGoal: string;
    rationale: string;
  };
  targetAudienceSuggestions: {
    ageRange: { min: number; max: number };
    gender: "All" | "Men" | "Women";
    audienceSegments: string[];
    audienceMode?: AudienceModeOption;
    metaTargetingOptions: MetaTargetingOption[];
  };
  locationSuggestions: Array<{
    displayName: string;
    radiusKm: number;
    rationale: string;
    metaTargetingKey: string | null;
    validationStatus: LocationValidationStatus;
  }>;
  marketingKeywords: string[];
  messagingThemes: string[];
  primaryAdCopy: string;
  headlineOptions: string[];
  selectedHeadline?: string;
  ctaSuggestions: string[];
  selectedCta?: string;
  creativeConcepts: CreativeConceptPlan[];
  selectedConceptIndices?: number[];
  leadGenerationApproach: {
    recommendedChannel: string;
    conversionGoal?: string;
    leadFormFields: string[];
    followUpCadence: string;
  };
  budgetRecommendations: {
    currency: "INR";
    suggestedMonthlyBudgetInr: number;
    suggestedDailyBudgetInr: number;
    recommendedDurationDays: number;
    splitGuidance: string;
  };
  reasoning: string;
  futureModules?: {
    creativeStudioReady: boolean;
    audienceLeadStrategyReady: boolean;
    campaignBuilderTransferReady: boolean;
  };
}

export interface StrategyAiError {
  code: string;
  message: string;
  missingEnvVars?: string[];
  occurredAt: string;
}

export type CreativeAspectRatio = "1:1" | "4:5" | "9:16";
export type CreativeFormat = "Square 1:1" | "Portrait 4:5" | "Vertical 9:16";
export type CreativeAssetSource = "ai" | "upload";
export type CreativeAssetStatus = "generating" | "ready" | "failed";

export interface CreativeAssetPreviousVersion {
  imageUrl: string;
  aspectRatio: CreativeAspectRatio;
  width?: number | null;
  height?: number | null;
  mimeType?: string | null;
  promptUsed?: string | null;
  provider?: string | null;
  model?: string | null;
  savedAt: string;
}

export interface CreativeAssetRecord {
  id: string;
  strategyId: string;
  organizationId: string;
  userId: string;
  conceptIndex?: number;
  conceptNumberLabel: string;
  conceptName: string;
  description: string;
  imageUrl: string | null;
  mimeType?: string | null;
  width?: number | null;
  height?: number | null;
  aspectRatio: CreativeAspectRatio;
  placement: string;
  source: CreativeAssetSource;
  status: CreativeAssetStatus;
  promptUsed?: string | null;
  provider?: string | null;
  model?: string | null;
  errorMessage?: string | null;
  previousVersions: CreativeAssetPreviousVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface CopyVariationOption {
  id: string;
  angle: string;
  primaryText: string;
  headline: string;
  cta: string;
}

export interface StrategyCreativeStudioState {
  format: CreativeFormat;
  placement: string;
  selectedAssetId: string | null;
  lastCustomPrompt?: string;
  copyVariations?: CopyVariationOption[];
  updatedAt: string;
}

export type AudienceLeadDestination =
  | "Instant Form"
  | "WhatsApp"
  | "Messenger"
  | "Website";

export type AudiencePlacementKey =
  | "facebook_feed"
  | "instagram_feed"
  | "facebook_stories"
  | "instagram_stories"
  | "facebook_reels"
  | "instagram_reels";

export interface AudienceLocationTarget {
  id: string;
  displayName: string;
  city?: string;
  state?: string;
  region?: string;
  countryCode?: string | null;
  locationType?: string | null;
  radiusKm: number;
  radiusSupported: boolean;
  metaTargetingKey: string | null;
  validationStatus: LocationValidationStatus;
}

export interface LeadFormQuestionItem {
  id: string;
  label: string;
  fieldType: "full_name" | "phone" | "email" | "custom";
  required: boolean;
}

export interface StrategyAudienceLeadConfig {
  locations: AudienceLocationTarget[];
  ageRange: { min: number; max: number };
  gender: "All" | "Men" | "Women";
  audienceSuggestions: MetaTargetingOption[];
  advantagePlusAudience: boolean;
  placementMode: "advantage_plus" | "manual";
  manualPlacements: AudiencePlacementKey[];
  selectedDestination: AudienceLeadDestination;
  instantForm: {
    formName: string;
    questions: LeadFormQuestionItem[];
    privacyPolicyUrl: string;
    thankYouMessage: string;
    followUpAction: "Call Us" | "Visit Website" | "None";
  };
  whatsapp: {
    greetingMessage: string;
  };
  messenger: {
    welcomeMessage: string;
    iceBreakerPrompt: string;
  };
  website: {
    url: string;
    trackingMode: "link_clicks" | "pixel_conversion";
    pixelId: string;
    conversionEvent: "Lead" | "CompleteRegistration" | "Contact";
  };
  validationStatus:
    | "ready"
    | "requires_connections"
    | "pending_meta_validation";
  updatedAt: string;
}

export interface StrategyBudgetScheduleConfig {
  budgetType: "Lifetime" | "Daily";
  totalBudgetInr: number;
  dailyBudgetInr: number;
  durationDays: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  budgetAllocationApproach: string;
  updatedAt: string;
}

export type LaunchSubmissionStatus =
  | "not_started"
  | "preparing_campaign"
  | "reserving_funds"
  | "submitting_to_meta"
  | "submitted"
  | "under_platform_review"
  | "active"
  | "rejected"
  | "failed"
  | "uncertain_reconcile_required";

export interface StrategyLaunchLifecycle {
  linkedCampaignId: string | null;
  submissionIdempotencyKey: string | null;
  metaCampaignId: string | null;
  metaAdSetId: string | null;
  metaAdId: string | null;
  walletReservationTxId: string | null;
  reservedAmountPaise: number | null;
  submissionStatus: LaunchSubmissionStatus;
  submittedAt: string | null;
  lastError: string | null;
  updatedAt: string;
}

export interface StrategyVersionSnapshot {
  version: number;
  structuredStrategy: StructuredAiStrategy;
  targetLocation: TargetLocationBrief;
  aiProvider?: string | null;
  aiModel?: string | null;
  savedAt: string;
}

export interface AiStrategyRecord {
  id: string;
  organizationId: string;
  userId: string;
  title: string;
  businessDescription: string;
  goal: StrategyPrimaryGoal;
  targetLocation: TargetLocationBrief;
  status: StrategyStatus;
  version: number;
  previousVersions: StrategyVersionSnapshot[];
  userEditedSections: EditableStrategySection[];
  aiProvider?: string | null;
  aiModel?: string | null;
  aiError?: StrategyAiError | null;
  structuredStrategy: StructuredAiStrategy | null;
  creativeAssets?: CreativeAssetRecord[];
  creativeStudio?: StrategyCreativeStudioState;
  audienceLeadConfig?: StrategyAudienceLeadConfig;
  budgetSchedule?: StrategyBudgetScheduleConfig;
  launchState?: StrategyLaunchLifecycle;
  createdAt: string;
  updatedAt: string;
}

interface PersistedStrategiesState {
  strategies: AiStrategyRecord[];
}

function resolveStrategiesStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-strategies.json")
    : path.join(cwd, "frontend", ".advista-strategies.json");
}

const globalForStrategies = globalThis as typeof globalThis & {
  __advistaStrategiesState?: PersistedStrategiesState;
};

function loadState(): PersistedStrategiesState {
  const storePath = resolveStrategiesStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(storePath, "utf8")
      ) as PersistedStrategiesState;
      if (parsed && Array.isArray(parsed.strategies)) {
        globalForStrategies.__advistaStrategiesState = {
          strategies: parsed.strategies,
        };
        return globalForStrategies.__advistaStrategiesState;
      }
    }
  } catch (err) {
    console.warn("Failed to read .advista-strategies.json:", err);
  }

  if (globalForStrategies.__advistaStrategiesState) {
    return globalForStrategies.__advistaStrategiesState;
  }

  const empty: PersistedStrategiesState = { strategies: [] };
  globalForStrategies.__advistaStrategiesState = empty;
  return empty;
}

function saveState(next: PersistedStrategiesState): void {
  globalForStrategies.__advistaStrategiesState = next;
  try {
    fs.writeFileSync(
      resolveStrategiesStorePath(),
      JSON.stringify(next, null, 2),
      "utf8"
    );
  } catch (err) {
    console.warn("Failed to persist .advista-strategies.json:", err);
  }
}

export function resolveOrganizationIdForUser(userId: string): string {
  const biz = getBusinessProfileByUserId(userId);
  if (biz?.id) {
    return `org_${biz.id}`;
  }
  return `org_${userId}`;
}

export function deriveStrategyTitle(
  description: string,
  locationText: string,
  goal: StrategyPrimaryGoal
): string {
  const cleaned = description.replace(/\s+/g, " ").trim();
  if (cleaned.length > 0) {
    const firstSentence = cleaned.split(/[.!?\n]/)[0]?.trim() || cleaned;
    // Trim common opener phrases for a crisp 3-6 word title
    const stripped = firstSentence
      .replace(/^(i run|we run|our company is|we are|my business is)\s+(an?\s+)?/i, "")
      .trim();
    const words = (stripped || firstSentence).split(/\s+/).slice(0, 5);
    let candidate = words.join(" ").replace(/[,:;]+$/, "");
    if (candidate.length > 44) {
      candidate = candidate.slice(0, 41).trimEnd() + "...";
    }
    if (candidate.length >= 4) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }
  return `${goal}${locationText ? ` · ${locationText}` : ""}`;
}

export function listStrategiesForOrganization(
  organizationId: string,
  limit = 20
): AiStrategyRecord[] {
  const state = loadState();
  return state.strategies
    .filter((s) => s.organizationId === organizationId)
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, Math.max(1, limit));
}

export function getStrategyForOrganization(
  strategyId: string,
  organizationId: string
): AiStrategyRecord | null {
  const state = loadState();
  const found = state.strategies.find((s) => s.id === strategyId);
  if (!found || found.organizationId !== organizationId) {
    return null;
  }
  return found;
}

export function createStrategyBriefRecord(params: {
  organizationId: string;
  userId: string;
  title?: string;
  businessDescription: string;
  goal: StrategyPrimaryGoal;
  targetLocation: TargetLocationBrief;
  status?: StrategyStatus;
}): AiStrategyRecord {
  const state = loadState();
  const now = new Date().toISOString();
  const strategyId = `str_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const record: AiStrategyRecord = {
    id: strategyId,
    organizationId: params.organizationId,
    userId: params.userId,
    title:
      params.title?.trim() ||
      deriveStrategyTitle(
        params.businessDescription,
        params.targetLocation.displayName,
        params.goal
      ),
    businessDescription: params.businessDescription.trim(),
    goal: params.goal,
    targetLocation: params.targetLocation,
    status: params.status || "Draft",
    version: 1,
    previousVersions: [],
    userEditedSections: [],
    aiProvider: null,
    aiModel: null,
    aiError: null,
    structuredStrategy: null,
    createdAt: now,
    updatedAt: now,
  };

  saveState({
    strategies: [record, ...state.strategies],
  });

  return record;
}

export function updateStrategyRecord(
  strategyId: string,
  organizationId: string,
  patch: Partial<
    Pick<
      AiStrategyRecord,
      | "title"
      | "businessDescription"
      | "goal"
      | "targetLocation"
      | "status"
      | "version"
      | "previousVersions"
      | "userEditedSections"
      | "aiProvider"
      | "aiModel"
      | "aiError"
      | "structuredStrategy"
      | "creativeAssets"
      | "creativeStudio"
      | "audienceLeadConfig"
      | "budgetSchedule"
      | "launchState"
    >
  >
): AiStrategyRecord | null {
  const state = loadState();
  const idx = state.strategies.findIndex(
    (s) => s.id === strategyId && s.organizationId === organizationId
  );
  if (idx === -1) return null;

  const current = state.strategies[idx];
  const updated: AiStrategyRecord = {
    ...current,
    version: current.version || 1,
    previousVersions: Array.isArray(current.previousVersions)
      ? current.previousVersions
      : [],
    userEditedSections: Array.isArray(current.userEditedSections)
      ? current.userEditedSections
      : [],
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const next = [...state.strategies];
  next[idx] = updated;
  saveState({ strategies: next });
  return updated;
}

/**
 * Merges a freshly generated AI strategy with an existing user-edited strategy
 * without silently overwriting sections the client already explicitly edited.
 */
export function mergeStrategyPreservingUserEdits(
  existing: AiStrategyRecord,
  fresh: StructuredAiStrategy
): StructuredAiStrategy {
  const prev = existing.structuredStrategy;
  const edited = new Set(existing.userEditedSections || []);
  if (!prev || edited.size === 0) {
    return fresh;
  }

  return {
    ...fresh,
    targetAudienceSuggestions: edited.has("targeting")
      ? prev.targetAudienceSuggestions
      : fresh.targetAudienceSuggestions,
    locationSuggestions: edited.has("targeting")
      ? prev.locationSuggestions
      : fresh.locationSuggestions,
    primaryAdCopy: edited.has("copy") ? prev.primaryAdCopy : fresh.primaryAdCopy,
    headlineOptions: edited.has("copy")
      ? prev.headlineOptions
      : fresh.headlineOptions,
    selectedHeadline: edited.has("copy")
      ? prev.selectedHeadline
      : fresh.selectedHeadline,
    ctaSuggestions: edited.has("copy")
      ? prev.ctaSuggestions
      : fresh.ctaSuggestions,
    selectedCta: edited.has("copy") ? prev.selectedCta : fresh.selectedCta,
    messagingThemes: edited.has("copy")
      ? prev.messagingThemes
      : fresh.messagingThemes,
    leadGenerationApproach: edited.has("leadPlan")
      ? prev.leadGenerationApproach
      : fresh.leadGenerationApproach,
    budgetRecommendations: edited.has("budget")
      ? prev.budgetRecommendations
      : fresh.budgetRecommendations,
    selectedConceptIndices: edited.has("concepts")
      ? prev.selectedConceptIndices
      : fresh.selectedConceptIndices,
  };
}

export function restoreStrategyVersion(
  strategyId: string,
  organizationId: string,
  targetVersionNumber: number
): AiStrategyRecord | null {
  const existing = getStrategyForOrganization(strategyId, organizationId);
  if (!existing) return null;
  const history = Array.isArray(existing.previousVersions)
    ? existing.previousVersions
    : [];
  const match = history.find((v) => v.version === targetVersionNumber);
  if (!match) return null;

  const remaining = history.filter((v) => v.version !== targetVersionNumber);
  const currentSnapshot: StrategyVersionSnapshot[] = existing.structuredStrategy
    ? [
        {
          version: existing.version || 1,
          structuredStrategy: existing.structuredStrategy,
          targetLocation: existing.targetLocation,
          aiProvider: existing.aiProvider,
          aiModel: existing.aiModel,
          savedAt: existing.updatedAt,
        },
        ...remaining,
      ].slice(0, 10)
    : remaining;

  return updateStrategyRecord(strategyId, organizationId, {
    status: "Generated",
    version: (existing.version || 1) + 1,
    previousVersions: currentSnapshot,
    structuredStrategy: match.structuredStrategy,
    targetLocation: match.targetLocation,
    aiProvider: match.aiProvider,
    aiModel: match.aiModel,
    aiError: null,
  });
}

export function getCreativeStudioState(
  strategy: AiStrategyRecord
): StrategyCreativeStudioState {
  const existing = strategy.creativeStudio;
  const assets = Array.isArray(strategy.creativeAssets)
    ? strategy.creativeAssets
    : [];
  const firstReadyId = assets.find((a) => a.status === "ready")?.id || assets[0]?.id || null;
  const selectedAssetId =
    existing?.selectedAssetId && assets.some((a) => a.id === existing.selectedAssetId)
      ? existing.selectedAssetId
      : firstReadyId;

  return {
    format: existing?.format || "Square 1:1",
    placement: existing?.placement || "Facebook & Instagram Feed",
    selectedAssetId,
    lastCustomPrompt: existing?.lastCustomPrompt,
    copyVariations: Array.isArray(existing?.copyVariations) ? existing.copyVariations : [],
    updatedAt: existing?.updatedAt || strategy.updatedAt,
  };
}

export function appendCreativeAssetsToStrategy(
  strategyId: string,
  organizationId: string,
  newAssets: CreativeAssetRecord[],
  studioPatch?: Partial<StrategyCreativeStudioState>
): AiStrategyRecord | null {
  const existing = getStrategyForOrganization(strategyId, organizationId);
  if (!existing) return null;

  const currentAssets = Array.isArray(existing.creativeAssets)
    ? existing.creativeAssets
    : [];
  const nextAssets = [...currentAssets, ...newAssets];
  const currentStudio = getCreativeStudioState(existing);

  const preferredSelectedId =
    studioPatch?.selectedAssetId !== undefined
      ? studioPatch.selectedAssetId
      : currentStudio.selectedAssetId ||
        newAssets.find((a) => a.status === "ready")?.id ||
        null;

  return updateStrategyRecord(strategyId, organizationId, {
    creativeAssets: nextAssets,
    creativeStudio: {
      ...currentStudio,
      ...studioPatch,
      selectedAssetId: preferredSelectedId,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function updateSingleCreativeAsset(
  strategyId: string,
  organizationId: string,
  assetId: string,
  updater: (asset: CreativeAssetRecord) => CreativeAssetRecord,
  studioPatch?: Partial<StrategyCreativeStudioState>
): AiStrategyRecord | null {
  const existing = getStrategyForOrganization(strategyId, organizationId);
  if (!existing) return null;

  const currentAssets = Array.isArray(existing.creativeAssets)
    ? existing.creativeAssets
    : [];
  const idx = currentAssets.findIndex(
    (a) => a.id === assetId && a.organizationId === organizationId
  );
  if (idx === -1) return null;

  const nextAssets = [...currentAssets];
  nextAssets[idx] = updater(currentAssets[idx]);
  const currentStudio = getCreativeStudioState(existing);

  return updateStrategyRecord(strategyId, organizationId, {
    creativeAssets: nextAssets,
    creativeStudio: studioPatch
      ? {
          ...currentStudio,
          ...studioPatch,
          updatedAt: new Date().toISOString(),
        }
      : currentStudio,
  });
}

export function rollbackCreativeAssetVersion(
  strategyId: string,
  organizationId: string,
  assetId: string,
  versionIndex = 0
): AiStrategyRecord | null {
  const existing = getStrategyForOrganization(strategyId, organizationId);
  if (!existing) return null;
  const currentAssets = Array.isArray(existing.creativeAssets)
    ? existing.creativeAssets
    : [];
  const asset = currentAssets.find(
    (a) => a.id === assetId && a.organizationId === organizationId
  );
  if (!asset) return null;

  const history = Array.isArray(asset.previousVersions) ? asset.previousVersions : [];
  if (versionIndex < 0 || versionIndex >= history.length) return null;

  const target = history[versionIndex];
  const remaining = history.filter((_, idx) => idx !== versionIndex);
  const currentSnapshot: CreativeAssetPreviousVersion[] = asset.imageUrl
    ? [
        {
          imageUrl: asset.imageUrl,
          aspectRatio: asset.aspectRatio,
          width: asset.width ?? null,
          height: asset.height ?? null,
          mimeType: asset.mimeType ?? null,
          promptUsed: asset.promptUsed ?? null,
          provider: asset.provider ?? null,
          model: asset.model ?? null,
          savedAt: asset.updatedAt,
        },
        ...remaining,
      ].slice(0, 8)
    : remaining;

  return updateSingleCreativeAsset(strategyId, organizationId, assetId, (prev) => ({
    ...prev,
    imageUrl: target.imageUrl,
    aspectRatio: target.aspectRatio,
    width: target.width ?? prev.width ?? null,
    height: target.height ?? prev.height ?? null,
    mimeType: target.mimeType ?? prev.mimeType ?? null,
    promptUsed: target.promptUsed ?? prev.promptUsed ?? null,
    provider: target.provider ?? prev.provider ?? null,
    model: target.model ?? prev.model ?? null,
    status: "ready",
    errorMessage: null,
    previousVersions: currentSnapshot,
    updatedAt: new Date().toISOString(),
  }));
}

function mapFieldLabelToType(
  label: string
): LeadFormQuestionItem["fieldType"] {
  const lower = label.toLowerCase();
  if (lower.includes("name")) return "full_name";
  if (lower.includes("phone") || lower.includes("mobile")) return "phone";
  if (lower.includes("email")) return "email";
  return "custom";
}

export function buildDefaultAudienceLeadConfig(
  strategy: AiStrategyRecord
): StrategyAudienceLeadConfig {
  if (strategy.audienceLeadConfig) {
    return strategy.audienceLeadConfig;
  }

  const struct = strategy.structuredStrategy;
  const locSuggestions = struct?.locationSuggestions || [];
  const primaryLoc = strategy.targetLocation;

  const locations: AudienceLocationTarget[] =
    locSuggestions.length > 0
      ? locSuggestions.map((item, idx) => {
          const isCountryOrRegion =
            idx === 0 &&
            (primaryLoc.locationType === "country" ||
              primaryLoc.locationType === "region");
          const key = item.metaTargetingKey ?? (idx === 0 ? primaryLoc.metaTargetingKey ?? null : null);
          return {
            id: `loc_${idx}_${Date.now()}`,
            displayName: item.displayName || primaryLoc.displayName,
            city: idx === 0 ? primaryLoc.city : undefined,
            state: idx === 0 ? primaryLoc.state : undefined,
            region: idx === 0 ? primaryLoc.region : undefined,
            countryCode: idx === 0 ? primaryLoc.countryCode ?? null : null,
            locationType: idx === 0 ? primaryLoc.locationType ?? "city" : "city",
            radiusKm: item.radiusKm || 25,
            radiusSupported: !isCountryOrRegion,
            metaTargetingKey: key,
            validationStatus: key ? "validated" : "pending_meta_validation",
          };
        })
      : [
          {
            id: `loc_0_${Date.now()}`,
            displayName: primaryLoc.displayName || primaryLoc.rawText,
            city: primaryLoc.city,
            state: primaryLoc.state,
            region: primaryLoc.region,
            countryCode: primaryLoc.countryCode ?? null,
            locationType: primaryLoc.locationType ?? "city",
            radiusKm: 25,
            radiusSupported:
              primaryLoc.locationType !== "country" &&
              primaryLoc.locationType !== "region",
            metaTargetingKey: primaryLoc.metaTargetingKey ?? null,
            validationStatus: primaryLoc.metaTargetingKey
              ? "validated"
              : "pending_meta_validation",
          },
        ];

  const existingOptions = struct?.targetAudienceSuggestions?.metaTargetingOptions || [];
  const segmentFallbacks: MetaTargetingOption[] =
    existingOptions.length > 0
      ? existingOptions
      : (struct?.targetAudienceSuggestions?.audienceSegments || []).map((seg) => ({
          label: seg,
          category: "interest",
          metaTargetingId: null,
          validationStatus: "requires_meta_api_check",
        }));

  const rawFields = struct?.leadGenerationApproach?.leadFormFields || [
    "Full Name",
    "Phone Number",
    "Email Address",
  ];
  const questions: LeadFormQuestionItem[] = rawFields.map((label, idx) => {
    const normalizedLabel =
      label.toLowerCase() === "name"
        ? "Full Name"
        : label.toLowerCase() === "phone"
          ? "Phone Number"
          : label;
    const fType = mapFieldLabelToType(normalizedLabel);
    return {
      id: `q_${idx}_${Date.now()}`,
      label: normalizedLabel,
      fieldType: fType,
      required: fType === "full_name" || fType === "phone",
    };
  });

  const channelLower = (
    struct?.leadGenerationApproach?.recommendedChannel || ""
  ).toLowerCase();
  let defaultDest: AudienceLeadDestination = "Instant Form";
  if (strategy.goal !== "Lead generation") {
    defaultDest = "Website";
  } else if (channelLower.includes("whatsapp")) {
    defaultDest = "WhatsApp";
  } else if (channelLower.includes("messenger")) {
    defaultDest = "Messenger";
  } else if (channelLower.includes("website")) {
    defaultDest = "Website";
  }

  return {
    locations,
    ageRange: struct?.targetAudienceSuggestions?.ageRange || { min: 25, max: 54 },
    gender: struct?.targetAudienceSuggestions?.gender || "All",
    audienceSuggestions: segmentFallbacks,
    advantagePlusAudience:
      (struct?.targetAudienceSuggestions?.audienceMode || "Advantage+ suggestions") ===
      "Advantage+ suggestions",
    placementMode: "advantage_plus",
    manualPlacements: [
      "facebook_feed",
      "instagram_feed",
      "facebook_stories",
      "instagram_stories",
    ],
    selectedDestination: defaultDest,
    instantForm: {
      formName: `${strategy.title} Enquiry`,
      questions,
      privacyPolicyUrl: "",
      thankYouMessage: "Thank you! Our team will reach out within one business day.",
      followUpAction: "Call Us",
    },
    whatsapp: {
      greetingMessage: `Hi! I'd like to enquire about ${strategy.title}.`,
    },
    messenger: {
      welcomeMessage: `Thanks for reaching out about ${strategy.title}. How can we help today?`,
      iceBreakerPrompt: "Request a quote or consultation",
    },
    website: {
      url: "",
      trackingMode: "link_clicks",
      pixelId: "",
      conversionEvent: "Lead",
    },
    validationStatus: locations.every((l) => l.validationStatus === "validated")
      ? "ready"
      : "pending_meta_validation",
    updatedAt: strategy.updatedAt,
  };
}

export function buildDefaultBudgetSchedule(
  strategy: AiStrategyRecord
): StrategyBudgetScheduleConfig {
  if (strategy.budgetSchedule) {
    return strategy.budgetSchedule;
  }

  const rec = strategy.structuredStrategy?.budgetRecommendations;
  const durationDays = Math.max(7, Math.min(365, rec?.recommendedDurationDays || 30));
  const totalBudgetInr = Math.max(500, rec?.suggestedMonthlyBudgetInr || 15000);
  const dailyBudgetInr = Math.max(100, Math.round(totalBudgetInr / durationDays));

  const baseDate = new Date();
  const startDate = baseDate.toISOString().split("T")[0];
  const endDateObj = new Date(baseDate.getTime() + durationDays * 86400000);
  const endDate = endDateObj.toISOString().split("T")[0];

  return {
    budgetType: "Lifetime",
    totalBudgetInr,
    dailyBudgetInr,
    durationDays,
    startDate,
    endDate,
    budgetAllocationApproach:
      rec?.splitGuidance || "Even allocation across selected creatives",
    updatedAt: strategy.updatedAt,
  };
}

export { BRIEF_BUDGET_LIMITS, validateBriefBudget };

/** Builds a lifetime budget schedule starting today from the brief's budget and duration. */
export function buildBudgetScheduleFromBrief(params: {
  totalBudgetInr: number;
  durationDays: number;
  budgetAllocationApproach?: string;
}): StrategyBudgetScheduleConfig {
  const durationDays = Math.round(params.durationDays);
  const totalBudgetInr = Math.round(params.totalBudgetInr);
  const start = new Date();
  const end = new Date(start.getTime() + durationDays * 86400000);
  return {
    budgetType: "Lifetime",
    totalBudgetInr,
    dailyBudgetInr: Math.max(
      BRIEF_BUDGET_LIMITS.minDailyInr,
      Math.round(totalBudgetInr / durationDays)
    ),
    durationDays,
    startDate: start.toISOString().split("T")[0],
    endDate: end.toISOString().split("T")[0],
    budgetAllocationApproach:
      params.budgetAllocationApproach?.trim() ||
      "Even allocation across selected creatives",
    updatedAt: new Date().toISOString(),
  };
}

export function getStrategyLaunchState(
  strategy: AiStrategyRecord
): StrategyLaunchLifecycle {
  return (
    strategy.launchState || {
      linkedCampaignId: null,
      submissionIdempotencyKey: null,
      metaCampaignId: null,
      metaAdSetId: null,
      metaAdId: null,
      walletReservationTxId: null,
      reservedAmountPaise: null,
      submissionStatus: "not_started",
      submittedAt: null,
      lastError: null,
      updatedAt: strategy.updatedAt,
    }
  );
}

export function resetStrategiesForOrganization(organizationId: string): number {
  const state = loadState();
  const preserved = state.strategies.filter(
    (s) => s.organizationId !== organizationId
  );
  const removed = state.strategies.length - preserved.length;
  saveState({ strategies: preserved });
  return removed;
}

export function deleteStrategyForOrganization(
  strategyId: string,
  organizationId: string
): boolean {
  const state = loadState();
  const next = state.strategies.filter(
    (s) => !(s.id === strategyId && s.organizationId === organizationId)
  );
  if (next.length === state.strategies.length) return false;
  saveState({ strategies: next });
  return true;
}
