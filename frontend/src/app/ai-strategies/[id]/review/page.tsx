"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Wallet as WalletIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  AddFundsCheckoutModal,
  type GatewayStatusInfo,
} from "@/components/wallet/AddFundsCheckoutModal";
import { ReviewLaunchModal } from "@/components/ai-strategies/ReviewLaunchModal";
import { SmartCampaignSteps } from "@/components/ai-strategies/SmartCampaignSteps";
import { AdPreviewCard } from "@/components/ai-strategies/AdPreviewCard";
import { isLaunchedSubmissionStatus } from "@/lib/smartCampaignRules";
import type {
  ExpectedPerformanceEstimate,
  PreLaunchValidationItem,
  StrategyReadinessStatus,
  WalletCheckSummary,
} from "@/lib/strategyReviewService";
import type {
  AiStrategyRecord,
  AudienceLeadDestination,
  StrategyAudienceLeadConfig,
  StrategyBudgetScheduleConfig,
  StrategyLaunchLifecycle,
  StrategyPrimaryGoal,
} from "@/lib/strategiesStore";

interface ReviewPayloadResponse {
  success: boolean;
  strategy: AiStrategyRecord;
  audienceConfig: StrategyAudienceLeadConfig;
  budgetSchedule: StrategyBudgetScheduleConfig;
  launchState: StrategyLaunchLifecycle;
  walletCheck: WalletCheckSummary;
  expectedPerformance: ExpectedPerformanceEstimate;
  supportedCtas: string[];
  isDemoAccount: boolean;
  readinessStatus: StrategyReadinessStatus;
  validations: PreLaunchValidationItem[];
  blockingErrors: PreLaunchValidationItem[];
  warnings: PreLaunchValidationItem[];
  canLaunchDraftToBuilder: boolean;
  canConfirmLiveMetaSubmission: boolean;
}

const GOAL_LABEL: Record<StrategyPrimaryGoal, string> = {
  "Lead generation": "Get more enquiries",
  Traffic: "Get website visits",
  Engagement: "Get more engagement",
  Awareness: "Get known locally",
};

const DESTINATION_LABEL: Record<AudienceLeadDestination, string> = {
  "Instant Form": "Facebook lead form",
  WhatsApp: "WhatsApp chat",
  Messenger: "Messenger chat",
  Website: "Your website",
};

/** Validation keys that the client can complete inline on this screen. */
type InlineFixKind = "privacy_url" | "website_url" | "add_funds" | "connect" | "step2";

function classifyFix(
  item: PreLaunchValidationItem,
  audience: StrategyAudienceLeadConfig
): InlineFixKind {
  if (item.key === "wallet_balance") return "add_funds";
  if (item.key === "privacy_policy") return "privacy_url";
  if (item.key === "lead_destination" && audience.selectedDestination === "Website") {
    return "website_url";
  }
  if (item.fixHref === "/settings/connections") return "connect";
  return "step2";
}

function formatDate(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function AiCampaignReviewLaunchPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <main className="page-container">
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 flex items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
              <span className="text-sm text-[#687184]">Loading your campaign review...</span>
            </div>
          </main>
        }
      >
        <ReviewLaunchInner />
      </Suspense>
    </AppShell>
  );
}

function ReviewLaunchInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const strategyId = params?.id || "";

  const [reviewData, setReviewData] = useState<ReviewPayloadResponse | null>(null);
  const [gateway, setGateway] = useState<GatewayStatusInfo | null>(null);
  const [walletLimits, setWalletLimits] = useState({ minTopUpPaise: 50000, maxTopUpPaise: 50000000 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [privacyUrlInput, setPrivacyUrlInput] = useState("");
  const [websiteUrlInput, setWebsiteUrlInput] = useState("");
  const [savingFix, setSavingFix] = useState<InlineFixKind | null>(null);
  const [fixError, setFixError] = useState<string | null>(null);

  const [showAddFundsModal, setShowAddFundsModal] = useState(false);
  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreparingDraft, setIsPreparingDraft] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  const step2Href = `/ai-strategies/${encodeURIComponent(strategyId)}`;

  const loadReview = useCallback(async () => {
    if (!strategyId) return;
    try {
      const [revRes, walRes] = await Promise.all([
        fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/review`, { cache: "no-store" }),
        fetch("/api/v1/wallet", { cache: "no-store" }),
      ]);
      if (revRes.status === 401) {
        window.location.replace(`/login?redirect=/ai-strategies/${encodeURIComponent(strategyId)}/review`);
        return;
      }
      const revJson = (await revRes.json().catch(() => ({}))) as ReviewPayloadResponse & {
        error?: { message?: string };
      };
      if (!revRes.ok || !revJson.success) {
        setLoadError(revJson?.error?.message || "Unable to load your campaign review.");
        return;
      }
      setLoadError(null);
      setReviewData(revJson);
      setPrivacyUrlInput(revJson.audienceConfig.instantForm.privacyPolicyUrl || "");
      setWebsiteUrlInput(revJson.audienceConfig.website.url || "");

      if (walRes.ok) {
        const walJson = await walRes.json().catch(() => ({}));
        if (walJson?.gateway) setGateway(walJson.gateway);
        if (walJson?.limits) {
          setWalletLimits({
            minTopUpPaise: walJson.limits.minTopUpPaise || 50000,
            maxTopUpPaise: walJson.limits.maxTopUpPaise || 50000000,
          });
        }
      }
    } catch {
      setLoadError("Network error while loading your campaign review.");
    } finally {
      setIsLoading(false);
    }
  }, [strategyId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadReview();
  }, [loadReview]);

  /** Saves a single missing lead-destination detail without re-entering the rest. */
  const saveDestinationFix = async (kind: "privacy_url" | "website_url") => {
    if (!reviewData || savingFix) return;
    setSavingFix(kind);
    setFixError(null);
    const audience = reviewData.audienceConfig;
    const nextConfig: StrategyAudienceLeadConfig =
      kind === "privacy_url"
        ? { ...audience, instantForm: { ...audience.instantForm, privacyPolicyUrl: privacyUrlInput.trim() } }
        : { ...audience, website: { ...audience.website, url: websiteUrlInput.trim() } };
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/audience`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...nextConfig, enforceSubmissionRules: false }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFixError(json?.error?.message || "Please check the link and try again.");
        return;
      }
      await loadReview();
    } catch {
      setFixError("Network error while saving. Please try again.");
    } finally {
      setSavingFix(null);
    }
  };

  const openLaunchConfirmation = () => {
    if (!reviewData) return;
    const launch = reviewData.launchState;
    // Reuse the same key for retries of one attempt; use a fresh key only after a
    // definite failure so a released reservation is never treated as reused.
    const needsFreshKey = launch.submissionStatus === "failed" || launch.submissionStatus === "rejected";
    idempotencyKeyRef.current = needsFreshKey
      ? `sub_${strategyId}_${Date.now()}`
      : launch.submissionIdempotencyKey || `sub_${strategyId}`;
    setLaunchError(null);
    setShowLaunchModal(true);
  };

  const handleConfirmLaunch = async () => {
    if (!reviewData || isSubmitting) return;
    setIsSubmitting(true);
    setLaunchError(null);
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "confirm_submit",
          idempotencyKey: idempotencyKeyRef.current || `sub_${strategyId}`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (json?.strategy) setReviewData(json);
      if (!res.ok || !json.success) {
        setLaunchError(json?.error?.message || "Your campaign could not be launched. Please try again.");
        return;
      }
      setShowLaunchModal(false);
      window.dispatchEvent(new Event("advista_notifications_updated"));
      setSuccessMessage(
        json.duplicate
          ? "This campaign was already launched. No additional funds were reserved."
          : reviewData.isDemoAccount
            ? "Your demo campaign is live in simulation, and the budget is reserved in your Demo Wallet."
            : "Your campaign was submitted to Meta for review and the budget is reserved in your wallet."
      );
    } catch {
      setLaunchError("Network error while launching. Please check your campaign status before retrying.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenInCampaignBuilder = async () => {
    if (isPreparingDraft) return;
    setIsPreparingDraft(true);
    setLaunchError(null);
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "prepare_draft" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setLaunchError(json?.error?.message || "Unable to open this campaign in Campaign Builder.");
        return;
      }
      router.push(`/campaign-builder?strategyId=${encodeURIComponent(strategyId)}&step=6`);
    } catch {
      setLaunchError("Network error while opening Campaign Builder.");
    } finally {
      setIsPreparingDraft(false);
    }
  };

  const strategy = reviewData?.strategy;
  const audience = reviewData?.audienceConfig;
  const budget = reviewData?.budgetSchedule;
  const walletCheck = reviewData?.walletCheck;
  const launch = reviewData?.launchState;
  const struct = strategy?.structuredStrategy;
  const launched = isLaunchedSubmissionStatus(launch?.submissionStatus);
  const launchInFlight =
    launch?.submissionStatus === "preparing_campaign" ||
    launch?.submissionStatus === "reserving_funds" ||
    launch?.submissionStatus === "submitting_to_meta";

  const selectedAsset = useMemo(() => {
    const assets = Array.isArray(strategy?.creativeAssets) ? strategy.creativeAssets : [];
    return assets.find((a) => a.id === strategy?.creativeStudio?.selectedAssetId && a.status === "ready") || null;
  }, [strategy]);

  if (isLoading) {
    return (
      <main className="page-container">
        <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
          <span className="text-sm text-[#687184]">Loading your campaign review...</span>
        </div>
      </main>
    );
  }

  if (loadError || !reviewData || !strategy || !audience || !budget || !walletCheck || !launch) {
    return (
      <main className="page-container">
        <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] text-center space-y-3">
          <p className="text-sm font-semibold text-[#DC3545]">{loadError || "Unable to load your campaign review."}</p>
          <Link
            href="/ai-strategies"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-[12px] bg-[#0867E8] text-white text-sm font-semibold"
          >
            Back to AI Smart Campaigns
          </Link>
        </div>
      </main>
    );
  }

  const blockingErrors = reviewData.blockingErrors;
  const primaryLocation = audience.locations[0];
  const locationSummary =
    audience.locations
      .map((l) => `${l.displayName}${l.radiusSupported ? ` + ${l.radiusKm} km` : ""}`)
      .join("; ") || strategy.targetLocation.displayName;
  const audienceSummary = [
    `Ages ${audience.ageRange.min}–${audience.ageRange.max}`,
    audience.gender === "All" ? "all genders" : audience.gender.toLowerCase(),
    audience.audienceSuggestions.length > 0
      ? `interested in ${audience.audienceSuggestions.slice(0, 3).map((s) => s.label).join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");

  const summaryRows: Array<{ label: string; value: React.ReactNode }> = [
    { label: "Campaign name", value: strategy.title },
    { label: "Advertising objective", value: GOAL_LABEL[strategy.goal] || strategy.goal },
    { label: "Platform", value: "Facebook & Instagram (Meta)" },
    { label: "Target location", value: locationSummary },
    { label: "Audience", value: audienceSummary },
    { label: "Lead destination", value: DESTINATION_LABEL[audience.selectedDestination] },
    {
      label: "Duration",
      value: `${budget.durationDays} days (${formatDate(budget.startDate)} – ${formatDate(budget.endDate)})`,
    },
    {
      label: "Budget",
      value: `₹${budget.totalBudgetInr.toLocaleString("en-IN")} total · about ₹${budget.dailyBudgetInr.toLocaleString("en-IN")}/day`,
    },
  ];

  return (
    <main className="page-container space-y-6">
      <header className="space-y-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#687184]">
          <Link href="/ai-strategies" className="text-[#0867E8] hover:underline">
            AI Smart Campaigns
          </Link>
          <span>/</span>
          <Link href={step2Href} className="text-[#0867E8] hover:underline truncate max-w-[220px]">
            {strategy.title}
          </Link>
          <span>/</span>
          <span>Review &amp; Launch</span>
        </nav>
        <div>
          <h1 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-[#0B1A3E]">
            {launched ? "Your campaign is launched" : "Review & launch"}
          </h1>
          <p className="text-sm text-[#687184] mt-1">
            {launched
              ? "Track results and get AI recommendations from the Performance Advisor."
              : "Check the details below, then launch your ad."}
          </p>
        </div>
        <SmartCampaignSteps current={3} strategyId={strategy.id} />
      </header>

      {reviewData.isDemoAccount && (
        <div className="rounded-[14px] border border-[#0867E8]/25 bg-[#E9F2FF] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#0B1A3E]">
          <ShieldAlert className="w-4 h-4 text-[#0867E8] shrink-0" />
          <span>
            <strong className="font-semibold text-[#0867E8]">Demo mode:</strong> launching reserves funds in your Demo
            Wallet and runs a simulated campaign. No real ads are published and no real money moves.
          </span>
        </div>
      )}

      {/* LAUNCHED STATE */}
      {(launched || launch.submissionStatus !== "not_started") && (
        <section
          className={`rounded-[14px] border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            launched
              ? "bg-[#E4F7EC] border-[#16865C]/25"
              : launch.submissionStatus === "failed" ||
                  launch.submissionStatus === "rejected" ||
                  launch.submissionStatus === "uncertain_reconcile_required"
                ? "bg-[#FDEBEC] border-[#DC3545]/25"
                : "bg-[#E9F2FF] border-[#0867E8]/25"
          }`}
        >
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0B1A3E] flex items-center gap-2">
              {launched ? (
                <CheckCircle2 className="w-4 h-4 text-[#16865C]" />
              ) : launchInFlight ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#DC3545]" />
              )}
              <span>
                {launched
                  ? launch.submissionStatus === "active"
                    ? "Live"
                    : "Submitted — waiting for Meta review"
                  : launchInFlight
                    ? "Launch in progress"
                    : launch.submissionStatus === "uncertain_reconcile_required"
                      ? "Launch status needs checking"
                      : "Launch did not complete"}
              </span>
            </p>
            {successMessage && <p className="text-xs text-[#16865C]">{successMessage}</p>}
            {launch.lastError && !launched && <p className="text-xs text-[#DC3545]">{launch.lastError}</p>}
          </div>
          {launch.linkedCampaignId && launched && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/campaigns/${encodeURIComponent(launch.linkedCampaignId)}`}
                className="px-3.5 py-2 rounded-[10px] border border-[#D9E2EF] bg-white hover:bg-[#F5F6FC] text-xs font-semibold text-[#0B1A3E]"
              >
                View Campaign
              </Link>
              <Link
                href={`/ai-strategies/${encodeURIComponent(strategy.id)}/performance`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#0867E8] text-white text-xs font-semibold"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Open AI Performance Advisor</span>
              </Link>
            </div>
          )}
        </section>
      )}

      {/* MISSING MANDATORY INFORMATION ONLY */}
      {!launched && blockingErrors.length > 0 && (
        <section
          aria-labelledby="needs-attention-heading"
          className="bg-white border border-[#B7791F]/30 rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-[#B7791F] shrink-0 mt-0.5" />
            <div>
              <h2 id="needs-attention-heading" className="text-base font-bold text-[#0B1A3E]">
                {blockingErrors.length === 1 ? "One thing is needed" : `${blockingErrors.length} things are needed`}{" "}
                before launch
              </h2>
              <p className="text-xs text-[#687184] mt-0.5">Everything else is ready.</p>
            </div>
          </div>

          {fixError && (
            <p role="alert" className="text-xs font-medium text-[#DC3545]">
              {fixError}
            </p>
          )}

          <ul className="space-y-3">
            {blockingErrors.map((item) => {
              const kind = classifyFix(item, audience);
              return (
                <li key={item.key} className="rounded-[14px] border border-[#E3E8F2] bg-[#F5F6FC]/60 p-4 space-y-2.5">
                  <div>
                    <p className="text-sm font-semibold text-[#0B1A3E]">{item.label}</p>
                    <p className="text-xs text-[#687184] mt-0.5">{item.message}</p>
                  </div>

                  {kind === "privacy_url" && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        aria-label="Privacy policy link"
                        value={privacyUrlInput}
                        onChange={(e) => setPrivacyUrlInput(e.target.value)}
                        placeholder="https://yourbusiness.com/privacy"
                        className="flex-1 px-3 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                      />
                      <button
                        type="button"
                        disabled={savingFix !== null || !privacyUrlInput.trim()}
                        onClick={() => void saveDestinationFix("privacy_url")}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0867E8] text-white text-xs font-semibold disabled:opacity-60"
                      >
                        {savingFix === "privacy_url" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Save link</span>
                      </button>
                    </div>
                  )}

                  {kind === "website_url" && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        aria-label="Website address"
                        value={websiteUrlInput}
                        onChange={(e) => setWebsiteUrlInput(e.target.value)}
                        placeholder="https://yourbusiness.com"
                        className="flex-1 px-3 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                      />
                      <button
                        type="button"
                        disabled={savingFix !== null || !websiteUrlInput.trim()}
                        onClick={() => void saveDestinationFix("website_url")}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0867E8] text-white text-xs font-semibold disabled:opacity-60"
                      >
                        {savingFix === "website_url" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Save website</span>
                      </button>
                    </div>
                  )}

                  {kind === "add_funds" && (
                    <button
                      type="button"
                      onClick={() => setShowAddFundsModal(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0867E8] text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add ₹{walletCheck.shortfallInr.toLocaleString("en-IN")} to wallet</span>
                    </button>
                  )}

                  {kind === "connect" && (
                    <Link
                      href="/settings/connections"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-white border border-[#0867E8] text-[#0867E8] text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{item.fixLabel || "Connect account"}</span>
                    </Link>
                  )}

                  {kind === "step2" && (
                    <Link
                      href={item.fixAction ? `${step2Href}?advanced=1` : item.fixHref || step2Href}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-white border border-[#0867E8] text-[#0867E8] text-xs font-semibold"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Fix in Step 2</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* AD + SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="review-ad-heading"
          className="lg:col-span-5 bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="review-ad-heading" className="font-display text-lg font-bold text-[#0B1A3E]">
              Your ad
            </h2>
            {!launched && (
              <Link href={step2Href} className="text-xs font-semibold text-[#0867E8] hover:underline">
                Change
              </Link>
            )}
          </div>
          <AdPreviewCard
            pageName={strategy.title}
            imageUrl={selectedAsset?.imageUrl || null}
            imageAlt={selectedAsset?.conceptName || "Selected ad design"}
            primaryText={struct?.primaryAdCopy || ""}
            headline={struct?.selectedHeadline || struct?.headlineOptions?.[0] || ""}
            cta={struct?.selectedCta || struct?.ctaSuggestions?.[0] || ""}
          />
        </section>

        <div className="lg:col-span-7 space-y-6">
          <section
            aria-labelledby="review-summary-heading"
            className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 id="review-summary-heading" className="font-display text-lg font-bold text-[#0B1A3E]">
                Campaign details
              </h2>
              {!launched && (
                <Link href={`${step2Href}?advanced=1`} className="text-xs font-semibold text-[#0867E8] hover:underline">
                  Edit
                </Link>
              )}
            </div>
            <dl className="divide-y divide-[#E3E8F2] text-sm">
              {summaryRows.map((row) => (
                <div key={row.label} className="py-2.5 grid grid-cols-[150px_1fr] gap-3 items-baseline">
                  <dt className="text-xs text-[#687184]">{row.label}</dt>
                  <dd className="font-medium text-[#0B1A3E] min-w-0 break-words">{row.value}</dd>
                </div>
              ))}
            </dl>
            {primaryLocation && primaryLocation.validationStatus !== "validated" && (
              <p className="mt-3 text-[11px] text-[#687184] flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#0867E8] shrink-0 mt-px" />
                <span>Location targeting is matched with Meta when the campaign is submitted.</span>
              </p>
            )}
          </section>

          <section
            aria-labelledby="review-wallet-heading"
            className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="review-wallet-heading" className="font-display text-lg font-bold text-[#0B1A3E] flex items-center gap-2">
                <WalletIcon className="w-4 h-4 text-[#0867E8]" />
                <span>{reviewData.isDemoAccount ? "Demo Wallet" : "Wallet"}</span>
              </h2>
              <button
                type="button"
                onClick={() => void loadReview()}
                aria-label="Refresh wallet balance"
                className="p-1.5 rounded-[8px] text-[#687184] hover:text-[#0867E8] hover:bg-[#E9F2FF]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#687184]">Wallet balance</dt>
                <dd className="font-semibold text-[#0B1A3E]">₹{walletCheck.availableInr.toLocaleString("en-IN")}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#687184]">{launched ? "Reserved for this campaign" : "Required reservation"}</dt>
                <dd className="font-bold text-[#0867E8]">₹{walletCheck.totalToReserveInr.toLocaleString("en-IN")}</dd>
              </div>
              {!launched && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E3E8F2]">
                  <dt className="text-[#687184]">Remaining available balance</dt>
                  <dd className="font-semibold text-[#0B1A3E]">
                    ₹{walletCheck.projectedRemainingInr.toLocaleString("en-IN")}
                  </dd>
                </div>
              )}
            </dl>
            {!launched && !walletCheck.sufficient && (
              <button
                type="button"
                onClick={() => setShowAddFundsModal(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#0867E8] text-[#0867E8] hover:bg-[#E9F2FF] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add funds</span>
              </button>
            )}
            {!launched && (
              <p className="text-[11px] text-[#687184]">
                Nothing is reserved until you confirm the launch.
              </p>
            )}
          </section>

          {reviewData.expectedPerformance.available && reviewData.expectedPerformance.metrics.length > 0 && (
            <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-2">
              <h2 className="text-sm font-bold text-[#0B1A3E]">Expected results (estimate)</h2>
              <div className="grid grid-cols-3 gap-2 text-center">
                {reviewData.expectedPerformance.metrics.map((m) => (
                  <div key={m.key} className="rounded-[12px] bg-[#F5F6FC] border border-[#E3E8F2] p-2.5">
                    <p className="text-sm font-bold text-[#0B1A3E]">{m.rangeText}</p>
                    <p className="text-[11px] text-[#687184]">{m.label}</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#687184]">{reviewData.expectedPerformance.disclaimer}</p>
            </section>
          )}
        </div>
      </div>

      {/* FOOTER */}
      {!launched && (
        <footer className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pb-4">
          <div className="flex flex-col gap-1.5">
            <Link href={step2Href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1A3E] hover:underline">
              <ArrowLeft className="w-4 h-4" />
              <span>Back to preview</span>
            </Link>
            <button
              type="button"
              disabled={!reviewData.canLaunchDraftToBuilder || isPreparingDraft}
              onClick={() => void handleOpenInCampaignBuilder()}
              className="text-left text-xs text-[#687184] hover:text-[#0867E8] disabled:opacity-50"
            >
              {isPreparingDraft ? "Opening Campaign Builder..." : "Prefer full manual control? Open in Campaign Builder"}
            </button>
          </div>
          <div className="flex flex-col items-stretch sm:items-end gap-1.5">
            <button
              type="button"
              onClick={openLaunchConfirmation}
              disabled={blockingErrors.length > 0 || launchInFlight || isSubmitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 h-[52px] rounded-[14px] bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] disabled:cursor-not-allowed text-white text-[15px] font-semibold shadow-[0_8px_20px_rgba(8,103,232,0.22)] transition-colors"
            >
              <Rocket className="w-5 h-5" />
              <span>Launch My Campaign</span>
            </button>
            {blockingErrors.length > 0 && (
              <span className="text-[11px] text-[#B7791F] font-medium">Complete the items above to launch.</span>
            )}
            {launchError && !showLaunchModal && (
              <span role="alert" className="text-[11px] text-[#DC3545] font-medium">
                {launchError}
              </span>
            )}
          </div>
        </footer>
      )}

      <AddFundsCheckoutModal
        isOpen={showAddFundsModal}
        onClose={() => setShowAddFundsModal(false)}
        initialAmountInput={walletCheck.shortfallInr > 0 ? String(walletCheck.shortfallInr) : ""}
        minTopUpPaise={walletLimits.minTopUpPaise}
        maxTopUpPaise={walletLimits.maxTopUpPaise}
        gateway={gateway}
        isDemoMode={Boolean(reviewData.isDemoAccount)}
        onWalletUpdated={loadReview}
      />

      <ReviewLaunchModal
        isOpen={showLaunchModal}
        strategyId={strategy.id}
        title="Confirm your launch"
        campaignTitle={strategy.title}
        objective={GOAL_LABEL[strategy.goal] || strategy.goal}
        destination={DESTINATION_LABEL[audience.selectedDestination]}
        walletCheck={walletCheck}
        blockingErrors={blockingErrors}
        warnings={reviewData.warnings}
        isDemoAccount={reviewData.isDemoAccount}
        canLaunchDraftToBuilder={reviewData.canLaunchDraftToBuilder}
        isSubmittingMeta={isSubmitting}
        isPreparingDraft={isPreparingDraft}
        submitError={launchError}
        showBuilderOption={false}
        onClose={() => setShowLaunchModal(false)}
        onFixAction={(action) => {
          if (action === "add_funds") setShowAddFundsModal(true);
          else router.push(`${step2Href}?advanced=1`);
        }}
        onPrepareCampaignBuilderDraft={handleOpenInCampaignBuilder}
        onConfirmMetaSubmit={handleConfirmLaunch}
      />
    </main>
  );
}
