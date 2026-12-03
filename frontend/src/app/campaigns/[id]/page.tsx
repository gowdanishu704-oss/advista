"use client";

import React, { useState, useEffect, Suspense, useMemo } from "react";
import Link from "next/link";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import {
  CampaignItem,
  PeriodAnalytics,
  DailyPerformancePoint,
  WeeklyLeadPoint,
} from "@/lib/campaignsData";
import {
  ArrowLeft,
  Copy,
  Pause,
  Play,
  CheckCircle2,
  CheckCheck,
  AlertCircle,
  X,
  ExternalLink,
  MoreHorizontal,
  Calendar,
  Eye,
  MousePointer2,
  ShoppingBag,
  DollarSign,
  TrendingUp,
  Target,
  Users,
  Clock,
  ShieldCheck,
  Check,
  Download,
  ChevronDown,
  Sparkles,
} from "lucide-react";

// Platform Icon Components
function MetaIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function FacebookCircleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        d="M15.5 12.05h-2.2v8.45h-3.5v-8.45H8v-3h1.8V7.3C9.8 5.4 10.9 4 13.5 4h2.4v3h-1.5c-1 0-1.2.5-1.2 1.2v1.05h2.8l-.5 2.8z"
        fill="white"
      />
    </svg>
  );
}

function InstagramCircleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="12" fill="url(#ig-grad)" />
      <path
        d="M12 6.8c1.7 0 1.9 0 2.5.1.7.1 1.1.2 1.4.3.4.2.7.4.9.7.3.3.5.6.7.9.1.3.3.7.3 1.4.1.6.1.8.1 2.5s0 1.9-.1 2.5c-.1.7-.2 1.1-.3 1.4-.2.4-.4.7-.7.9-.3.3-.6.5-.9.7-.3.1-.7.3-1.4.3-.6.1-.8.1-2.5.1s-1.9 0-2.5-.1c-.7-.1-1.1-.2-1.4-.3-.4-.2-.7-.4-.9-.7-.3-.3-.5-.6-.7-.9-.1-.3-.3-.7-.3-1.4-.1-.6-.1-.8-.1-2.5s0-1.9.1-2.5c.1-.7.2-1.1.3-1.4.2-.4.4-.7.7-.9.3-.3.6-.5.9-.7.3-.1.7-.3 1.4-.3.6-.1.8-.1 2.5-.1zm0-1.6c-1.7 0-2 .01-2.7.04-.7.03-1.2.14-1.6.3-.5.2-.9.4-1.3.8-.4.4-.6.8-.8 1.3-.16.4-.27.9-.3 1.6-.03.7-.04 1-.04 2.7s.01 2 .04 2.7c.03.7.14 1.2.3 1.6.2.5.4.9.8 1.3.4.4.8.6 1.3.8.4.16.9.27 1.6.3.7.03 1 .04 2.7.04s2-.01 2.7-.04c.7-.03 1.2-.14 1.6-.3.5-.2.9-.4 1.3-.8.4-.4.6-.8.8-1.3.16-.4.27-.9.3-1.6.03-.7.04-1 .04-2.7s-.01-2-.04-2.7c-.03-.7-.14-1.2-.3-1.6-.2-.5-.4-.9-.8-1.3-.4-.4-.8-.6-1.3-.8-.4-.16-.9-.27-1.6-.3-.7-.03-1-.04-2.7-.04z"
        fill="white"
      />
      <circle cx="12" cy="12" r="2.8" stroke="white" strokeWidth="1.2" fill="none" />
      <circle cx="15.8" cy="8.2" r="0.7" fill="white" />
      <defs>
        <linearGradient id="ig-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F58529" />
          <stop offset="0.5" stopColor="#DD2A7B" />
          <stop offset="1" stopColor="#8134AF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function GoogleCircleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#E9F2FF" stroke="#E3E8F2" />
      <path
        d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.067 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
        fill="#EA4335"
      />
    </svg>
  );
}

type ActiveTab = "Overview" | "Performance" | "Creative" | "Activity";
type DateRangeOption = "Last 30 days" | "Last 7 days" | "Last 90 days";

interface CampaignDetailsProps {
  initialTab?: ActiveTab;
}

export function CampaignDetailsContent({ initialTab }: CampaignDetailsProps) {
  const router = useRouter();
  const routeParams = useParams();
  const searchParams = useSearchParams();
  const campaignId = (routeParams?.id as string) || "";

  const tabQuery = searchParams.get("tab");
  const defaultTab: ActiveTab = initialTab || (tabQuery === "performance" ? "Performance" : tabQuery === "creative" ? "Creative" : tabQuery === "activity" ? "Activity" : "Overview");

  const [campaign, setCampaign] = useState<CampaignItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>(defaultTab);
  const [selectedDateRange, setSelectedDateRange] = useState<DateRangeOption>("Last 30 days");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Chart Tooltip Hover State
  const [hoveredPoint, setHoveredPoint] = useState<DailyPerformancePoint | null>(null);
  const [hoveredWeek, setHoveredWeek] = useState<WeeklyLeadPoint | null>(null);

  // Modal State
  const [modalType, setModalType] = useState<"pause" | "resume" | "complete" | "duplicate" | null>(null);
  const [duplicateName, setDuplicateName] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  // Sync tab if initialTab changes
  useEffect(() => {
    if (initialTab) {
      const timer = setTimeout(() => setActiveTab(initialTab), 0);
      return () => clearTimeout(timer);
    }
  }, [initialTab]);

  const loadCampaignFromApi = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/campaigns/${campaignId}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          setCampaign(json.data);
          setIsDemoMode(Boolean(json.isDemoMode));
          return;
        }
      }
      const listRes = await fetch("/api/v1/campaigns", { cache: "no-store" });
      if (listRes.ok) {
        const listJson = await listRes.json();
        const found = (listJson.data || []).find(
          (c: CampaignItem) => c.id === campaignId || c.code === campaignId
        );
        setCampaign(found || null);
        setIsDemoMode(Boolean(listJson.isDemoMode));
      }
    } catch (e) {
      console.error("Failed to load campaign details", e);
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  // Load Campaign by ID
  useEffect(() => {
    const timer = setTimeout(() => {
      if (campaignId) {
        void loadCampaignFromApi();
      } else {
        setLoading(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [campaignId, loadCampaignFromApi]);

  const handleSimulateCampaign = async () => {
    if (!campaign) return;
    setIsSimulating(true);
    try {
      const res = await fetch("/api/v1/demo/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: campaign.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setToastMessage(json?.error?.message || "Unable to simulate activity for this campaign.");
        return;
      }
      if (json.campaign) setCampaign(json.campaign);
      window.dispatchEvent(new Event("advista_notifications_updated"));
      setToastMessage(
        `[DEMO] Simulated ₹${json.addedSpendRupees?.toLocaleString("en-IN")} spend & ${json.newLeads?.length || 0} lead(s).`
      );
    } catch {
      setToastMessage("Failed to simulate campaign delivery.");
    } finally {
      setIsSimulating(false);
    }
  };

  // Toast Auto-Dismiss
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Current Analytics based on Selected Date Range
  const analytics: PeriodAnalytics = useMemo(() => {
    if (!campaign) {
      return {
        spend: 18000,
        impressions: 84200,
        clicks: 2640,
        leads: 56,
        costPerLead: 321.43,
        reach: 68400,
        ctr: 3.14,
        cpc: 6.82,
        placements: [],
        leadTrend: [],
        performanceOverTime: [],
      };
    }

    if (campaign.periodAnalytics && campaign.periodAnalytics[selectedDateRange]) {
      return campaign.periodAnalytics[selectedDateRange]!;
    }

    // Default fallback to 30 days values matching screenshot
    return {
      spend: campaign.spent,
      impressions: campaign.metrics.impressions,
      clicks: campaign.metrics.clicks,
      leads: campaign.leads,
      costPerLead: campaign.metrics.costPerLead,
      reach: campaign.metrics.reach,
      ctr: campaign.metrics.ctr,
      cpc: campaign.metrics.cpc,
      placements: campaign.placementsBreakdown || [],
      leadTrend: campaign.leadTrend || [],
      performanceOverTime: campaign.performanceOverTime || [],
    };
  }, [campaign, selectedDateRange]);

  // CSV Report Exporter
  const handleExportReport = () => {
    if (!campaign) return;

    try {
      const rows = [
        ["ADVISTA CAMPAIGN PERFORMANCE REPORT"],
        ["Exported At", new Date().toLocaleString()],
        ["Campaign Name", campaign.name],
        ["Campaign ID", campaign.code || campaign.id],
        ["Platform", campaign.platformDisplay || campaign.platform],
        ["Objective", campaign.objective],
        ["Status", campaign.status],
        ["Reporting Period", selectedDateRange],
        [],
        ["PERFORMANCE SUMMARY"],
        ["Metric", "Value"],
        ["Total Spend", `INR ${analytics.spend.toLocaleString("en-IN")}`],
        ["Total Impressions", analytics.impressions.toLocaleString("en-IN")],
        ["Total Clicks", analytics.clicks.toLocaleString("en-IN")],
        ["Attributed Leads", analytics.leads.toString()],
        ["Cost Per Lead (CPL)", `INR ${Math.round(analytics.costPerLead).toLocaleString("en-IN")}`],
        ["Unique Reach", analytics.reach.toLocaleString("en-IN")],
        ["Click-Through Rate (CTR)", `${analytics.ctr}%`],
        ["Cost Per Click (CPC)", `INR ${analytics.cpc.toFixed(2)}`],
        [],
        ["SPEND & LEADS BY PLACEMENT"],
        ["Placement", "Spend (INR)", "Leads Attributed"],
        ...analytics.placements.map((p) => [p.placement, p.spend.toString(), p.leads.toString()]),
        [],
        ["WEEKLY LEAD TREND"],
        ["Period", "Leads"],
        ...analytics.leadTrend.map((t) => [t.week, t.leads.toString()]),
      ];

      const csvContent = "data:text/csv;charset=utf-8," + rows.map((e) => e.join(",")).join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `${campaign.name.toLowerCase().replace(/\s+/g, "_")}_${selectedDateRange.toLowerCase().replace(/\s+/g, "_")}_report.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setToastMessage(`Performance report (${selectedDateRange}) exported successfully as CSV.`);
    } catch (err) {
      console.error(err);
      setToastMessage("Failed to export performance report.");
    }
  };

  const handleOpenModal = (type: "pause" | "resume" | "complete" | "duplicate") => {
    if (!campaign) return;
    if (type === "duplicate") {
      setDuplicateName(`Copy of ${campaign.name}`);
    }
    setModalType(type);
  };

  const handleConfirmAction = async () => {
    if (!campaign || !modalType) return;
    setIsProcessing(true);

    try {
      const payload =
        modalType === "duplicate"
          ? { action: "duplicate", name: duplicateName.trim() || `Copy of ${campaign.name}` }
          : { action: modalType };

      const res = await fetch(`/api/v1/campaigns/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setToastMessage(json?.error?.message || "Failed to execute action.");
        return;
      }

      window.dispatchEvent(new Event("advista_notifications_updated"));

      if (modalType === "duplicate" && json.data?.id) {
        setToastMessage(json.message || `Draft duplicated as "${json.data.name}". Opening draft...`);
        setTimeout(() => {
          router.push(`/campaigns/${json.data.id}`);
        }, 600);
      } else if (json.data) {
        setCampaign(json.data);
        setToastMessage(json.message || "Campaign updated successfully.");
      }
    } catch (err) {
      console.error(err);
      setToastMessage("Failed to execute action. Please try again.");
    } finally {
      setIsProcessing(false);
      setModalType(null);
    }
  };

  if (loading) {
    return (
      <main className="page-container flex-1 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#0867E8] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#687184]">Loading campaign analytics...</p>
        </div>
      </main>
    );
  }

  if (!campaign) {
    return (
      <main className="page-container flex-1">
        <div className="max-w-xl mx-auto bg-white border border-[#E3E8F2] rounded-[14px] p-5 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-[#FFF4D6] text-[#B7791F] flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[#0B1A3E]">Campaign Not Found</h2>
          <p className="text-sm text-[#687184]">
            The requested campaign does not exist or has been removed.
          </p>
          <div className="pt-2">
            <Link
              href="/campaigns"
              className="px-5 py-2.5 rounded-lg bg-[#0867E8] text-white text-xs font-semibold hover:bg-[#0655C4] inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Campaigns</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const platformLabel = campaign.platform === "Meta Ads" ? "Meta" : campaign.platform === "Google Ads" ? "Google" : "Meta • Google";

  // Performance Over Time Chart Coordinates
  const chartPoints = analytics.performanceOverTime;
  const maxSpend = 1250;
  const maxLeads = 10;
  const chartW = 540;
  const chartH = 220;
  const padLeft = 45;
  const padRight = 35;
  const padTop = 20;
  const padBottom = 35;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const getCoordinates = (index: number, total: number, spend: number, leads: number) => {
    const x = padLeft + (index / (total - 1 || 1)) * plotW;
    const ySpend = padTop + plotH - (Math.min(maxSpend, spend) / maxSpend) * plotH;
    const yLeads = padTop + plotH - (Math.min(maxLeads, leads) / maxLeads) * plotH;
    return { x, ySpend, yLeads };
  };

  const spendPointsString = chartPoints
    .map((pt, i) => {
      const { x, ySpend } = getCoordinates(i, chartPoints.length, pt.spend, pt.leads);
      return `${x},${ySpend}`;
    })
    .join(" ");

  const leadsPointsString = chartPoints
    .map((pt, i) => {
      const { x, yLeads } = getCoordinates(i, chartPoints.length, pt.spend, pt.leads);
      return `${x},${yLeads}`;
    })
    .join(" ");

  return (
    <main className="page-container flex-1 min-w-0 bg-[#FFFFFF]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2.5 bg-[#0B1A3E] text-white px-4 py-3 rounded-xl shadow-lg border border-white/10 text-sm animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-[#38EF7D] shrink-0" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 hover:opacity-80 p-0.5"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>
      )}

      {/* 1. Breadcrumb Navigation */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#687184]">
          <Link href="/campaigns" className="text-[#0867E8] hover:underline">
            Campaigns
          </Link>
          <span className="text-[#687184]">/</span>
          <button
            type="button"
            onClick={() => setActiveTab("Overview")}
            className="text-[#0867E8] hover:underline"
          >
            {campaign.name}
          </button>
          {activeTab === "Performance" && (
            <>
              <span className="text-[#687184]">/</span>
              <span className="text-[#0B1A3E] font-semibold">Performance</span>
            </>
          )}
        </div>

        {activeTab === "Overview" && (
          <div>
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0867E8] hover:underline"
            >
              <span>&larr;</span> Back to Campaigns
            </Link>
          </div>
        )}
      </div>

      {/* 2. Header Section */}
      <div className="mt-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
              {activeTab === "Performance" ? "Campaign Performance" : campaign.name}
            </h1>

            {/* In Overview mode, show status pill */}
            {activeTab === "Overview" && (
              <>
                {campaign.status === "Active" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium bg-[#E4F7EC] text-[#16865C] border border-[#C2EBD6]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16865C]" />
                    Active
                  </span>
                )}
                {campaign.status === "Paused" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium bg-[#FFF4D6] text-[#B7791F] border border-[#FDE3B2]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B7791F]" />
                    Paused
                  </span>
                )}
                {campaign.status === "Completed" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium bg-[#F5F5F5] text-[#687184] border border-[#E3E8F2]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#687184]" />
                    Completed
                  </span>
                )}
                {campaign.status === "Under Review" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium bg-[#F5F6FC] text-[#0867E8] border border-[#D0E2FB]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0867E8]" />
                    Under Review
                  </span>
                )}
              </>
            )}
          </div>

          <div className="text-xs sm:text-sm text-[#687184] mt-1 font-normal">
            {campaign.name} &bull; {platformLabel} &bull; {campaign.objective}
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {/* AI Performance Advisor for campaigns created with AI Smart Campaigns */}
          {(campaign as CampaignItem & { strategyId?: string }).strategyId && (
            <Link
              href={`/ai-strategies/${encodeURIComponent(
                (campaign as CampaignItem & { strategyId?: string }).strategyId as string
              )}/performance`}
              className="px-4 py-2 rounded-lg bg-white border border-[#0867E8] text-[#0867E8] hover:bg-[#E9F2FF] text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors shadow-xs"
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Performance Advisor</span>
            </Link>
          )}
          {activeTab === "Performance" ? (
            <>
              {/* Date-Range Selector Dropdown */}
              <div className="relative">
                <select
                  value={selectedDateRange}
                  onChange={(e) => setSelectedDateRange(e.target.value as DateRangeOption)}
                  aria-label="Select reporting date range"
                  className="appearance-none pl-3.5 pr-8 py-2 bg-white border border-[#E3E8F2] rounded-lg text-xs sm:text-sm font-semibold text-[#0B1A3E] hover:bg-[#E9F2FF] transition-colors cursor-pointer shadow-xs"
                >
                  <option value="Last 30 days">Last 30 days</option>
                  <option value="Last 7 days">Last 7 days</option>
                  <option value="Last 90 days">Last 90 days</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#687184] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Export Report Button */}
              <button
                type="button"
                onClick={handleExportReport}
                className="px-4 py-2 rounded-lg bg-white border border-[#0867E8] text-[#0867E8] hover:bg-[#E9F2FF] text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Export Report</span>
              </button>
            </>
          ) : (
            <>
              {/* Duplicate Button */}
              <button
                type="button"
                onClick={() => handleOpenModal("duplicate")}
                className="px-4 py-2 rounded-lg bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>

              {/* Pause / Resume Button */}
              {campaign.status === "Active" ? (
                <button
                  type="button"
                  onClick={() => handleOpenModal("pause")}
                  className="px-4 py-2 rounded-lg bg-white border border-[#0867E8] hover:bg-[#E9F2FF] text-[#0867E8] text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5 fill-current stroke-none" />
                  <span>Pause Campaign</span>
                </button>
              ) : campaign.status === "Paused" ? (
                <button
                  type="button"
                  onClick={() => handleOpenModal("resume")}
                  className="px-4 py-2 rounded-lg bg-white border border-[#0867E8] hover:bg-[#E9F2FF] text-[#0867E8] text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current stroke-none" />
                  <span>Resume Campaign</span>
                </button>
              ) : null}

              {/* Complete Campaign Button */}
              {(campaign.status === "Active" || campaign.status === "Paused") && (
                <button
                  type="button"
                  onClick={() => handleOpenModal("complete")}
                  className="px-3.5 py-2 rounded-lg bg-white border border-[#16865C]/40 hover:bg-[#E4F7EC] text-[#16865C] text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Complete</span>
                </button>
              )}

              {/* Demo Simulate Delivery & Leads Button */}
              {isDemoMode && campaign.status === "Active" && (
                <button
                  type="button"
                  disabled={isSimulating}
                  onClick={handleSimulateCampaign}
                  className="px-3.5 py-2 rounded-lg bg-[#E9F2FF] border border-[#0867E8]/25 hover:bg-[#D9E8FF] text-[#0867E8] text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isSimulating ? "Simulating..." : "Simulate Demo Activity"}</span>
                </button>
              )}
            </>
          )}

          <NotificationBell />
          <UserProfileDropdown className="hidden lg:inline-block" />
        </div>
      </div>

      {/* 3. Performance Summary Cards (Five Cards Matching Screenshot 3) */}
      {activeTab === "Performance" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mt-6">
          {/* Card 1: Featured Navy Card (Spend) */}
          <div className="bg-[#0D1B40] text-white rounded-[14px] p-4 shadow-[0_12px_28px_rgba(8,26,59,0.22)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[12px] bg-white/[0.12] text-white flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-xs text-[#B6C7E3] font-medium">Spend</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
                ₹{analytics.spend.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* Card 2: Impressions */}
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[12px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-xs text-[#687184] font-normal">Impressions</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-[#0B1A3E] tracking-tight mt-0.5">
                {analytics.impressions.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* Card 3: Clicks */}
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[12px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
              <MousePointer2 className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-xs text-[#687184] font-normal">Clicks</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-[#0B1A3E] tracking-tight mt-0.5">
                {analytics.clicks.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* Card 4: Leads */}
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[12px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-xs text-[#687184] font-normal">Leads</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-[#0B1A3E] tracking-tight mt-0.5">
                {analytics.leads}
              </div>
            </div>
          </div>

          {/* Card 5: Cost per Lead */}
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[12px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
              <Target className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-xs text-[#687184] font-normal">Cost per Lead</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-[#0B1A3E] tracking-tight mt-0.5">
                {analytics.leads > 0 ? `₹${Math.round(analytics.costPerLead).toLocaleString("en-IN")}` : "—"}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Overview Four Summary Cards */
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-5">
          <div className="bg-[#0D1B40] text-white rounded-[14px] p-4 sm:p-5 shadow-[0_12px_28px_rgba(8,26,59,0.22)]">
            <div className="text-xs text-[#B6C7E3] font-medium">Amount Spent</div>
            <div className="font-display mt-2 text-2xl sm:text-3xl font-bold text-white tracking-tight">
              ₹{campaign.spent.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
            <div className="text-xs text-[#687184] font-normal">Leads</div>
            <div className="font-display mt-2 text-2xl sm:text-3xl font-bold text-[#0B1A3E] tracking-tight">
              {campaign.leads}
            </div>
          </div>
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
            <div className="text-xs text-[#687184] font-normal">Cost per Lead</div>
            <div className="font-display mt-2 text-2xl sm:text-3xl font-bold text-[#0B1A3E] tracking-tight">
              {campaign.leads > 0 ? `₹${Math.round(campaign.spent / campaign.leads).toLocaleString("en-IN")}` : "—"}
            </div>
          </div>
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
            <div className="text-xs text-[#687184] font-normal">Impressions</div>
            <div className="font-display mt-2 text-2xl sm:text-3xl font-bold text-[#0B1A3E] tracking-tight">
              {campaign.metrics.impressions.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      )}

      {/* 4. Navigation Tabs */}
      <div className="mt-6 border-b border-[#E3E8F2] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-6 sm:gap-8 min-w-max">
          {(["Overview", "Performance", "Creative", "Activity"] as ActiveTab[]).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`pb-3 text-sm font-semibold transition-all relative cursor-pointer ${isActive
                  ? "text-[#0B1A3E]"
                  : "text-[#687184] hover:text-[#0B1A3E] font-medium"
                  }`}
              >
                <span>{tab}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0867E8] rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. TAB CONTENT */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "Overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
          {/* Left Column (Approx 60–65% width) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <h2 className="text-base font-bold text-[#0B1A3E] mb-5">
                Campaign Overview
              </h2>
              <div className="space-y-3.5 text-xs sm:text-sm">
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Campaign ID</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.code || campaign.id}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Platform</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.platformDisplay || (campaign.platform === "Meta Ads" ? "Meta (Facebook & Instagram)" : campaign.platform)}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Objective</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.objective}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Schedule</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.startDate} &ndash; {campaign.endDate}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">
                    {campaign.budgetType === "Daily" ? "Daily Budget" : "Budget Allocation"}
                  </span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    ₹{(campaign.dailyBudget || (campaign.budgetType === "Daily" ? 1000 : Math.round(campaign.budget / 30))).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Total Budget</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    ₹{campaign.budget.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1 items-center">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Delivery</span>
                  <div className="col-span-7 sm:col-span-8">
                    {campaign.status === "Active" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E4F7EC] text-[#16865C] border border-[#C2EBD6]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16865C]" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FFF4D6] text-[#B7791F] border border-[#FDE3B2]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#B7791F]" />
                        {campaign.status}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <h2 className="text-base font-bold text-[#0B1A3E] mb-5">
                Audience &amp; Targeting
              </h2>
              <div className="space-y-3.5 text-xs sm:text-sm">
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Location</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.audience.locationDisplay || `${campaign.audience.city}, ${campaign.audience.state} + 25 km radius`}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Age</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.audience.ageMin}&ndash;{campaign.audience.ageMax}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Gender</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.audience.gender}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Detailed Targeting</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.audience.detailedTargetingDisplay || campaign.audience.interests.join(", ")}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 sm:col-span-4 text-[#687184]">Placements</span>
                  <span className="col-span-7 sm:col-span-8 font-medium text-[#0B1A3E]">
                    {campaign.audience.placementsDisplay || "Advantage+ placements"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (Approx 35–40% width) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <h2 className="text-base font-bold text-[#0B1A3E] mb-4">
                Creative Preview
              </h2>
              <div className="border border-[#E3E8F2] rounded-xl overflow-hidden bg-white shadow-xs">
                <div className="p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#E0EBF7] text-[#0867E8] font-bold text-xs flex items-center justify-center">
                      {campaign.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1A3E] leading-none">
                        {campaign.name}
                      </div>
                      <div className="text-[10px] text-[#687184] mt-0.5 flex items-center gap-1">
                        <span>Sponsored</span>
                        <span>&bull;</span>
                        <span>🌐</span>
                      </div>
                    </div>
                  </div>
                  <button type="button" aria-label="More ad options" className="text-[#687184] hover:text-[#0B1A3E] p-1">
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
                <div className="h-44 bg-[#C8DEFA] relative overflow-hidden flex items-center justify-center select-none">
                  <div className="absolute -bottom-10 -left-10 w-44 h-44 rounded-full bg-[#95BEF5]/60 pointer-events-none" />
                  <div className="absolute top-4 right-4 w-28 h-36 bg-[#A8CCF8]/40 rounded-sm pointer-events-none" />
                </div>
                <div className="p-3.5 bg-white flex items-center justify-between gap-3 border-t border-[#E3E8F2]/60">
                  <div className="truncate pr-2">
                    <span className="text-xs font-semibold text-[#0B1A3E] block truncate">
                      {campaign.creative.headline}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="px-3.5 py-1.5 rounded-md bg-[#0867E8] text-white text-xs font-semibold hover:bg-[#0655C4] transition-colors shrink-0"
                  >
                    {campaign.creative.callToAction || "Learn More"}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <h2 className="text-base font-bold text-[#0B1A3E] mb-5">
                Ad Account &amp; Review
              </h2>
              <div className="space-y-3.5 text-xs sm:text-sm">
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 text-[#687184]">Managed Account</span>
                  <span className="col-span-7 font-medium text-[#0B1A3E]">
                    {campaign.managedAccount || "Meta Account"}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1 items-center">
                  <span className="col-span-5 text-[#687184]">Approval</span>
                  <div className="col-span-7">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E4F7EC] text-[#16865C] border border-[#C2EBD6]">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                      {campaign.approvalStatus || "Approved"}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 py-1">
                  <span className="col-span-5 text-[#687184]">Last synced</span>
                  <span className="col-span-7 font-medium text-[#0B1A3E]">
                    {campaign.lastSynced || "5 min ago"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PERFORMANCE (SCREEN 3 — Matching Screenshot 3 Exact Structure) */}
      {activeTab === "Performance" && (
        <div className="space-y-6 mt-6">
          {/* Main Analytics Row: Performance Over Time (Left) & Campaign Results (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Card: Performance Over Time (Approx 60–65%) */}
            <div className="lg:col-span-8 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] relative">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-base font-bold text-[#0B1A3E]">
                  Performance Over Time
                </h2>

                {/* Legend matching screenshot */}
                <div className="flex items-center gap-4 text-xs font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0867E8] inline-block" />
                    <span className="w-3 h-0.5 bg-[#0867E8] -ml-2 mr-1" />
                    <span className="text-[#0B1A3E]">Spend (₹)</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] inline-block" />
                    <span className="w-3 h-0.5 bg-[#38BDF8] -ml-2 mr-1" />
                    <span className="text-[#0B1A3E]">Leads</span>
                  </div>
                </div>
              </div>

              {/* Hover Tooltip Overlay */}
              {hoveredPoint && (
                <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-[#0B1A3E] text-white px-3 py-1.5 rounded-lg text-xs shadow-lg z-20 pointer-events-none flex items-center gap-3">
                  <span className="font-semibold text-white/90">{hoveredPoint.dayLabel}</span>
                  <span className="text-[#60A5FA]">Spend: ₹{hoveredPoint.spend}</span>
                  <span className="text-[#38BDF8]">Leads: {hoveredPoint.leads}</span>
                </div>
              )}

              {/* Dual-Axis Line Chart SVG */}
              <div className="w-full h-56 sm:h-64 relative overflow-hidden">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-full select-none"
                  preserveAspectRatio="none"
                >
                  {/* Horizontal Grid Lines */}
                  {[0, 1, 2, 3, 4, 5].map((level) => {
                    const y = padTop + (level / 5) * plotH;
                    return (
                      <line
                        key={level}
                        x1={padLeft}
                        y1={y}
                        x2={chartW - padRight}
                        y2={y}
                        stroke="#E3E8F2"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Left Y-Axis Labels: Spend (₹) */}
                  {[
                    { label: "1,250", y: padTop },
                    { label: "1,000", y: padTop + 0.2 * plotH },
                    { label: "750", y: padTop + 0.4 * plotH },
                    { label: "500", y: padTop + 0.6 * plotH },
                    { label: "250", y: padTop + 0.8 * plotH },
                    { label: "0", y: padTop + plotH },
                  ].map((axis, i) => (
                    <text
                      key={i}
                      x={padLeft - 8}
                      y={axis.y + 4}
                      textAnchor="end"
                      className="fill-[#687184] text-[10px] font-sans"
                    >
                      {axis.label}
                    </text>
                  ))}

                  {/* Left Axis Title: Spend (₹) */}
                  <text
                    x={-((padTop + plotH) / 2)}
                    y={12}
                    textAnchor="middle"
                    transform="rotate(-90)"
                    className="fill-[#687184] text-[10px] font-semibold font-sans"
                  >
                    Spend (₹)
                  </text>

                  {/* Right Y-Axis Labels: Leads */}
                  {[
                    { label: "10", y: padTop },
                    { label: "8", y: padTop + 0.2 * plotH },
                    { label: "6", y: padTop + 0.4 * plotH },
                    { label: "4", y: padTop + 0.6 * plotH },
                    { label: "2", y: padTop + 0.8 * plotH },
                    { label: "0", y: padTop + plotH },
                  ].map((axis, i) => (
                    <text
                      key={i}
                      x={chartW - padRight + 8}
                      y={axis.y + 4}
                      textAnchor="start"
                      className="fill-[#687184] text-[10px] font-sans"
                    >
                      {axis.label}
                    </text>
                  ))}

                  {/* Right Axis Title: Leads */}
                  <text
                    x={(padTop + plotH) / 2}
                    y={-(chartW - 6)}
                    textAnchor="middle"
                    transform="rotate(90)"
                    className="fill-[#687184] text-[10px] font-semibold font-sans"
                  >
                    Leads
                  </text>

                  {/* X-Axis Date Labels matching screenshot: 1 Nov, 7 Nov, 14 Nov, 21 Nov, 30 Nov */}
                  {[
                    { label: "1 Nov", ratio: 0 },
                    { label: "7 Nov", ratio: 0.25 },
                    { label: "14 Nov", ratio: 0.5 },
                    { label: "21 Nov", ratio: 0.75 },
                    { label: "30 Nov", ratio: 1 },
                  ].map((dt, i) => {
                    const x = padLeft + dt.ratio * plotW;
                    return (
                      <text
                        key={i}
                        x={x}
                        y={chartH - 8}
                        textAnchor="middle"
                        className="fill-[#687184] text-[11px] font-medium font-sans"
                      >
                        {dt.label}
                      </text>
                    );
                  })}

                  {/* Line 1: Spend (Royal Blue #0867E8) */}
                  <polyline
                    fill="none"
                    stroke="#0867E8"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={spendPointsString}
                  />

                  {/* Line 2: Leads (Sky Blue #38BDF8) */}
                  <polyline
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={leadsPointsString}
                  />

                  {/* Spend Dots */}
                  {chartPoints.map((pt, i) => {
                    const { x, ySpend } = getCoordinates(i, chartPoints.length, pt.spend, pt.leads);
                    return (
                      <circle
                        key={`s-${i}`}
                        cx={x}
                        cy={ySpend}
                        r="3.5"
                        fill="#0867E8"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                        className="cursor-pointer hover:r-5 transition-all"
                        onMouseEnter={() => setHoveredPoint(pt)}
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                    );
                  })}

                  {/* Leads Dots */}
                  {chartPoints.map((pt, i) => {
                    const { x, yLeads } = getCoordinates(i, chartPoints.length, pt.spend, pt.leads);
                    return (
                      <circle
                        key={`l-${i}`}
                        cx={x}
                        cy={yLeads}
                        r="3.5"
                        fill="#38BDF8"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                        className="cursor-pointer hover:r-5 transition-all"
                        onMouseEnter={() => setHoveredPoint(pt)}
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Right Card: Campaign Results (Approx 35–40%) */}
            <div className="lg:col-span-4 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0B1A3E] mb-5">
                  Campaign Results
                </h2>

                <div className="space-y-5">
                  {/* Result 1: Reach */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-[#687184] font-medium">Reach</span>
                      <span className="font-bold text-[#0B1A3E]">
                        {analytics.reach.toLocaleString("en-IN")}
                      </span>
                    </div>
                    {/* Blue progress bar matching screenshot */}
                    <div className="w-full bg-[#E3E8F2] h-2.5 rounded-full overflow-hidden">
                      <div className="bg-[#0867E8] h-2.5 rounded-full w-[80%]" />
                    </div>
                  </div>

                  {/* Result 2: CTR */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-[#687184] font-medium">CTR</span>
                      <span className="font-bold text-[#0B1A3E]">
                        {analytics.ctr.toFixed(2)}%
                      </span>
                    </div>
                    {/* Blue progress bar matching screenshot */}
                    <div className="w-full bg-[#E3E8F2] h-2.5 rounded-full overflow-hidden">
                      <div className="bg-[#0867E8] h-2.5 rounded-full w-[32%]" />
                    </div>
                  </div>

                  {/* Result 3: CPC */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-[#687184] font-medium">CPC</span>
                      <span className="font-bold text-[#0B1A3E]">
                        ₹{analytics.cpc.toFixed(2)}
                      </span>
                    </div>
                    {/* Blue progress bar matching screenshot */}
                    <div className="w-full bg-[#E3E8F2] h-2.5 rounded-full overflow-hidden">
                      <div className="bg-[#0867E8] h-2.5 rounded-full w-[85%]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Reporting update note matching screenshot */}
              <div className="pt-6 text-[11px] text-[#687184] italic">
                Reporting updated 5 min ago
              </div>
            </div>
          </div>

          {/* Bottom Row: Spend & Leads by Placement (Left) & Lead Trend (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Bottom: Spend & Leads by Placement Table */}
            <div className="lg:col-span-7 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <h2 className="text-base font-bold text-[#0B1A3E] mb-4">
                Spend &amp; Leads by Placement
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#E9F2FF] text-[11px] text-[#687184] font-semibold rounded-lg">
                      <th className="py-2.5 px-3 rounded-l-md font-semibold">Placement</th>
                      <th className="py-2.5 px-3 font-semibold text-center sm:text-right">Spend</th>
                      <th className="py-2.5 px-3 rounded-r-md font-semibold text-right">Leads</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8F2]/60">
                    {analytics.placements.map((plc) => (
                      <tr key={plc.id} className="hover:bg-[#E9F2FF]/40 transition-colors">
                        <td className="py-3 px-3 font-medium text-[#0B1A3E] flex items-center gap-2.5">
                          {plc.iconType === "facebook" && <FacebookCircleIcon className="w-4 h-4 shrink-0" />}
                          {plc.iconType === "instagram" && <InstagramCircleIcon className="w-4 h-4 shrink-0" />}
                          {plc.iconType === "google" && <GoogleCircleIcon className="w-4 h-4 shrink-0" />}
                          <span>{plc.placement}</span>
                        </td>
                        <td className="py-3 px-3 text-[#0B1A3E] font-semibold text-center sm:text-right">
                          ₹{plc.spend.toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-3 text-[#0B1A3E] font-semibold text-right">
                          {plc.leads}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Bottom: Lead Trend Bar Chart */}
            <div className="lg:col-span-5 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] relative">
              <h2 className="text-base font-bold text-[#0B1A3E] mb-4">
                Lead Trend
              </h2>

              {/* Hover Tooltip */}
              {hoveredWeek && (
                <div className="absolute top-4 right-4 bg-[#0B1A3E] text-white px-2.5 py-1 rounded text-xs z-10">
                  {hoveredWeek.week}: <strong className="text-[#38BDF8]">{hoveredWeek.leads} leads</strong>
                </div>
              )}

              {/* Bar Chart SVG */}
              <div className="w-full h-44 sm:h-48 relative">
                <svg viewBox="0 0 320 180" className="w-full h-full select-none" preserveAspectRatio="none">
                  {/* Horizontal Gridlines */}
                  {[0, 5, 10, 15, 20].map((val) => {
                    const y = 20 + ((20 - val) / 20) * 125;
                    return (
                      <g key={val}>
                        <line x1="30" y1={y} x2="310" y2={y} stroke="#E3E8F2" strokeDasharray="3 3" strokeWidth="1" />
                        <text x="24" y={y + 3.5} textAnchor="end" className="fill-[#687184] text-[10px] font-sans">
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Left Axis Title */}
                  <text
                    x={-80}
                    y={10}
                    textAnchor="middle"
                    transform="rotate(-90)"
                    className="fill-[#687184] text-[9px] font-semibold font-sans"
                  >
                    Leads
                  </text>

                  {/* Bars for W1, W2, W3, W4 matching screenshot */}
                  {analytics.leadTrend.map((pt, idx) => {
                    const barWidth = 36;
                    const x = 55 + idx * 65;
                    const barHeight = (pt.leads / 20) * 125;
                    const y = 20 + 125 - barHeight;

                    return (
                      <g
                        key={pt.week}
                        className="cursor-pointer group"
                        onMouseEnter={() => setHoveredWeek(pt)}
                        onMouseLeave={() => setHoveredWeek(null)}
                      >
                        {/* Numeric value on top of bar */}
                        <text
                          x={x + barWidth / 2}
                          y={y - 5}
                          textAnchor="middle"
                          className="fill-[#0B1A3E] text-[11px] font-bold font-sans"
                        >
                          {pt.leads}
                        </text>

                        {/* Bar Rect */}
                        <rect
                          x={x}
                          y={y}
                          width={barWidth}
                          height={barHeight}
                          rx="3"
                          ry="3"
                          fill={pt.color || (idx === 0 ? "#14B8A6" : idx === 1 ? "#5AA8FA" : idx === 2 ? "#0867E8" : "#0EA5E9")}
                          className="transition-all hover:opacity-90"
                        />

                        {/* X-axis Label (W1, W2, W3, W4) */}
                        <text
                          x={x + barWidth / 2}
                          y={162}
                          textAnchor="middle"
                          className="fill-[#687184] text-[11px] font-semibold font-sans"
                        >
                          {pt.week}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CREATIVE */}
      {activeTab === "Creative" && (
        <div className="mt-6 space-y-6">
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
            <h2 className="text-base font-bold text-[#0B1A3E] mb-2">
              Campaign Creative Assets &amp; Copy
            </h2>
            <p className="text-xs text-[#687184] mb-6">
              Saved advertising creatives used for this campaign delivery. Published advertisements cannot be modified in-flight to prevent platform review resets.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="p-4 bg-[#E9F2FF] rounded-xl border border-[#E3E8F2]/60 space-y-1">
                  <span className="text-xs font-semibold text-[#687184] block uppercase tracking-wider">
                    Primary Text
                  </span>
                  <p className="text-xs sm:text-sm text-[#0B1A3E] leading-relaxed">
                    {campaign.creative.body}
                  </p>
                </div>

                <div className="p-4 bg-[#E9F2FF] rounded-xl border border-[#E3E8F2]/60 space-y-1">
                  <span className="text-xs font-semibold text-[#687184] block uppercase tracking-wider">
                    Headline
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-[#0B1A3E]">
                    {campaign.creative.headline}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-[#E9F2FF] rounded-xl border border-[#E3E8F2]/60">
                    <span className="text-xs text-[#687184] block">Call to Action</span>
                    <strong className="text-xs font-semibold text-[#0B1A3E] mt-1 block">
                      {campaign.creative.callToAction}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#E9F2FF] rounded-xl border border-[#E3E8F2]/60">
                    <span className="text-xs text-[#687184] block">Placement Format</span>
                    <strong className="text-xs font-semibold text-[#0B1A3E] mt-1 block">
                      {campaign.creative.placement}
                    </strong>
                  </div>
                </div>

                <div className="p-3 bg-[#E9F2FF] rounded-xl border border-[#E3E8F2]/60 space-y-1">
                  <span className="text-xs text-[#687184] block">Destination URL</span>
                  <a
                    href={campaign.creative.destinationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#0867E8] hover:underline flex items-center gap-1 truncate"
                  >
                    <span>{campaign.creative.destinationUrl}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#687184] block uppercase tracking-wider mb-2">
                  Live Feed Render Preview
                </span>
                <div className="border border-[#E3E8F2] rounded-xl overflow-hidden bg-white shadow-xs max-w-sm">
                  <div className="p-3 flex items-center gap-2.5 border-b border-[#E3E8F2]/60">
                    <div className="w-7 h-7 rounded-full bg-[#E0EBF7] text-[#0867E8] font-bold text-xs flex items-center justify-center">
                      {campaign.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1A3E] leading-none">
                        {campaign.name}
                      </div>
                      <div className="text-[10px] text-[#687184] mt-0.5">
                        Sponsored &bull; {campaign.creative.socialHandle || "@advista"}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 text-xs text-[#0B1A3E] leading-relaxed">
                    {campaign.creative.body}
                  </div>

                  <div className="h-40 bg-[#C8DEFA] relative overflow-hidden flex items-center justify-center select-none">
                    <div className="absolute -bottom-8 -left-8 w-36 h-36 rounded-full bg-[#95BEF5]/60" />
                    <div className="absolute top-3 right-3 w-20 h-28 bg-[#A8CCF8]/40 rounded-sm" />
                  </div>

                  <div className="p-3 bg-white flex items-center justify-between border-t border-[#E3E8F2]/60">
                    <span className="text-xs font-semibold text-[#0B1A3E] truncate pr-2">
                      {campaign.creative.headline}
                    </span>
                    <button
                      type="button"
                      className="px-3 py-1 rounded bg-[#0867E8] text-white text-xs font-semibold"
                    >
                      {campaign.creative.callToAction}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ACTIVITY */}
      {activeTab === "Activity" && (
        <div className="mt-6 space-y-6">
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
            <h2 className="text-base font-bold text-[#0B1A3E] mb-1">
              Campaign Activity &amp; Audit Trail
            </h2>
            <p className="text-xs text-[#687184] mb-6">
              Recorded lifecycle actions, platform reviews, and status changes with timestamps.
            </p>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E3E8F2]">
              {(campaign.activities || []).map((act) => (
                <div key={act.id} className="relative">
                  <span
                    className={`absolute -left-6 top-1 w-2.5 h-2.5 rounded-full border-2 border-white ${act.status === "success"
                      ? "bg-[#16865C]"
                      : act.status === "warning"
                        ? "bg-[#B7791F]"
                        : "bg-[#0867E8]"
                      }`}
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <span className="text-sm font-semibold text-[#0B1A3E]">{act.event}</span>
                    <span className="text-xs text-[#687184]">{act.timestamp}</span>
                  </div>
                  <p className="text-xs text-[#687184] mt-1 leading-relaxed">{act.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modals */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] max-w-md w-full p-5 shadow-2xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E3E8F2]">
              <h3 className="text-base font-bold text-[#0B1A3E]">
                {modalType === "pause" && "Pause Campaign"}
                {modalType === "resume" && "Resume Campaign"}
                {modalType === "complete" && "Complete Campaign"}
                {modalType === "duplicate" && "Duplicate Campaign"}
              </h3>
              <button
                onClick={() => setModalType(null)}
                disabled={isProcessing}
                className="text-[#687184] hover:text-[#0B1A3E] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalType === "pause" && (
              <div className="space-y-3">
                <p className="text-sm text-[#687184] leading-relaxed">
                  Are you sure you want to pause delivery for{" "}
                  <strong className="text-[#0B1A3E] font-semibold">{campaign.name}</strong>?
                </p>
                <div className="p-3 bg-[#FFF4D6] border border-[#FDE3B2] rounded-xl text-xs text-[#B7791F] leading-relaxed">
                  Ad impressions will be halted immediately on {campaign.platform}. Any unspent daily budget will remain preserved in your ADVISTA wallet.
                </div>
              </div>
            )}

            {modalType === "resume" && (
              <div className="space-y-3">
                <p className="text-sm text-[#687184] leading-relaxed">
                  Resume live delivery for{" "}
                  <strong className="text-[#0B1A3E] font-semibold">{campaign.name}</strong>?
                </p>
                <div className="p-3 bg-[#E4F7EC] border border-[#C2EBD6] rounded-xl text-xs text-[#16865C] leading-relaxed">
                  Ad impressions will resume immediately across {campaign.platform} targeting settings.
                </div>
              </div>
            )}

            {modalType === "complete" && (
              <div className="space-y-3">
                <p className="text-sm text-[#687184] leading-relaxed">
                  Finalize and complete{" "}
                  <strong className="text-[#0B1A3E] font-semibold">{campaign.name}</strong>?
                </p>
                <div className="p-3 bg-[#E9F2FF] border border-[#D0E2FB] rounded-xl text-xs text-[#0B1A3E] leading-relaxed">
                  Delivery will end cleanly and any unused reserved funds will be released back to your Available Wallet Balance.
                </div>
              </div>
            )}

            {modalType === "duplicate" && (
              <div className="space-y-3">
                <p className="text-sm text-[#687184] leading-relaxed">
                  Create an editable replica of{" "}
                  <strong className="text-[#0B1A3E] font-semibold">{campaign.name}</strong>. The duplicated campaign will be created as a draft and will not be published automatically.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                    New Campaign Name
                  </label>
                  <input
                    type="text"
                    value={duplicateName}
                    onChange={(e) => setDuplicateName(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#E9F2FF] border border-[#E3E8F2] rounded-lg text-sm text-[#0B1A3E] focus:bg-white focus:border-[#0867E8]"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E3E8F2]">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setModalType(null)}
                className="px-4 py-2 bg-white border border-[#E3E8F2] text-xs font-semibold text-[#0B1A3E] hover:bg-[#E9F2FF] rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={handleConfirmAction}
                className={`px-4 py-2 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${modalType === "pause"
                  ? "bg-[#B7791F] hover:bg-[#835300]"
                  : "bg-[#0867E8] hover:bg-[#0655C4]"
                  }`}
              >
                {isProcessing && (
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                <span>
                  {modalType === "pause" && (isProcessing ? "Pausing..." : "Confirm Pause")}
                  {modalType === "resume" && (isProcessing ? "Resuming..." : "Confirm Resume")}
                  {modalType === "complete" && (isProcessing ? "Completing..." : "Confirm Complete")}
                  {modalType === "duplicate" && (isProcessing ? "Creating Draft..." : "Duplicate Draft")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function CampaignDetailsPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <main className="page-container flex-1 flex items-center justify-center">
            <div className="text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#0867E8] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-[#687184]">Loading campaign details...</p>
            </div>
          </main>
        }
      >
        <CampaignDetailsContent />
      </Suspense>
    </AppShell>
  );
}
