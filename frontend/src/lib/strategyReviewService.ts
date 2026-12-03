import type { UserAccount } from "@/lib/authStore";
import { validateHttpUrl } from "@/lib/audienceStrategyRules";
import { listAllCampaigns, createCampaignRecord, updateCampaignRecord, findCampaignByStrategyId, type PersistedCampaignRecord } from "@/lib/campaignsStore";
import { getConnectedAccounts } from "@/lib/connectionsStore";
import { createNotification } from "@/lib/notificationsStore";
import { AD_COPY_LIMITS, getSupportedCtasForObjective } from "@/lib/creativeStudioRules";
import { validateAndNormalizeLocationTargeting } from "@/lib/geoTargeting";
import {
  buildDefaultAudienceLeadConfig,
  buildDefaultBudgetSchedule,
  getStrategyForOrganization,
  getStrategyLaunchState,
  updateStrategyRecord,
  type AiStrategyRecord,
  type EditableStrategySection,
  type LaunchSubmissionStatus,
  type StrategyBudgetScheduleConfig,
} from "@/lib/strategiesStore";
import {
  computeWalletSummaryForUser,
  releaseCampaignFunds,
  reserveCampaignFunds,
  type ReconciledWalletSummary,
} from "@/lib/walletStore";

export type StrategyReadinessStatus =
  | "Draft"
  | "Needs Attention"
  | "Ready for Final Review"
  | "Submitting"
  | "Submitted"
  | "Failed";

export interface PreLaunchValidationItem {
  key: string;
  label: string;
  severity: "error" | "warning";
  passed: boolean;
  message: string;
  fixLabel?: string;
  fixHref?: string;
  fixAction?: "edit_copy" | "edit_budget" | "add_funds";
}

export interface ExpectedPerformanceEstimate {
  available: boolean;
  headlineMessage?: string;
  metrics: Array<{
    key: "leads" | "reach" | "impressions" | "ctr" | "cpl" | "engagement";
    label: string;
    rangeText: string;
  }>;
  dataSource: string;
  assumptions: string;
  limitations: string;
  qualitativeRecommendations: string[];
  disclaimer: string;
}

export interface WalletCheckSummary {
  currency: "INR";
  availableInr: number;
  requiredCommitmentInr: number;
  platformChargesInr: number;
  totalToReserveInr: number;
  projectedRemainingInr: number;
  sufficient: boolean;
  shortfallInr: number;
  message: string;
}

export const PERFORMANCE_DISCLAIMER =
  "Estimates are not guarantees. Actual performance depends on Meta delivery, audience response and market conditions.";

export function isDemoAccountUser(
  user: Pick<UserAccount, "id" | "email">
): boolean {
  const email = (user.email || "").toLowerCase();
  return (
    user.id === "usr_demo_102" ||
    user.id === "usr_demo_client_dev" ||
    email.startsWith("demo@")
  );
}

export function getMetaAdAccountCapabilities() {
  const accessToken =
    process.env.META_MARKETING_ACCESS_TOKEN?.trim() ||
    process.env.META_AD_ACCESS_TOKEN?.trim() ||
    "";
  const adAccountId = process.env.META_AD_ACCOUNT_ID?.trim() || "";
  const pixelId = process.env.META_PIXEL_ID?.trim() || "";

  return {
    tokenConfigured: Boolean(accessToken),
    adAccountConfigured: Boolean(adAccountId),
    readyForLiveSubmission: Boolean(accessToken && adAccountId),
    pixelId: pixelId || null,
  };
}

export function computeWalletCheckSummary(
  walletSummary: ReconciledWalletSummary,
  budgetSchedule: StrategyBudgetScheduleConfig
): WalletCheckSummary {
  const availablePaise = Math.max(0, walletSummary.availablePaise);
  const availableInr = Math.round(availablePaise / 100);
  const requiredCommitmentInr = Math.max(0, Math.round(budgetSchedule.totalBudgetInr));
  const platformChargesInr = 0; // Transparent pass-through: no hidden platform fee configured
  const totalToReserveInr = requiredCommitmentInr + platformChargesInr;
  const totalToReservePaise = totalToReserveInr * 100;
  const sufficient = availablePaise >= totalToReservePaise;
  const shortfallInr = sufficient
    ? 0
    : Math.ceil((totalToReservePaise - availablePaise) / 100);
  const projectedRemainingInr = Math.max(0, availableInr - totalToReserveInr);

  return {
    currency: "INR",
    availableInr,
    requiredCommitmentInr,
    platformChargesInr,
    totalToReserveInr,
    projectedRemainingInr,
    sufficient,
    shortfallInr,
    message: sufficient
      ? "Sufficient balance. You can proceed to final review."
      : `Insufficient wallet balance. Add ₹${shortfallInr.toLocaleString("en-IN")} to cover your campaign commitment.`,
  };
}

export function computeExpectedPerformanceForecast(
  strategy: AiStrategyRecord,
  budgetSchedule: StrategyBudgetScheduleConfig
): ExpectedPerformanceEstimate {
  const totalBudget = Math.max(0, budgetSchedule.totalBudgetInr);
  const campaigns = listAllCampaigns(strategy.organizationId);

  const metaComparables = campaigns.filter(
    (c) =>
      (c.platform === "Meta Ads" || c.platform === "Meta + Google") &&
      c.metrics &&
      c.metrics.impressions > 0 &&
      c.metrics.spend > 0
  );

  const objectiveMatched = metaComparables.filter((c) => {
    const obj = c.objective.toLowerCase();
    if (strategy.goal === "Lead generation") {
      return obj.includes("lead");
    }
    if (strategy.goal === "Awareness") return obj.includes("awareness");
    if (strategy.goal === "Traffic") return obj.includes("traffic");
    return obj.includes("message") || obj.includes("engagement");
  });

  const sampleSet =
    objectiveMatched.length > 0 ? objectiveMatched : metaComparables;

  const qualitativeRecommendations = [
    `Focus initial Meta delivery across ${strategy.targetLocation.displayName || "your target region"} using your selected creative and headline hook.`,
    strategy.goal === "Lead generation"
      ? "Follow up on new enquiries within 1 business day to maximize qualified conversion rate."
      : "Monitor early CTR and frequency after the first 7 days before scaling daily budget.",
    "Run at least 2–3 distinct creative variations if cost per result rises above target.",
  ];

  // Require real historical Meta benchmarks with meaningful spend & impressions
  if (sampleSet.length === 0 || totalBudget <= 0) {
    return {
      available: false,
      headlineMessage: "Performance estimates are not yet available for this campaign.",
      metrics: [],
      dataSource: "No comparable historical Meta campaign data available yet.",
      assumptions: "Historical spend/impression baseline is required before numerical forecasting.",
      limitations:
        "Numerical estimates are withheld until verified historical or Meta Delivery Estimate data exists.",
      qualitativeRecommendations,
      disclaimer: PERFORMANCE_DISCLAIMER,
    };
  }

  // Documented historical scaling model from observed comparable Meta campaigns
  const totalHistSpend = sampleSet.reduce((s, c) => s + c.metrics.spend, 0);
  const totalHistImpr = sampleSet.reduce((s, c) => s + c.metrics.impressions, 0);
  const totalHistReach = sampleSet.reduce((s, c) => s + c.metrics.reach, 0);
  const totalHistClicks = sampleSet.reduce((s, c) => s + c.metrics.clicks, 0);
  const totalHistLeads = sampleSet.reduce((s, c) => s + c.metrics.leads, 0);

  if (totalHistImpr <= 0 || totalHistSpend <= 0) {
    return {
      available: false,
      headlineMessage: "Performance estimates are not yet available for this campaign.",
      metrics: [],
      dataSource: "Insufficient historical impression volume.",
      assumptions: "Requires positive historical spend and impressions.",
      limitations: "Forecast unavailable.",
      qualitativeRecommendations,
      disclaimer: PERFORMANCE_DISCLAIMER,
    };
  }

  const avgImprPerInr = totalHistImpr / totalHistSpend;
  const avgReachRatio = totalHistReach / totalHistImpr;
  const avgCtrPct = (totalHistClicks / totalHistImpr) * 100;

  const baseImpr = totalBudget * avgImprPerInr;
  const minImpr = Math.round(baseImpr * 0.72);
  const maxImpr = Math.round(baseImpr * 1.25);

  const minReach = Math.round(minImpr * avgReachRatio);
  const maxReach = Math.round(maxImpr * avgReachRatio);

  const minCtr = Math.max(0.5, Number((avgCtrPct * 0.75).toFixed(1)));
  const maxCtr = Number((avgCtrPct * 1.25).toFixed(1));

  const formatCompact = (n: number) =>
    n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);

  const metrics: ExpectedPerformanceEstimate["metrics"] = [];
  if (strategy.goal === "Lead generation" && totalHistLeads > 0) {
    const avgLeadsPerInr = totalHistLeads / totalHistSpend;
    const minLeads = Math.max(1, Math.round(totalBudget * avgLeadsPerInr * 0.72));
    const maxLeads = Math.max(minLeads + 2, Math.round(totalBudget * avgLeadsPerInr * 1.28));
    const minCpl = Math.round(totalBudget / maxLeads);
    const maxCpl = Math.round(totalBudget / minLeads);
    metrics.push({
      key: "leads",
      label: "Leads",
      rangeText: `${minLeads} – ${maxLeads}`,
    });
    metrics.push({
      key: "cpl",
      label: "Cost / Lead",
      rangeText: `₹${minCpl.toLocaleString("en-IN")}–₹${maxCpl.toLocaleString("en-IN")}`,
    });
  } else {
    metrics.push({
      key: "impressions",
      label: "Impressions",
      rangeText: `${formatCompact(minImpr)} – ${formatCompact(maxImpr)}`,
    });
  }

  metrics.push({
    key: "reach",
    label: "Reach",
    rangeText: `${formatCompact(minReach)} – ${formatCompact(maxReach)}`,
  });

  metrics.push({
    key: "ctr",
    label: "CTR",
    rangeText: `${minCtr.toFixed(1)}% – ${maxCtr.toFixed(1)}%`,
  });

  return {
    available: true,
    metrics: metrics.slice(0, 3),
    dataSource: `Documented forecast from ${sampleSet.length} historical ADVISTA Meta campaign${sampleSet.length > 1 ? "s" : ""}`,
    assumptions: `Scaled linearly from observed Meta CPM/CTR across a ₹${totalBudget.toLocaleString("en-IN")} commitment over ${budgetSchedule.durationDays} days.`,
    limitations:
      objectiveMatched.length === 0
        ? "Confidence: Low-Moderate (cross-objective historical benchmark used)."
        : "Confidence: Moderate (assumes stable local auction competition).",
    qualitativeRecommendations,
    disclaimer: PERFORMANCE_DISCLAIMER,
  };
}

export function evaluatePreLaunchValidations(params: {
  strategy: AiStrategyRecord;
  user: Pick<UserAccount, "id" | "email">;
  walletSummary: ReconciledWalletSummary;
}): {
  validations: PreLaunchValidationItem[];
  blockingErrors: PreLaunchValidationItem[];
  warnings: PreLaunchValidationItem[];
  readinessStatus: StrategyReadinessStatus;
  canLaunchDraftToBuilder: boolean;
  canConfirmLiveMetaSubmission: boolean;
} {
  const { strategy, user, walletSummary } = params;
  const struct = strategy.structuredStrategy;
  const audience = buildDefaultAudienceLeadConfig(strategy);
  const budget = buildDefaultBudgetSchedule(strategy);
  const launch = getStrategyLaunchState(strategy);
  const walletCheck = computeWalletCheckSummary(walletSummary, budget);
  const connected = getConnectedAccounts(user.id).filter(
    (a) => a.status === "connected"
  );
  const metaCaps = getMetaAdAccountCapabilities();

  const assets = Array.isArray(strategy.creativeAssets)
    ? strategy.creativeAssets
    : [];
  const selectedAsset = assets.find(
    (a) => a.id === strategy.creativeStudio?.selectedAssetId && a.status === "ready"
  );

  const fbConn = connected.find((c) => c.channel === "facebook");
  const igConn = connected.find((c) => c.channel === "instagram");
  const waConn = connected.find((c) => c.channel === "whatsapp");

  const hasFbLeadPerms = Boolean(
    fbConn?.permissions?.some(
      (p) => p === "leads_retrieval" || p === "pages_manage_ads"
    )
  );

  const usesIgManual =
    audience.placementMode === "manual" &&
    audience.manualPlacements.some((p) => p.startsWith("instagram_"));

  const validations: PreLaunchValidationItem[] = [];

  // 1. Campaign objective
  validations.push({
    key: "objective",
    label: "Campaign objective",
    severity: "error",
    passed: Boolean(strategy.goal && struct?.proposedCampaignObjective?.metaObjective),
    message:
      strategy.goal && struct?.proposedCampaignObjective?.metaObjective
        ? `Objective set to ${strategy.goal}.`
        : "Generated campaign objective details are incomplete.",
    fixLabel: "Review Strategy",
    fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}`,
  });

  const isDemo = isDemoAccountUser(user);

  // 2. Meta server & ad account configuration (Demo Mode simulates locally without live Meta credentials)
  validations.push({
    key: "meta_account",
    label: "Meta Marketing API & Ad Account",
    severity: "error",
    passed: isDemo || metaCaps.readyForLiveSubmission,
    message: isDemo
      ? "Demo Mode simulated Meta Ads delivery ready (no live Meta credentials required)."
      : metaCaps.readyForLiveSubmission
      ? "Meta Marketing API token and Ad Account configured."
      : "Live Meta submission requires META_MARKETING_ACCESS_TOKEN and META_AD_ACCOUNT_ID on the server.",
    fixLabel: "Account Settings",
    fixHref: "/settings/connections",
  });

  // 3. Facebook Page & permissions
  const needsLeadPerms = audience.selectedDestination === "Instant Form";
  const fbPassed = Boolean(fbConn) && (!needsLeadPerms || hasFbLeadPerms);
  validations.push({
    key: "facebook_page",
    label: "Facebook Page connection",
    severity: "error",
    passed: fbPassed,
    message: fbPassed
      ? `Connected Page: ${fbConn?.accountName}`
      : !fbConn
        ? "Connect a Facebook Page before submitting ads to Meta."
        : "Connected Facebook Page is missing Lead Ads (leads_retrieval) permission.",
    fixLabel: "Connect Facebook Page",
    fixHref: "/settings/connections",
  });

  // 4. Instagram identity when Instagram placements selected
  if (usesIgManual) {
    validations.push({
      key: "instagram_identity",
      label: "Instagram account identity",
      severity: "error",
      passed: Boolean(igConn),
      message: igConn
        ? `Connected Instagram: ${igConn.accountName}`
        : "Instagram placements are selected, but no Instagram account is connected.",
      fixLabel: "Connect Instagram",
      fixHref: "/settings/connections",
    });
  }

  // 5. Selected creative
  validations.push({
    key: "creative",
    label: "Selected creative",
    severity: "error",
    passed: Boolean(selectedAsset && selectedAsset.imageUrl),
    message: selectedAsset
      ? `${selectedAsset.conceptNumberLabel} · ${selectedAsset.conceptName} selected.`
      : "Choose or upload an ad image in Step 2.",
    fixLabel: "Select Creative",
    fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}`,
  });

  // 6. Ad copy & CTA
  const primaryCopy = (struct?.primaryAdCopy || "").trim();
  const headlineCopy = (
    struct?.selectedHeadline ||
    struct?.headlineOptions?.[0] ||
    ""
  ).trim();
  const ctaCopy = (
    struct?.selectedCta ||
    struct?.ctaSuggestions?.[0] ||
    ""
  ).trim();
  const copyValid =
    primaryCopy.length >= 10 &&
    primaryCopy.length <= AD_COPY_LIMITS.primaryTextHardMax &&
    headlineCopy.length >= 2 &&
    headlineCopy.length <= AD_COPY_LIMITS.headlineHardMax &&
    Boolean(ctaCopy);
  validations.push({
    key: "ad_copy",
    label: "Ad copy & CTA",
    severity: "error",
    passed: copyValid,
    message: copyValid
      ? "Primary text, headline, and CTA meet Meta format requirements."
      : "Primary text, headline, and CTA must all be filled within supported character limits.",
    fixLabel: "Edit Ad Copy",
    fixAction: "edit_copy",
  });

  // 7. Geographic targeting
  const hasLocs = audience.locations.length > 0;
  const allLocsValidated =
    hasLocs &&
    audience.locations.every((l) => l.validationStatus === "validated");
  validations.push({
    key: "geo_targeting",
    label: "Geographic targeting",
    severity: hasLocs ? "warning" : "error",
    passed: allLocsValidated,
    message: !hasLocs
      ? "At least one geographic target location is required."
      : allLocsValidated
        ? "All target locations carry verified Meta geolocation IDs."
        : "Location targets are saved as pending Meta geolocation lookup until Meta API validation.",
    fixLabel: "Edit Locations",
    fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}?advanced=1`,
  });

  // 8. Audience configuration
  const ageValid =
    audience.ageRange.min >= 18 &&
    audience.ageRange.min <= audience.ageRange.max &&
    audience.ageRange.max <= 65;
  validations.push({
    key: "audience_config",
    label: "Age & gender audience controls",
    severity: "error",
    passed: ageValid,
    message: ageValid
      ? `Age ${audience.ageRange.min}–${audience.ageRange.max} (${audience.gender}).`
      : "Age range must be at least 18 with minimum <= maximum.",
    fixLabel: "Fix Audience",
    fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}?advanced=1`,
  });

  // 9. Placements
  const placementsValid =
    audience.placementMode === "advantage_plus" ||
    audience.manualPlacements.length > 0;
  validations.push({
    key: "placements",
    label: "Placements configuration",
    severity: "error",
    passed: placementsValid,
    message: placementsValid
      ? audience.placementMode === "advantage_plus"
        ? "Advantage+ automatic placements enabled."
        : `${audience.manualPlacements.length} manual placement(s) selected.`
      : "Choose Advantage+ placements or select at least one manual placement.",
    fixLabel: "Edit Placements",
    fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}?advanced=1`,
  });

  // 10. Lead destination + permissions
  let destPassed = true;
  let destMessage = `Destination: ${audience.selectedDestination}`;
  let destFixHref = `/ai-strategies/${encodeURIComponent(strategy.id)}?advanced=1`;

  if (audience.selectedDestination === "WhatsApp" && !waConn) {
    destPassed = false;
    destMessage = "WhatsApp Business account is not connected.";
    destFixHref = "/settings/connections";
  } else if (audience.selectedDestination === "Messenger" && !fbConn) {
    destPassed = false;
    destMessage = "Facebook Page required for Messenger destination.";
    destFixHref = "/settings/connections";
  } else if (audience.selectedDestination === "Instant Form") {
    if (!audience.instantForm.formName.trim() || audience.instantForm.questions.length === 0) {
      destPassed = false;
      destMessage = "Instant Form name and at least one question are required.";
    }
  } else if (audience.selectedDestination === "Website") {
    const urlCheck = validateHttpUrl(audience.website.url, {
      allowEmpty: false,
      fieldLabel: "Website URL",
    });
    if (!urlCheck.valid) {
      destPassed = false;
      destMessage = urlCheck.message || "Valid website landing URL required.";
    }
  }
  validations.push({
    key: "lead_destination",
    label: "Lead destination setup",
    severity: "error",
    passed: destPassed,
    message: destMessage,
    fixLabel: destFixHref.includes("connections") ? "Connect Account" : "Edit Destination",
    fixHref: destFixHref,
  });

  // 11. Privacy policy requirement for Instant Form
  if (audience.selectedDestination === "Instant Form") {
    const privCheck = validateHttpUrl(audience.instantForm.privacyPolicyUrl, {
      allowEmpty: false,
      fieldLabel: "Privacy policy URL",
    });
    validations.push({
      key: "privacy_policy",
      label: "Lead form privacy policy link",
      severity: "error",
      passed: privCheck.valid,
      message: privCheck.valid
        ? "Valid HTTPS/HTTP privacy policy URL attached."
        : "Meta requires a valid privacy policy URL for Instant Forms before campaign launch.",
      fixLabel: "Add Privacy URL",
      fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}?advanced=1`,
    });
  }

  // 12. Conversion tracking check (for Website pixel mode)
  if (
    audience.selectedDestination === "Website" &&
    audience.website.trackingMode === "pixel_conversion"
  ) {
    const hasPixel = Boolean(audience.website.pixelId.trim() || metaCaps.pixelId);
    validations.push({
      key: "conversion_tracking",
      label: "Website conversion tracking",
      severity: "error",
      passed: hasPixel,
      message: hasPixel
        ? `Meta Pixel ID configured (${audience.website.pixelId || metaCaps.pixelId}).`
        : "Pixel conversion optimization selected without a verified Meta Pixel / Dataset ID.",
      fixLabel: "Fix Tracking",
      fixHref: `/ai-strategies/${encodeURIComponent(strategy.id)}?advanced=1`,
    });
  }

  // 13. Budget validation
  const budgetValid =
    budget.totalBudgetInr >= 500 &&
    budget.dailyBudgetInr >= 100 &&
    budget.durationDays >= 1;
  validations.push({
    key: "budget",
    label: "Campaign budget",
    severity: "error",
    passed: budgetValid,
    message: budgetValid
      ? `Total ₹${budget.totalBudgetInr.toLocaleString("en-IN")} (₹${budget.dailyBudgetInr.toLocaleString("en-IN")}/day).`
      : "Total budget must be at least ₹500 and daily budget at least ₹100.",
    fixLabel: "Edit Budget",
    fixAction: "edit_budget",
  });

  // 14. Schedule validation
  const startMs = Date.parse(budget.startDate);
  const endMs = Date.parse(budget.endDate);
  const scheduleValid =
    !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs;
  validations.push({
    key: "schedule",
    label: "Campaign schedule",
    severity: "error",
    passed: scheduleValid,
    message: scheduleValid
      ? `${budget.startDate} to ${budget.endDate} (${budget.durationDays} days).`
      : "End date must be after start date.",
    fixLabel: "Edit Schedule",
    fixAction: "edit_budget",
  });

  // 15. Wallet balance validation
  validations.push({
    key: "wallet_balance",
    label: "Wallet funds check",
    severity: "error",
    passed: walletCheck.sufficient,
    message: walletCheck.message,
    fixLabel: "Add Funds",
    fixAction: "add_funds",
  });

  const blockingErrors = validations.filter((v) => !v.passed && v.severity === "error");
  const warnings = validations.filter((v) => !v.passed && v.severity === "warning");

  let readinessStatus: StrategyReadinessStatus = "Needs Attention";
  if (
    launch.submissionStatus === "submitting_to_meta" ||
    launch.submissionStatus === "reserving_funds" ||
    launch.submissionStatus === "preparing_campaign"
  ) {
    readinessStatus = "Submitting";
  } else if (
    launch.submissionStatus === "submitted" ||
    launch.submissionStatus === "under_platform_review" ||
    launch.submissionStatus === "active"
  ) {
    readinessStatus = "Submitted";
  } else if (
    launch.submissionStatus === "failed" ||
    launch.submissionStatus === "rejected" ||
    launch.submissionStatus === "uncertain_reconcile_required"
  ) {
    readinessStatus = "Failed";
  } else if (strategy.status === "Draft" || !struct) {
    readinessStatus = "Draft";
  } else if (blockingErrors.length === 0) {
    readinessStatus = "Ready for Final Review";
  } else {
    readinessStatus = "Needs Attention";
  }

  // Allow staging a linked campaign draft in Campaign Builder once core strategy & creative exist
  const draftBlockers = blockingErrors.filter(
    (e) => e.key === "objective" || e.key === "creative"
  );

  return {
    validations,
    blockingErrors,
    warnings,
    readinessStatus,
    canLaunchDraftToBuilder: draftBlockers.length === 0 && Boolean(struct),
    canConfirmLiveMetaSubmission:
      blockingErrors.length === 0 &&
      (isDemoAccountUser(user) || metaCaps.readyForLiveSubmission),
  };
}

export function buildReviewScreenState(
  strategy: AiStrategyRecord,
  user: Pick<UserAccount, "id" | "email">
) {
  const walletSummary = computeWalletSummaryForUser(user.id);
  const audienceConfig = buildDefaultAudienceLeadConfig(strategy);
  const budgetSchedule = buildDefaultBudgetSchedule(strategy);
  const launchState = getStrategyLaunchState(strategy);
  const walletCheck = computeWalletCheckSummary(walletSummary, budgetSchedule);
  const expectedPerformance = computeExpectedPerformanceForecast(
    strategy,
    budgetSchedule
  );
  const validationSummary = evaluatePreLaunchValidations({
    strategy,
    user,
    walletSummary,
  });

  const destination =
    strategy.structuredStrategy?.leadGenerationApproach?.recommendedChannel ||
    null;
  const supportedCtas = getSupportedCtasForObjective(strategy.goal, destination);

  return {
    strategy,
    audienceConfig,
    budgetSchedule,
    launchState,
    walletCheck,
    walletSummary,
    expectedPerformance,
    supportedCtas,
    isDemoAccount: isDemoAccountUser(user),
    metaCapabilities: getMetaAdAccountCapabilities(),
    ...validationSummary,
  };
}

export function updateReviewCopyOrBudget(params: {
  strategy: AiStrategyRecord;
  organizationId: string;
  section: "copy" | "budget";
  data: {
    primaryAdCopy?: string;
    selectedHeadline?: string;
    selectedCta?: string;
    budgetType?: "Lifetime" | "Daily";
    totalBudgetInr?: number;
    dailyBudgetInr?: number;
    startDate?: string;
    endDate?: string;
    budgetAllocationApproach?: string;
  };
}):
  | { ok: true; strategy: AiStrategyRecord }
  | { ok: false; status: number; message: string } {
  const { strategy, organizationId, section, data } = params;

  if (section === "copy") {
    const struct = strategy.structuredStrategy;
    if (!struct) {
      return { ok: false, status: 400, message: "Strategy has no structured copy yet." };
    }
    const primary = (data.primaryAdCopy ?? struct.primaryAdCopy).trim();
    const headline = (
      data.selectedHeadline ??
      struct.selectedHeadline ??
      struct.headlineOptions[0] ??
      ""
    ).trim();
    const cta = (
      data.selectedCta ??
      struct.selectedCta ??
      struct.ctaSuggestions[0] ??
      "Learn More"
    ).trim();

    if (primary.length < 10 || primary.length > AD_COPY_LIMITS.primaryTextHardMax) {
      return {
        ok: false,
        status: 400,
        message: `Primary text must be between 10 and ${AD_COPY_LIMITS.primaryTextHardMax} characters.`,
      };
    }
    if (headline.length < 2 || headline.length > AD_COPY_LIMITS.headlineHardMax) {
      return {
        ok: false,
        status: 400,
        message: `Headline must be between 2 and ${AD_COPY_LIMITS.headlineHardMax} characters.`,
      };
    }

    const supported = getSupportedCtasForObjective(
      strategy.goal,
      struct.leadGenerationApproach?.recommendedChannel
    );
    const resolvedCta = supported.includes(cta) ? cta : supported[0];

    const editedSet = new Set<EditableStrategySection>(
      strategy.userEditedSections || []
    );
    editedSet.add("copy");

    const updated = updateStrategyRecord(strategy.id, organizationId, {
      userEditedSections: Array.from(editedSet),
      structuredStrategy: {
        ...struct,
        primaryAdCopy: primary,
        selectedHeadline: headline,
        headlineOptions: [
          headline,
          ...struct.headlineOptions.filter((h) => h !== headline),
        ].slice(0, 6),
        selectedCta: resolvedCta,
        ctaSuggestions: [
          resolvedCta,
          ...struct.ctaSuggestions.filter((c) => c !== resolvedCta),
        ],
      },
    });

    return updated
      ? { ok: true, strategy: updated }
      : { ok: false, status: 404, message: "Strategy not found." };
  }

  // Budget & Schedule update (NEVER deducts wallet funds)
  const currentBudget = buildDefaultBudgetSchedule(strategy);
  const startDate = (data.startDate || currentBudget.startDate).trim();
  const endDate = (data.endDate || currentBudget.endDate).trim();
  const startMs = Date.parse(startDate);
  const endMs = Date.parse(endDate);

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return {
      ok: false,
      status: 400,
      message: "Schedule end date must be after start date.",
    };
  }

  const durationDays = Math.max(
    1,
    Math.round((endMs - startMs) / 86400000)
  );
  const budgetType =
    data.budgetType === "Daily" ? "Daily" : "Lifetime";

  let totalBudgetInr = currentBudget.totalBudgetInr;
  let dailyBudgetInr = currentBudget.dailyBudgetInr;

  if (budgetType === "Daily") {
    dailyBudgetInr = Math.round(
      Number(data.dailyBudgetInr ?? currentBudget.dailyBudgetInr)
    );
    if (!Number.isFinite(dailyBudgetInr) || dailyBudgetInr < 100) {
      return {
        ok: false,
        status: 400,
        message: "Daily budget must be at least ₹100.",
      };
    }
    totalBudgetInr = dailyBudgetInr * durationDays;
  } else {
    totalBudgetInr = Math.round(
      Number(data.totalBudgetInr ?? currentBudget.totalBudgetInr)
    );
    if (!Number.isFinite(totalBudgetInr) || totalBudgetInr < 500) {
      return {
        ok: false,
        status: 400,
        message: "Total campaign budget must be at least ₹500.",
      };
    }
    dailyBudgetInr = Math.max(100, Math.round(totalBudgetInr / durationDays));
  }

  const approach = (
    data.budgetAllocationApproach ?? currentBudget.budgetAllocationApproach
  ).trim() || "Even allocation across selected creatives";

  const nextBudget: StrategyBudgetScheduleConfig = {
    budgetType,
    totalBudgetInr,
    dailyBudgetInr,
    durationDays,
    startDate,
    endDate,
    budgetAllocationApproach: approach,
    updatedAt: new Date().toISOString(),
  };

  const editedSet = new Set<EditableStrategySection>(
    strategy.userEditedSections || []
  );
  editedSet.add("budget");

  const nextStructured = strategy.structuredStrategy
    ? {
        ...strategy.structuredStrategy,
        budgetRecommendations: {
          ...strategy.structuredStrategy.budgetRecommendations,
          // Keep original AI recommendation or store approved split guidance without erasing awareness
          splitGuidance: approach,
        },
      }
    : null;

  const updated = updateStrategyRecord(strategy.id, organizationId, {
    userEditedSections: Array.from(editedSet),
    structuredStrategy: nextStructured,
    budgetSchedule: nextBudget,
  });

  return updated
    ? { ok: true, strategy: updated }
    : { ok: false, status: 404, message: "Strategy not found." };
}

export function prepareOrUpdateLinkedCampaignDraft(params: {
  strategy: AiStrategyRecord;
  organizationId: string;
  userId: string;
}): { campaign: PersistedCampaignRecord; strategy: AiStrategyRecord } {
  const { strategy, organizationId, userId } = params;
  const audience = buildDefaultAudienceLeadConfig(strategy);
  const budget = buildDefaultBudgetSchedule(strategy);
  const launch = getStrategyLaunchState(strategy);
  const struct = strategy.structuredStrategy;

  const existingLinked =
    (launch.linkedCampaignId
      ? findCampaignByStrategyId(strategy.id, organizationId)
      : null) || findCampaignByStrategyId(strategy.id, organizationId);

  const campaignId =
    existingLinked?.id ||
    launch.linkedCampaignId ||
    `cmp_str_${strategy.id.replace(/^str_/, "")}`;

  const primaryLoc = audience.locations[0];
  const locString = primaryLoc?.displayName || strategy.targetLocation.displayName || "India";
  const parts = locString.split(",").map((s) => s.trim());
  const city = primaryLoc?.city || parts[0] || "Bengaluru";
  const state = primaryLoc?.state || parts[1] || "Karnataka";
  const country = primaryLoc?.countryCode || "India";

  const geoValidation = validateAndNormalizeLocationTargeting(
    {
      country: primaryLoc?.countryCode || "IN",
      state,
      city,
      areas: [],
      radiusKm: primaryLoc?.radiusKm || 25,
    },
    "Meta Ads"
  );

  const selectedAsset = strategy.creativeAssets?.find(
    (a) => a.id === strategy.creativeStudio?.selectedAssetId
  );

  const mappedObjective =
    strategy.goal === "Lead generation"
      ? "Generate Leads"
      : strategy.goal === "Traffic"
        ? "Website Traffic"
        : strategy.goal === "Awareness"
          ? "Brand Awareness"
          : "Messages";

  const connectedFb = getConnectedAccounts(userId).find(
    (a) => a.channel === "facebook" && a.status === "connected"
  );
  const connectedIg = getConnectedAccounts(userId).find(
    (a) => a.channel === "instagram" && a.status === "connected"
  );

  const draftRecord: PersistedCampaignRecord = {
    id: campaignId,
    organizationId,
    userId,
    strategyId: strategy.id,
    isDraftOnly: existingLinked ? existingLinked.isDraftOnly ?? true : true,
    name: strategy.title,
    platform: "Meta Ads",
    platformDisplay: "Meta • Facebook & Instagram",
    objective: mappedObjective,
    budget: budget.totalBudgetInr,
    budgetType: budget.budgetType,
    dailyBudget: budget.dailyBudgetInr,
    metaAllocation: budget.totalBudgetInr,
    spent: existingLinked?.spent || 0,
    leads: existingLinked?.leads || 0,
    status: existingLinked?.status || "Paused",
    approvalStatus: existingLinked?.approvalStatus || "In Review",
    managedAccount: connectedFb?.accountName || "Meta Ad Account",
    startDate: budget.startDate,
    endDate: budget.endDate,
    createdAt: existingLinked?.createdAt || new Date().toISOString(),
    audience: {
      country,
      state,
      city,
      locationDisplay: audience.locations
        .map((l) => `${l.displayName}${l.radiusSupported ? ` (+${l.radiusKm} km)` : ""}`)
        .join(", "),
      radius: primaryLoc?.radiusSupported ? `${primaryLoc.radiusKm} km` : undefined,
      location: geoValidation.valid ? geoValidation.normalized : undefined,
      metaGeoLocations: geoValidation.valid ? geoValidation.metaGeoLocations : undefined,
      ageMin: audience.ageRange.min,
      ageMax: audience.ageRange.max,
      gender:
        audience.gender === "Men"
          ? "Male"
          : audience.gender === "Women"
            ? "Female"
            : "All",
      interests: audience.audienceSuggestions.map((s) => s.label),
      placementsDisplay:
        audience.placementMode === "advantage_plus"
          ? "Advantage+ placements"
          : audience.manualPlacements.join(", "),
    },
    creative: {
      headline:
        struct?.selectedHeadline ||
        struct?.headlineOptions?.[0] ||
        strategy.title,
      body: struct?.primaryAdCopy || strategy.businessDescription,
      callToAction:
        struct?.selectedCta || struct?.ctaSuggestions?.[0] || "Get Quote",
      destinationUrl:
        audience.selectedDestination === "Website"
          ? audience.website.url || "https://advista.ai"
          : "https://fb.me/lead-form",
      placement:
        strategy.creativeStudio?.placement || "Facebook & Instagram Feed",
      brandName: connectedFb?.accountName || strategy.title,
      pageName: connectedFb?.accountName,
      socialHandle: connectedIg?.accountName,
      imageUrl: selectedAsset?.imageUrl || undefined,
    },
    metrics: existingLinked?.metrics || {
      impressions: 0,
      reach: 0,
      clicks: 0,
      ctr: 0,
      cpc: 0,
      spend: 0,
      leads: 0,
      costPerLead: 0,
    },
    activities: [
      ...(existingLinked?.activities || []),
      {
        id: `act_${Date.now()}`,
        event: "Campaign draft synced from AI Strategy",
        timestamp: new Date().toISOString(),
        status: "info",
        details: `Linked to strategy ${strategy.id} (${audience.selectedDestination}, ₹${budget.totalBudgetInr.toLocaleString("en-IN")}).`,
      },
    ],
  };

  const savedCampaign = createCampaignRecord(draftRecord);
  const updatedStrategy =
    updateStrategyRecord(strategy.id, organizationId, {
      launchState: {
        ...launch,
        linkedCampaignId: savedCampaign.id,
        updatedAt: new Date().toISOString(),
      },
    }) || strategy;

  return { campaign: savedCampaign, strategy: updatedStrategy };
}

export async function executeConfirmedMetaCampaignLaunch(params: {
  strategy: AiStrategyRecord;
  organizationId: string;
  user: UserAccount;
  idempotencyKey?: string;
}): Promise<
  | {
      ok: true;
      duplicate: boolean;
      strategy: AiStrategyRecord;
      campaign: PersistedCampaignRecord;
      submissionStatus: LaunchSubmissionStatus;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      strategy: AiStrategyRecord;
    }
> {
  const { organizationId, user } = params;
  // Re-read the latest persisted record: the caller may hold a copy loaded before
  // an await, so a concurrent launch would otherwise miss the in-flight state.
  // Everything from here to the wallet reservation runs synchronously.
  const strategy =
    getStrategyForOrganization(params.strategy.id, organizationId) ||
    params.strategy;
  const isDemo = isDemoAccountUser(user);

  const existingLaunch = getStrategyLaunchState(strategy);
  const reqIdempotency =
    params.idempotencyKey ||
    existingLaunch.submissionIdempotencyKey ||
    `sub_${strategy.id}`;

  // Idempotency guard: if already submitted cleanly, never double-reserve or duplicate Meta calls
  if (
    (existingLaunch.metaCampaignId || existingLaunch.walletReservationTxId) &&
    (existingLaunch.submissionStatus === "submitted" ||
      existingLaunch.submissionStatus === "under_platform_review" ||
      existingLaunch.submissionStatus === "active")
  ) {
    const linked =
      (existingLaunch.linkedCampaignId
        ? findCampaignByStrategyId(strategy.id, organizationId)
        : null) || prepareOrUpdateLinkedCampaignDraft({ strategy, organizationId, userId: user.id }).campaign;
    return {
      ok: true,
      duplicate: true,
      strategy,
      campaign: linked,
      submissionStatus: existingLaunch.submissionStatus,
    };
  }

  // In-flight guard: a submission for this strategy is already reserving funds or
  // talking to Meta. Refuse a concurrent request instead of risking a second
  // reservation. The lock expires so a crashed attempt cannot block forever.
  const IN_FLIGHT_LOCK_MS = 2 * 60 * 1000;
  const inFlight =
    existingLaunch.submissionStatus === "preparing_campaign" ||
    existingLaunch.submissionStatus === "reserving_funds" ||
    existingLaunch.submissionStatus === "submitting_to_meta";
  const lockAgeMs = Date.now() - Date.parse(existingLaunch.updatedAt || "");
  if (inFlight && Number.isFinite(lockAgeMs) && lockAgeMs < IN_FLIGHT_LOCK_MS) {
    return {
      ok: false,
      status: 409,
      code: "SUBMISSION_IN_PROGRESS",
      message:
        "This campaign is already being launched. Please wait a moment and refresh.",
      strategy,
    };
  }

  if (existingLaunch.submissionStatus === "uncertain_reconcile_required") {
    return {
      ok: false,
      status: 409,
      code: "RECONCILIATION_REQUIRED",
      message:
        "A prior Meta submission attempt had an uncertain network response. Reconcile the existing reservation with Meta before retrying.",
      strategy,
    };
  }

  // Re-evaluate all pre-launch rules server-side
  const walletSummary = computeWalletSummaryForUser(user.id);
  const validation = evaluatePreLaunchValidations({
    strategy,
    user,
    walletSummary,
  });

  if (validation.blockingErrors.length > 0) {
    return {
      ok: false,
      status: 400,
      code: "PRELAUNCH_VALIDATION_FAILED",
      message: validation.blockingErrors[0].message,
      strategy,
    };
  }

  // Stage 1: Prepare / update linked Campaign Draft
  const { campaign, strategy: draftedStrategy } =
    prepareOrUpdateLinkedCampaignDraft({
      strategy,
      organizationId,
      userId: user.id,
    });

  const budget = buildDefaultBudgetSchedule(draftedStrategy);
  const reservePaise = Math.round(budget.totalBudgetInr * 100);
  const reserveKey = `resv_${campaign.id}_${reqIdempotency}`;

  updateStrategyRecord(strategy.id, organizationId, {
    launchState: {
      ...getStrategyLaunchState(draftedStrategy),
      linkedCampaignId: campaign.id,
      submissionIdempotencyKey: reqIdempotency,
      submissionStatus: "reserving_funds",
      lastError: null,
      updatedAt: new Date().toISOString(),
    },
  });

  // Stage 2: Atomic wallet reservation via existing walletStore
  const reserveResult = reserveCampaignFunds(user.id, {
    campaignId: campaign.id,
    campaignName: campaign.name,
    amountPaise: reservePaise,
    idempotencyKey: reserveKey,
  });

  if (!reserveResult.success) {
    const failedStrategy =
      updateStrategyRecord(strategy.id, organizationId, {
        launchState: {
          ...getStrategyLaunchState(draftedStrategy),
          linkedCampaignId: campaign.id,
          submissionStatus: "failed",
          lastError: reserveResult.message,
          updatedAt: new Date().toISOString(),
        },
      }) || draftedStrategy;

    return {
      ok: false,
      status: 400,
      code: reserveResult.code,
      message: reserveResult.message,
      strategy: failedStrategy,
    };
  }

  // Stage 3: Demo Mode simulated launch vs Live Meta Marketing API launch
  if (isDemo) {
    const nowIso = new Date().toISOString();
    const demoMetaCampaignId = `demo_meta_cmp_${Date.now()}`;
    const updatedCampaign =
      updateCampaignRecord(
        campaign.id,
        {
          isDraftOnly: false,
          status: "Active",
          approvalStatus: "Approved",
          managedAccount: "Demo Account",
          metaCampaignId: demoMetaCampaignId,
          walletReservationTxId: reserveResult.transaction.id,
          submissionIdempotencyKey: reqIdempotency,
          activities: [
            {
              id: `act_demo_launch_${Date.now()}`,
              event: "[DEMO] Campaign launched & budget reserved",
              timestamp: "Just now",
              status: "success",
              details: `Reserved ₹${budget.totalBudgetInr.toLocaleString("en-IN")} in Demo Wallet and activated local simulation.`,
            },
            ...(campaign.activities || []),
          ],
        },
        organizationId
      ) || campaign;

    const completedStrategy =
      updateStrategyRecord(strategy.id, organizationId, {
        status: "Generated",
        launchState: {
          linkedCampaignId: updatedCampaign.id,
          submissionIdempotencyKey: reqIdempotency,
          metaCampaignId: demoMetaCampaignId,
          metaAdSetId: null,
          metaAdId: null,
          walletReservationTxId: reserveResult.transaction.id,
          reservedAmountPaise: reservePaise,
          submissionStatus: "active",
          submittedAt: nowIso,
          lastError: null,
          updatedAt: nowIso,
        },
      }) || draftedStrategy;

    createNotification(user.id, {
      title: `[DEMO] Campaign "${updatedCampaign.name}" Launched`,
      message: `₹${budget.totalBudgetInr.toLocaleString("en-IN")} reserved in Demo Wallet. Active for simulated delivery & lead capture.`,
      type: "campaign",
      targetUrl: `/campaigns/${updatedCampaign.id}`,
      preferenceKey: "campaignSubmitted",
    });

    return {
      ok: true,
      duplicate: false,
      strategy: completedStrategy,
      campaign: updatedCampaign,
      submissionStatus: "active",
    };
  }

  // Stage 3 (Live): Submit to Meta Marketing API (server-side credentials only)
  updateStrategyRecord(strategy.id, organizationId, {
    launchState: {
      ...getStrategyLaunchState(draftedStrategy),
      linkedCampaignId: campaign.id,
      submissionIdempotencyKey: reqIdempotency,
      walletReservationTxId: reserveResult.transaction.id,
      reservedAmountPaise: reservePaise,
      submissionStatus: "submitting_to_meta",
      lastError: null,
      updatedAt: new Date().toISOString(),
    },
  });

  const accessToken =
    process.env.META_MARKETING_ACCESS_TOKEN?.trim() ||
    process.env.META_AD_ACCESS_TOKEN?.trim() ||
    "";
  const rawAccountId = process.env.META_AD_ACCOUNT_ID?.trim() || "";
  const adAccountPath = rawAccountId.startsWith("act_")
    ? rawAccountId
    : `act_${rawAccountId}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const metaObjective =
      strategy.structuredStrategy?.proposedCampaignObjective?.metaObjective ||
      "OUTCOME_LEADS";

    const paramsBody = new URLSearchParams({
      name: campaign.name,
      objective: metaObjective,
      status: "PAUSED",
      special_ad_categories: JSON.stringify([]),
      access_token: accessToken,
    });

    const metaRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(adAccountPath)}/campaigns`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: paramsBody.toString(),
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!metaRes.ok) {
      const errJson = (await metaRes.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      const metaErrMsg =
        errJson?.error?.message || `Meta API returned HTTP ${metaRes.status}.`;

      if (metaRes.status >= 400 && metaRes.status < 500) {
        // Definite pre-commit rejection: safely release reserved funds
        releaseCampaignFunds(user.id, {
          campaignId: campaign.id,
          campaignName: campaign.name,
          amountPaise: reservePaise,
          idempotencyKey: `rel_${reserveKey}`,
        });
        const failedStrat =
          updateStrategyRecord(strategy.id, organizationId, {
            launchState: {
              ...getStrategyLaunchState(draftedStrategy),
              linkedCampaignId: campaign.id,
              submissionIdempotencyKey: reqIdempotency,
              walletReservationTxId: null,
              reservedAmountPaise: 0,
              submissionStatus: "failed",
              lastError: metaErrMsg,
              updatedAt: new Date().toISOString(),
            },
          }) || draftedStrategy;

        return {
          ok: false,
          status: 400,
          code: "META_SUBMISSION_REJECTED",
          message: metaErrMsg,
          strategy: failedStrat,
        };
      }

      // 5xx ambiguous response -> preserve hold until Meta reconciliation
      const uncertainStrat =
        updateStrategyRecord(strategy.id, organizationId, {
          launchState: {
            ...getStrategyLaunchState(draftedStrategy),
            linkedCampaignId: campaign.id,
            submissionIdempotencyKey: reqIdempotency,
            walletReservationTxId: reserveResult.transaction.id,
            reservedAmountPaise: reservePaise,
            submissionStatus: "uncertain_reconcile_required",
            lastError: `Uncertain Meta response (${metaRes.status}). Reservation retained pending reconciliation.`,
            updatedAt: new Date().toISOString(),
          },
        }) || draftedStrategy;

      return {
        ok: false,
        status: 502,
        code: "META_SUBMISSION_UNCERTAIN",
        message:
          "Meta returned an ambiguous server response. Your wallet hold is safely retained pending reconciliation.",
        strategy: uncertainStrat,
      };
    }

    const metaJson = (await metaRes.json()) as { id?: string };
    const metaCampaignId = metaJson?.id ? String(metaJson.id) : null;
    if (!metaCampaignId) {
      const uncertainStrat =
        updateStrategyRecord(strategy.id, organizationId, {
          launchState: {
            ...getStrategyLaunchState(draftedStrategy),
            linkedCampaignId: campaign.id,
            submissionIdempotencyKey: reqIdempotency,
            walletReservationTxId: reserveResult.transaction.id,
            reservedAmountPaise: reservePaise,
            submissionStatus: "uncertain_reconcile_required",
            lastError: "Meta did not confirm campaign ID in response.",
            updatedAt: new Date().toISOString(),
          },
        }) || draftedStrategy;
      return {
        ok: false,
        status: 502,
        code: "META_ID_MISSING",
        message: "Meta response did not return a campaign identifier. Reconcile before retrying.",
        strategy: uncertainStrat,
      };
    }

    const nowIso = new Date().toISOString();
    const updatedCampaign =
      updateCampaignRecord(
        campaign.id,
        {
          isDraftOnly: false,
          status: "Under Review",
          approvalStatus: "Submitted",
          metaCampaignId,
          walletReservationTxId: reserveResult.transaction.id,
          submissionIdempotencyKey: reqIdempotency,
        },
        organizationId
      ) || campaign;

    const completedStrategy =
      updateStrategyRecord(strategy.id, organizationId, {
        launchState: {
          linkedCampaignId: updatedCampaign.id,
          submissionIdempotencyKey: reqIdempotency,
          metaCampaignId,
          metaAdSetId: null,
          metaAdId: null,
          walletReservationTxId: reserveResult.transaction.id,
          reservedAmountPaise: reservePaise,
          submissionStatus: "under_platform_review",
          submittedAt: nowIso,
          lastError: null,
          updatedAt: nowIso,
        },
      }) || draftedStrategy;

    return {
      ok: true,
      duplicate: false,
      strategy: completedStrategy,
      campaign: updatedCampaign,
      submissionStatus: "under_platform_review",
    };
  } catch (err) {
    clearTimeout(timeout);
    const isAbort = err instanceof Error && err.name === "AbortError";
    const uncertainStrat =
      updateStrategyRecord(strategy.id, organizationId, {
        launchState: {
          ...getStrategyLaunchState(draftedStrategy),
          linkedCampaignId: campaign.id,
          submissionIdempotencyKey: reqIdempotency,
          walletReservationTxId: reserveResult.transaction.id,
          reservedAmountPaise: reservePaise,
          submissionStatus: "uncertain_reconcile_required",
          lastError: isAbort
            ? "Meta API request timed out; verify campaign state before releasing hold."
            : "Network error communicating with Meta Marketing API.",
          updatedAt: new Date().toISOString(),
        },
      }) || draftedStrategy;

    return {
      ok: false,
      status: 502,
      code: "META_SUBMISSION_UNCERTAIN",
      message:
        "Submission outcome with Meta could not be confirmed. Funds remain safely held pending reconciliation.",
      strategy: uncertainStrat,
    };
  }
}
