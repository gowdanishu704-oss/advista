"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Info,
  Loader2,
  MapPin,
  MoreVertical,
  MousePointerClick,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet as WalletIcon,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  AddFundsCheckoutModal,
  type GatewayStatusInfo,
} from "@/components/wallet/AddFundsCheckoutModal";
import { PerformanceTrendChart } from "@/components/ai-strategies/PerformanceTrendChart";
import { RecommendationReviewModal } from "@/components/ai-strategies/RecommendationReviewModal";
import type {
  AdvisorDateRangeKey,
  AiAdvisorRecommendation,
  CreativePerformanceRow,
  PerformanceAdvisorPayload,
} from "@/lib/performanceAdvisorService";

export default function StrategyPerformanceAdvisorPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <main className="page-container">
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 flex items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
              <span className="text-sm text-[#687184]">
                Loading AI Performance Advisor...
              </span>
            </div>
          </main>
        }
      >
        <PerformanceAdvisorInner />
      </Suspense>
    </AppShell>
  );
}

function PerformanceAdvisorInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const strategyId = params?.id || "";

  const [data, setData] = useState<PerformanceAdvisorPayload | null>(null);
  const [rangeKey, setRangeKey] = useState<AdvisorDateRangeKey>("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showHealthInfo, setShowHealthInfo] = useState(false);
  const [activeRecModal, setActiveRecModal] =
    useState<AiAdvisorRecommendation | null>(null);
  const [isApplyingRec, setIsApplyingRec] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [openMenuAssetId, setOpenMenuAssetId] = useState<string | null>(null);
  const [inspectCreativeRow, setInspectCreativeRow] =
    useState<CreativePerformanceRow | null>(null);

  const [gateway, setGateway] = useState<GatewayStatusInfo | null>(null);
  const [walletLimits, setWalletLimits] = useState({
    minTopUpPaise: 50000,
    maxTopUpPaise: 50000000,
  });
  const [showAddFundsModal, setShowAddFundsModal] = useState(false);
  const [addFundsShortfall, setAddFundsShortfall] = useState(0);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const fetchAdvisorData = useCallback(
    async (opts?: {
      range?: AdvisorDateRangeKey;
      cStart?: string;
      cEnd?: string;
      campaignId?: string;
      silent?: boolean;
    }) => {
      if (!strategyId) return;
      const rKey = opts?.range ?? rangeKey;
      const qs = new URLSearchParams({ range: rKey });
      if (opts?.campaignId) qs.set("campaignId", opts.campaignId);
      if (rKey === "custom") {
        if (opts?.cStart || customStart) qs.set("startDate", opts?.cStart || customStart);
        if (opts?.cEnd || customEnd) qs.set("endDate", opts?.cEnd || customEnd);
      }

      if (!opts?.silent) setIsRefreshing(true);
      setLoadError(null);
      try {
        const [advRes, walRes] = await Promise.all([
          fetch(
            `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/performance?${qs.toString()}`,
            { cache: "no-store" }
          ),
          fetch("/api/v1/wallet", { cache: "no-store" }),
        ]);

        if (advRes.status === 401) {
          window.location.replace(
            `/login?redirect=/ai-strategies/${encodeURIComponent(strategyId)}/performance`
          );
          return;
        }
        const json = await advRes.json().catch(() => ({}));
        if (!advRes.ok || !json.success) {
          setLoadError(
            json?.error?.message || "Unable to load performance advisor data."
          );
          return;
        }
        setData(json);
        if (json.selectedCampaign?.id) {
          setSelectedCampaignId(json.selectedCampaign.id);
        }

        if (walRes.ok) {
          const wJson = await walRes.json().catch(() => ({}));
          if (wJson?.gateway) setGateway(wJson.gateway);
          if (wJson?.limits) {
            setWalletLimits({
              minTopUpPaise: wJson.limits.minTopUpPaise || 50000,
              maxTopUpPaise: wJson.limits.maxTopUpPaise || 50000000,
            });
          }
        }
      } catch {
        setLoadError("Network error loading AI Performance Advisor.");
      } finally {
        setIsRefreshing(false);
        setIsLoading(false);
      }
    },
    [strategyId, rangeKey, customStart, customEnd]
  );

  useEffect(() => {
    if (!strategyId) return;
    let active = true;
    Promise.all([
      fetch(
        `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/performance?range=30d`,
        { cache: "no-store" }
      ),
      fetch("/api/v1/wallet", { cache: "no-store" }),
    ])
      .then(async ([advRes, walRes]) => {
        if (advRes.status === 401) {
          window.location.replace(
            `/login?redirect=/ai-strategies/${encodeURIComponent(strategyId)}/performance`
          );
          return;
        }
        const json = await advRes.json().catch(() => ({}));
        if (!active) return;
        if (!advRes.ok || !json.success) {
          setLoadError(
            json?.error?.message || "Unable to load AI Performance Advisor."
          );
          return;
        }
        setData(json);
        if (json.selectedCampaign?.id) {
          setSelectedCampaignId(json.selectedCampaign.id);
        }
        if (walRes.ok) {
          const wJson = await walRes.json().catch(() => ({}));
          if (active && wJson?.gateway) setGateway(wJson.gateway);
          if (active && wJson?.limits) {
            setWalletLimits({
              minTopUpPaise: wJson.limits.minTopUpPaise || 50000,
              maxTopUpPaise: wJson.limits.maxTopUpPaise || 50000000,
            });
          }
        }
      })
      .catch(() => {
        if (active) setLoadError("Network error loading AI Performance Advisor.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [strategyId]);

  const handleRangeChange = (nextRange: AdvisorDateRangeKey) => {
    setRangeKey(nextRange);
    if (nextRange !== "custom") {
      void fetchAdvisorData({
        range: nextRange,
        campaignId: selectedCampaignId,
      });
    }
  };

  const handleOpenRecommendation = (rec: AiAdvisorRecommendation) => {
    if (rec.actionType === "generate_variation") {
      router.push(
        `/ai-strategies/${encodeURIComponent(strategyId)}`
      );
      return;
    }
    setApplyError(null);
    setActiveRecModal(rec);
  };

  const handleConfirmApplyRecommendation = async (opts: {
    simulatedOnly: boolean;
  }) => {
    if (!activeRecModal || isApplyingRec) return;
    setIsApplyingRec(true);
    setApplyError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/performance/apply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actionType: activeRecModal.actionType,
            recommendationId: activeRecModal.id,
            proposedBudgetInr: activeRecModal.proposedBudgetInr,
            proposedInterests: activeRecModal.proposedInterests,
            proposedQuestionLabel: activeRecModal.proposedQuestionLabel,
            targetCreativeAssetId: activeRecModal.targetCreativeAssetId,
            simulatedOnly: opts.simulatedOnly,
            range: rangeKey,
            selectedCampaignId,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setApplyError(
          json?.error?.message || "Unable to apply recommendation."
        );
        return;
      }
      setData(json);
      setActiveRecModal(null);
      setFeedback({
        type: json.simulated ? "info" : "success",
        text: json.message || "Strategy updated from recommendation.",
      });
    } catch {
      setApplyError("Network error applying recommendation.");
    } finally {
      setIsApplyingRec(false);
    }
  };

  const campaign = data?.selectedCampaign;
  const strategy = data?.strategy;

  return (
    <main className="page-container space-y-5">
      {isLoading ? (
        <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
          <span className="text-sm text-[#687184]">
            Loading AI Performance Advisor...
          </span>
        </div>
      ) : loadError || !data || !strategy ? (
        <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] text-center space-y-3">
          <p className="text-sm font-semibold text-[#DC3545]">
            {loadError || "Performance advisor unavailable."}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void fetchAdvisorData()}
              className="px-4 py-2 rounded-[10px] border border-[#0867E8] text-xs font-semibold text-[#0867E8]"
            >
              Retry
            </button>
            <Link
              href="/ai-strategies"
              className="px-4 py-2 rounded-[10px] bg-[#0867E8] text-white text-xs font-semibold"
            >
              Back to AI Smart Campaigns
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Breadcrumb & Header */}
          <header className="space-y-2">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#687184]"
            >
              <Link
                href="/ai-strategies"
                className="text-[#0867E8] hover:underline"
              >
                AI Smart Campaigns
              </Link>
              <span>/</span>
              <Link
                href={
                  data.hasLaunchedCampaign && campaign?.id && !data.isDemoSampleData
                    ? `/campaigns/${encodeURIComponent(campaign.id)}`
                    : `/ai-strategies/${encodeURIComponent(strategy.id)}/review`
                }
                className="text-[#0867E8] hover:underline truncate max-w-[200px]"
              >
                {campaign?.name || strategy.title}
              </Link>
              <span>/</span>
              <span>AI Performance Advisor</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B1A3E]">
                    AI Performance Advisor
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      data.isDemoSampleData
                        ? "bg-[#FFF4D6] text-[#B7791F]"
                        : data.hasLaunchedCampaign
                          ? "bg-[#E4F7EC] text-[#16865C]"
                          : "bg-[#F5F6FC] text-[#687184] border border-[#E3E8F2]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        data.isDemoSampleData
                          ? "bg-[#B7791F]"
                          : data.hasLaunchedCampaign
                            ? "bg-[#16865C]"
                            : "bg-[#687184]"
                      }`}
                    />
                    <span>
                      {data.isDemoSampleData
                        ? "Demo Sample Campaign"
                        : campaign?.status
                          ? `${campaign.status} Campaign`
                          : "Not Yet Launched"}
                    </span>
                  </span>
                </div>
                <p className="text-sm text-[#687184] mt-1">
                  Track real results, get AI insights, and discover actions to improve your campaign performance.
                </p>
              </div>

              {/* Date Range Selector & Refresh */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="flex items-center gap-2 px-3 py-2 rounded-[12px] border border-[#D9E2EF] bg-white shadow-[0_2px_6px_rgba(8,26,59,0.03)]">
                  <Calendar className="w-4 h-4 text-[#687184]" />
                  <select
                    aria-label="Select reporting date range"
                    value={rangeKey}
                    onChange={(e) =>
                      handleRangeChange(e.target.value as AdvisorDateRangeKey)
                    }
                    className="bg-transparent text-xs sm:text-sm font-semibold text-[#0B1A3E] focus:outline-none"
                  >
                    <option value="7d">Last 7 days</option>
                    <option value="14d">Last 14 days</option>
                    <option value="30d">Last 30 days</option>
                    <option value="90d">Last 90 days</option>
                    <option value="custom">Custom date range</option>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={() =>
                    void fetchAdvisorData({
                      range: rangeKey,
                      campaignId: selectedCampaignId,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[12px] border border-[#D9E2EF] bg-white hover:bg-[#F5F6FC] text-xs sm:text-sm font-semibold text-[#0B1A3E] shadow-[0_2px_6px_rgba(8,26,59,0.03)] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${
                      isRefreshing ? "animate-spin text-[#0867E8]" : ""
                    }`}
                  />
                  <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
                </button>
              </div>
            </div>

            {rangeKey === "custom" && (
              <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-3 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-[#0B1A3E]">
                  Custom Range:
                </span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[8px] border border-[#D9E2EF]"
                />
                <span className="text-[#687184]">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-2.5 py-1.5 rounded-[8px] border border-[#D9E2EF]"
                />
                <button
                  type="button"
                  onClick={() =>
                    void fetchAdvisorData({
                      range: "custom",
                      cStart: customStart,
                      cEnd: customEnd,
                      campaignId: selectedCampaignId,
                    })
                  }
                  className="px-3 py-1.5 rounded-[8px] bg-[#0867E8] text-white font-semibold"
                >
                  Apply Range
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#687184]">
              <span>
                Reporting period:{" "}
                <strong className="text-[#0B1A3E]">
                  {data.dateRange.label} ({data.dateRange.startDate} to{" "}
                  {data.dateRange.endDate})
                </strong>
              </span>
              <span>
                Last synced:{" "}
                {new Date(data.metaSync.lastSyncedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span>
                Last AI analysis:{" "}
                {new Date(data.metaSync.lastAiAnalysisAt).toLocaleTimeString(
                  [],
                  { hour: "2-digit", minute: "2-digit" }
                )}
              </span>
            </div>
          </header>

          {/* Demo / Reporting Warning Notice */}
          {data.reportingWarning && (
            <div className="rounded-[14px] border border-[#B7791F]/25 bg-[#FFF4D6]/65 px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#0B1A3E]">
              <ShieldAlert className="w-4 h-4 text-[#B7791F] shrink-0" />
              <span>{data.reportingWarning}</span>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className={`rounded-[14px] px-4 py-3 border flex items-center gap-2.5 text-xs sm:text-sm ${
                feedback.type === "error"
                  ? "bg-[#FDEBEC] border-[#DC3545]/25 text-[#DC3545]"
                  : feedback.type === "success"
                    ? "bg-[#E4F7EC] border-[#16865C]/25 text-[#16865C]"
                    : "bg-[#E9F2FF] border-[#0867E8]/25 text-[#0B1A3E]"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Unlaunched Empty State (Non-Demo) */}
          {!data.hasLaunchedCampaign ? (
            <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] text-center space-y-4">
              <div className="w-12 h-12 rounded-[14px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center mx-auto">
                <Rocket className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="font-display text-lg font-bold text-[#0B1A3E]">
                  No campaign launched for this strategy yet
                </h2>
                <p className="text-xs sm:text-sm text-[#687184]">
                  Submit this strategy through Strategy Review & Launch so Meta delivery metrics, health score, and AI optimization insights can populate.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/ai-strategies/${encodeURIComponent(strategy.id)}/review`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold"
                >
                  <span>Go to Strategy Review & Launch</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </section>
          ) : (
            <>
              {/* FULL-WIDTH CAMPAIGN SUMMARY + AI HEALTH SCORE CARD */}
              <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                {/* Left: Campaign Info */}
                <div className="lg:col-span-6 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-[14px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-[#0B1A3E] truncate">
                        {campaign?.name}
                      </h2>
                      {data.availableCampaigns.length > 1 && (
                        <select
                          aria-label="Select linked campaign"
                          value={selectedCampaignId}
                          onChange={(e) => {
                            setSelectedCampaignId(e.target.value);
                            void fetchAdvisorData({
                              campaignId: e.target.value,
                              range: rangeKey,
                            });
                          }}
                          className="px-2.5 py-1 rounded-[8px] border border-[#D9E2EF] text-xs font-medium text-[#0B1A3E]"
                        >
                          {data.availableCampaigns.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.status})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#687184]">
                      <span>{campaign?.platform}</span>
                      <span className="inline-flex items-center gap-1">
                        <Target className="w-3.5 h-3.5 text-[#0867E8]" />
                        {campaign?.objective}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#687184]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {campaign?.durationLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {campaign?.locationLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: AI Health Score */}
                <div className="lg:col-span-6 lg:border-l lg:border-[#E3E8F2] lg:pl-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="rounded-[16px] bg-[#E9F2FF]/75 border border-[#0867E8]/15 px-4 py-3 space-y-1 min-w-0 flex-1 sm:max-w-[340px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1A3E]">
                        <Sparkles className="w-3.5 h-3.5 text-[#0867E8]" />
                        AI Health Score
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowHealthInfo((p) => !p)}
                        aria-label="Explain AI Health Score calculation"
                        className="text-[#0867E8] hover:text-[#0655C4]"
                      >
                        <Info className="w-4 h-4" />
                      </button>
                    </div>

                    {data.healthScore.available &&
                    data.healthScore.score !== null ? (
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-display text-3xl font-bold text-[#0B1A3E]">
                          {data.healthScore.score}
                          <span className="text-sm font-medium text-[#687184]">
                            / 100
                          </span>
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            data.healthScore.score >= 80
                              ? "bg-[#E4F7EC] text-[#16865C]"
                              : data.healthScore.score >= 60
                                ? "bg-[#FFF4D6] text-[#B7791F]"
                                : "bg-[#FDEBEC] text-[#DC3545]"
                          }`}
                        >
                          {data.healthScore.categoryLabel}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs font-semibold text-[#687184] py-1">
                        {data.healthScore.summaryText}
                      </p>
                    )}
                  </div>

                  {/* The score box already shows the summary when no score is available */}
                  {data.healthScore.available && (
                    <div className="space-y-1 text-xs min-w-0">
                      <p className="font-bold text-[#0B1A3E]">
                        Assessment: {data.healthScore.categoryLabel}
                      </p>
                      <p className="text-[#687184] leading-relaxed">
                        {data.healthScore.summaryText}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Health Score Methodology Breakdown Drawer */}
              {showHealthInfo && (
                <section className="bg-white border border-[#0867E8]/25 rounded-[16px] p-4 sm:p-5 shadow-[0_8px_24px_rgba(8,26,59,0.05)] space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-[#0B1A3E]">
                      ADVISTA AI Health Score Methodology ({data.healthScore.reportingPeriodLabel})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowHealthInfo(false)}
                      className="text-xs font-semibold text-[#0867E8]"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-[#687184]">{data.healthScore.methodologyNote}</p>
                  {data.healthScore.factors.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {data.healthScore.factors.map((f) => (
                        <div
                          key={f.name}
                          className="rounded-[10px] border border-[#E3E8F2] bg-[#F5F6FC] p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between font-bold text-[#0B1A3E]">
                            <span className="truncate">{f.name}</span>
                            <span className="text-[#0867E8]">
                              {f.score}/{f.maxScore}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#687184]">{f.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {data.healthScore.reducers.length > 0 && (
                    <p className="text-[11px] text-[#B7791F]">
                      <strong>Factors limiting score:</strong>{" "}
                      {data.healthScore.reducers.join(" • ")}
                    </p>
                  )}
                </section>
              )}

              {/* 6 COMPACT METRIC CARDS */}
              <section
                aria-label="Campaign Performance Metrics"
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4"
              >
                {/* Card 1: Leads */}
                <MetricSummaryCard
                  icon={<Users className="w-4 h-4 text-[#0867E8]" />}
                  label="Leads"
                  value={
                    data.metrics.leads.value !== null
                      ? data.metrics.leads.value.toLocaleString("en-IN")
                      : "—"
                  }
                  delta={data.metrics.leads.delta}
                  subtext={`vs prior ${data.dateRange.days} days`}
                />

                {/* Card 2: Reach */}
                <MetricSummaryCard
                  icon={<Eye className="w-4 h-4 text-[#0867E8]" />}
                  label="Reach"
                  value={
                    data.metrics.reach.value !== null
                      ? data.metrics.reach.value.toLocaleString("en-IN")
                      : "—"
                  }
                  delta={data.metrics.reach.delta}
                  subtext={`vs prior ${data.dateRange.days} days`}
                />

                {/* Card 3: Impressions */}
                <MetricSummaryCard
                  icon={<FileText className="w-4 h-4 text-[#0867E8]" />}
                  label="Impressions"
                  value={
                    data.metrics.impressions.value !== null
                      ? data.metrics.impressions.value.toLocaleString("en-IN")
                      : "—"
                  }
                  delta={data.metrics.impressions.delta}
                  subtext={`vs prior ${data.dateRange.days} days`}
                />

                {/* Card 4: CTR */}
                <MetricSummaryCard
                  icon={<MousePointerClick className="w-4 h-4 text-[#0867E8]" />}
                  label="CTR (All Clicks)"
                  value={
                    data.metrics.ctr.valuePct !== null
                      ? `${data.metrics.ctr.valuePct.toFixed(2)}%`
                      : "—"
                  }
                  delta={data.metrics.ctr.delta}
                  subtext={`vs prior ${data.dateRange.days} days`}
                />

                {/* Card 5: Cost per Lead */}
                <MetricSummaryCard
                  icon={<span className="text-sm font-bold text-[#0867E8]">₹</span>}
                  label="Cost per Lead"
                  value={
                    data.metrics.costPerLead.valueInr !== null
                      ? `₹${data.metrics.costPerLead.valueInr.toLocaleString("en-IN")}`
                      : "Unavailable"
                  }
                  delta={data.metrics.costPerLead.delta}
                  subtext={
                    data.metrics.costPerLead.unavailableReason ||
                    `vs prior ${data.dateRange.days} days`
                  }
                />

                {/* Card 6: Ad Spend */}
                <div className="bg-white border border-[#E3E8F2] rounded-[16px] p-4 shadow-[0_6px_20px_rgba(8,26,59,0.03)] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#687184]">
                    <WalletIcon className="w-4 h-4 text-[#0867E8]" />
                    <span>Ad Spend</span>
                  </div>
                  <p className="font-display text-xl font-bold text-[#0B1A3E]">
                    ₹{data.metrics.adSpend.spendInr.toLocaleString("en-IN")}
                  </p>
                  <div className="space-y-1">
                    <p className="text-[11px] text-[#687184]">
                      of ₹
                      {data.metrics.adSpend.approvedBudgetInr.toLocaleString(
                        "en-IN"
                      )}{" "}
                      ({data.metrics.adSpend.utilizationPct}%)
                    </p>
                    <div className="h-1.5 w-full rounded-full bg-[#E9F2FF] overflow-hidden">
                      <div
                        className="h-full bg-[#0867E8] rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            data.metrics.adSpend.utilizationPct
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* MAIN 2-COLUMN ANALYTICS & ADVISOR WORKSPACE */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* LEFT COLUMN: Chart, Key Takeaways, Lead Quality, Next Best Actions */}
                <div className="xl:col-span-5 space-y-5">
                  <PerformanceTrendChart
                    series={data.trendSeries}
                    reportingLabel={data.dateRange.label}
                  />

                  {/* Key Takeaways */}
                  <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-3">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#0867E8]" />
                      <h2 className="font-display text-base font-bold text-[#0B1A3E]">
                        Key Takeaways
                      </h2>
                    </div>
                    <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#0B1A3E]">
                      {data.keyTakeaways.map((tk, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#16865C] shrink-0 mt-0.5" />
                          <span>{tk}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Lead Quality Analysis (Leads Center Integration) */}
                  <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-[#0B1A3E]">
                        Lead Quality Analysis
                      </h2>
                      <Link
                        href="/leads"
                        className="text-xs font-semibold text-[#0867E8] hover:underline"
                      >
                        Leads Center →
                      </Link>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center">
                      {[
                        { label: "New", val: data.leadQuality.newCount },
                        {
                          label: "Contacted",
                          val: data.leadQuality.contactedCount,
                        },
                        {
                          label: "Converted",
                          val: data.leadQuality.convertedCount,
                        },
                        { label: "Closed", val: data.leadQuality.closedCount },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-[10px] border border-[#E3E8F2] bg-[#F5F6FC] py-2 px-1"
                        >
                          <p className="text-sm font-bold text-[#0B1A3E]">
                            {item.val}
                          </p>
                          <p className="text-[11px] text-[#687184]">
                            {item.label}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[#687184]">
                        CRM Progression Rate (
                        {data.leadQuality.progressedCount}/
                        {data.leadQuality.totalCrmRecords})
                      </span>
                      <span className="font-bold text-[#0B1A3E]">
                        {data.leadQuality.progressionRatePct !== null
                          ? `${data.leadQuality.progressionRatePct}%`
                          : "—"}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#687184]">
                      {data.leadQuality.availabilityNote}
                    </p>
                  </section>

                  {/* Next Best Actions */}
                  <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-3">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#B7791F]" />
                      <h2 className="font-display text-base font-bold text-[#0B1A3E]">
                        Next Best Actions
                      </h2>
                    </div>

                    {data.nextBestActions.length === 0 ? (
                      <p className="text-xs text-[#687184]">
                        Prioritized optimization actions will appear once delivery metrics accumulate.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {data.nextBestActions.map((nba) => {
                          const fullRec = data.recommendations.find(
                            (r) => r.id === nba.recommendationId
                          );
                          return (
                            <button
                              key={nba.recommendationId}
                              type="button"
                              onClick={() =>
                                fullRec && handleOpenRecommendation(fullRec)
                              }
                              className="rounded-[12px] border border-[#E3E8F2] bg-[#F5F6FC]/75 hover:border-[#0867E8] hover:bg-[#E9F2FF]/45 p-3 text-left transition-colors space-y-1.5"
                            >
                              <p className="text-xs font-bold text-[#0B1A3E] line-clamp-2">
                                {nba.title}
                              </p>
                              <p className="text-[11px] font-semibold text-[#0867E8]">
                                {nba.actionLabel} →
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* RIGHT COLUMN: AI Insights & Recommendations + Creative Performance */}
                <div className="xl:col-span-7 space-y-5">
                  {/* AI Insights & Recommendations */}
                  <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#0867E8]" />
                        <h2 className="font-display text-base font-bold text-[#0B1A3E]">
                          AI Insights & Recommendations
                        </h2>
                      </div>
                      <span className="text-xs text-[#687184]">
                        Based on {data.dateRange.label.toLowerCase()} of data
                      </span>
                    </div>

                    {data.recommendations.length === 0 ? (
                      <div className="rounded-[14px] border border-dashed border-[#D9E2EF] bg-[#F5F6FC] p-6 text-center space-y-1">
                        <p className="text-sm font-semibold text-[#0B1A3E]">
                          No optimization recommendations yet
                        </p>
                        <p className="text-xs text-[#687184]">
                          Recommendations require sufficient delivered impressions and spend so suggestions stay evidence-based.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E3E8F2]">
                        {data.recommendations.map((rec) => (
                          <div
                            key={rec.id}
                            className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-[#0B1A3E]">
                                  {rec.title}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    rec.impactLabel === "High Impact"
                                      ? "bg-[#E4F7EC] text-[#16865C]"
                                      : "bg-[#FFF4D6] text-[#B7791F]"
                                  }`}
                                >
                                  {rec.impactLabel}
                                </span>
                                <span className="text-[10px] text-[#687184]">
                                  Confidence: {rec.confidence}
                                </span>
                              </div>
                              <p className="text-xs text-[#687184]">
                                {rec.explanation}
                              </p>
                              <p className="text-[11px] font-medium text-[#0867E8]">
                                Evidence: {rec.supportingEvidence}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleOpenRecommendation(rec)}
                              className="shrink-0 px-3.5 py-2 rounded-[10px] border border-[#D9E2EF] bg-white hover:border-[#0867E8] hover:bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] transition-colors"
                            >
                              {rec.actionLabel}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Creative Performance Table */}
                  <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-[#0B1A3E]">
                        Creative Performance
                      </h2>
                      <Link
                        href={`/ai-strategies/${encodeURIComponent(strategy.id)}`}
                        className="text-xs font-semibold text-[#0867E8] hover:underline"
                      >
                        View All Creatives →
                      </Link>
                    </div>

                    {data.creativePerformance.length === 0 ? (
                      <p className="text-xs text-[#687184]">
                        No creatives attached to this strategy yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[540px]">
                          <thead>
                            <tr className="whitespace-nowrap border-b border-[#E3E8F2] text-[11px] font-semibold uppercase tracking-wider text-[#687184]">
                              <th className="py-2.5 pr-3">Creative</th>
                              <th className="py-2.5 pr-3">Concept</th>
                              <th className="py-2.5 pr-3">Leads</th>
                              <th className="py-2.5 pr-3">CTR</th>
                              <th className="py-2.5 pr-3">Cost / Lead</th>
                              <th className="py-2.5 pr-3">Spend</th>
                              <th className="py-2.5 pr-2">Performance</th>
                              <th className="py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E3E8F2] text-xs">
                            {data.creativePerformance.map((row) => (
                              <tr key={row.assetId}>
                                <td className="py-3 pr-3">
                                  {row.imageUrl ? (
                                    <img
                                      src={row.imageUrl}
                                      alt={row.conceptName}
                                      className="w-12 h-9 rounded-[8px] object-cover border border-[#E3E8F2]"
                                    />
                                  ) : (
                                    <div className="w-12 h-9 rounded-[8px] bg-[#F5F6FC] border border-[#E3E8F2]" />
                                  )}
                                </td>
                                <td className="py-3 pr-3 font-semibold text-[#0B1A3E]">
                                  {row.conceptName}
                                </td>
                                <td className="py-3 pr-3 font-semibold text-[#0B1A3E]">
                                  {row.leads}
                                </td>
                                <td className="py-3 pr-3 text-[#0B1A3E]">
                                  {row.ctrPct !== null
                                    ? `${row.ctrPct.toFixed(2)}%`
                                    : "—"}
                                </td>
                                <td className="py-3 pr-3 text-[#0B1A3E]">
                                  {row.costPerLeadInr !== null
                                    ? `₹${row.costPerLeadInr.toLocaleString("en-IN")}`
                                    : "—"}
                                </td>
                                <td className="py-3 pr-3 font-medium text-[#0B1A3E]">
                                  ₹{row.spendInr.toLocaleString("en-IN")}
                                </td>
                                <td className="py-3 pr-2">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                                      row.indicator === "Best Performer"
                                        ? "bg-[#E4F7EC] text-[#16865C]"
                                        : row.indicator === "Performing Well"
                                          ? "bg-[#E9F2FF] text-[#0867E8]"
                                          : row.indicator === "Needs Improvement"
                                            ? "bg-[#FFF4D6] text-[#B7791F]"
                                            : "bg-[#F5F6FC] text-[#687184]"
                                    }`}
                                  >
                                    {row.indicator}
                                  </span>
                                </td>
                                <td className="py-3 text-right relative">
                                  <button
                                    type="button"
                                    aria-label={`Actions for ${row.conceptName}`}
                                    onClick={() =>
                                      setOpenMenuAssetId((prev) =>
                                        prev === row.assetId ? null : row.assetId
                                      )
                                    }
                                    className="p-1.5 rounded-[8px] text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC]"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>

                                  {openMenuAssetId === row.assetId && (
                                    <div className="absolute right-0 mt-1 w-48 rounded-[12px] border border-[#E3E8F2] bg-white shadow-[0_12px_28px_rgba(8,26,59,0.12)] py-1.5 z-20 text-left text-xs">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenMenuAssetId(null);
                                          setInspectCreativeRow(row);
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-[#F5F6FC] text-[#0B1A3E] font-medium block"
                                      >
                                        View Creative
                                      </button>
                                      {campaign && (
                                        <Link
                                          href={`/campaigns/${encodeURIComponent(campaign.id)}/performance`}
                                          className="w-full px-3.5 py-2 hover:bg-[#F5F6FC] text-[#0B1A3E] font-medium block"
                                        >
                                          View Performance
                                        </Link>
                                      )}
                                      <Link
                                        href={`/ai-strategies/${encodeURIComponent(strategy.id)}`}
                                        className="w-full px-3.5 py-2 hover:bg-[#F5F6FC] text-[#0867E8] font-medium block"
                                      >
                                        Generate Variation
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenMenuAssetId(null);
                                          setFeedback({
                                            type: "info",
                                            text: `Pause review flagged for "${row.conceptName}". Confirm any live pause in Campaigns Management.`,
                                          });
                                        }}
                                        className="w-full px-3.5 py-2 hover:bg-[#FFF4D6] text-[#B7791F] font-medium block"
                                      >
                                        Review Pause Recommendation
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Inspect Creative Lightbox */}
      {inspectCreativeRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#081A3B]/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 max-w-md w-full space-y-4 shadow-xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0B1A3E]">
                {inspectCreativeRow.conceptLabel} ·{" "}
                {inspectCreativeRow.conceptName}
              </h3>
              <button
                type="button"
                onClick={() => setInspectCreativeRow(null)}
                className="text-xs font-semibold text-[#687184] hover:text-[#0B1A3E]"
              >
                Close
              </button>
            </div>
            {inspectCreativeRow.imageUrl && (
              <img
                src={inspectCreativeRow.imageUrl}
                alt={inspectCreativeRow.conceptName}
                className="w-full rounded-[14px] border border-[#E3E8F2] object-cover max-h-[340px]"
              />
            )}
            <div className="flex items-center justify-between text-xs text-[#687184]">
              <span>Leads: {inspectCreativeRow.leads}</span>
              <span>
                CTR:{" "}
                {inspectCreativeRow.ctrPct !== null
                  ? `${inspectCreativeRow.ctrPct}%`
                  : "—"}
              </span>
              <span>Spend: ₹{inspectCreativeRow.spendInr.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>
      )}

      {/* Recommendation Review & Confirmation Modal */}
      <RecommendationReviewModal
        recommendation={activeRecModal}
        availableWalletInr={data?.walletSummary.availableInr || 0}
        isDemoAccount={Boolean(data?.isDemoAccount)}
        isApplying={isApplyingRec}
        applyError={applyError}
        onClose={() => setActiveRecModal(null)}
        onOpenAddFunds={(shortfall) => {
          setActiveRecModal(null);
          setAddFundsShortfall(shortfall);
          setShowAddFundsModal(true);
        }}
        onConfirmApply={handleConfirmApplyRecommendation}
      />

      {/* Existing Wallet Razorpay Add Funds Modal */}
      <AddFundsCheckoutModal
        isOpen={showAddFundsModal}
        onClose={() => setShowAddFundsModal(false)}
        initialAmountInput={
          addFundsShortfall > 0 ? String(addFundsShortfall) : ""
        }
        minTopUpPaise={walletLimits.minTopUpPaise}
        maxTopUpPaise={walletLimits.maxTopUpPaise}
        gateway={gateway}
        onWalletUpdated={async () => {
          await fetchAdvisorData({
            range: rangeKey,
            campaignId: selectedCampaignId,
          });
        }}
      />
    </main>
  );
}

function MetricSummaryCard({
  icon,
  label,
  value,
  delta,
  subtext,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  delta: PerformanceAdvisorPayload["metrics"]["leads"]["delta"];
  subtext: string;
}) {
  return (
    <div className="bg-white border border-[#E3E8F2] rounded-[16px] p-4 shadow-[0_6px_20px_rgba(8,26,59,0.03)] space-y-1.5">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[#687184]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-display text-xl font-bold text-[#0B1A3E]">
          {value}
        </span>
        {delta && (
          <span
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
              delta.positiveIsGood
                ? "bg-[#E4F7EC] text-[#16865C]"
                : "bg-[#FDEBEC] text-[#DC3545]"
            }`}
          >
            {delta.isPositive ? (
              <TrendingUp className="w-2.5 h-2.5" />
            ) : (
              <TrendingDown className="w-2.5 h-2.5" />
            )}
            <span>{delta.valueText}</span>
          </span>
        )}
      </div>
      <p className="text-[11px] text-[#687184] truncate" title={subtext}>
        {subtext}
      </p>
    </div>
  );
}
