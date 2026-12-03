"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { CampaignItem, PlatformType } from "@/lib/campaignsData";
import {
  Plus,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Play,
  Pause,
  Copy,
  Eye,
  Pencil,
  Trash2,
  Megaphone,
  CheckCircle2,
  CheckCheck,
  AlertCircle,
  X,
  RefreshCw,
  Sparkles,
  Users,
  Database,
  Calendar,
  BarChart3,
  Layers,
  Film,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Platform icons
// ---------------------------------------------------------------------------
function MetaIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.9 7.2C4.6 7.2 3 9.2 3 12C3 14.8 4.6 16.8 6.8 16.8C8.5 16.8 9.9 15.6 11.4 13.1L12.6 11C14.1 8.4 15.5 7.2 17.2 7.2C19.4 7.2 21 9.2 21 12C21 14.8 19.4 16.8 17.1 16.8C15.5 16.8 14.2 15.8 12.9 13.9"
        stroke="#0867E8"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GoogleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.63h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.8z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.2 7.2 0 0 1-10.7-3.78H1.36v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.36 14.32a7.2 7.2 0 0 1 0-4.64v-3.1H1.36a12 12 0 0 0 0 10.84l4-3.1z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.8l3.43-3.43A12 12 0 0 0 1.36 6.58l4 3.1A7.17 7.17 0 0 1 12 4.77z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Display helpers (presentation only — stored records are not modified)
// ---------------------------------------------------------------------------
type DisplayStatus =
  | "Active"
  | "Paused"
  | "Completed"
  | "Under Review"
  | "Rejected"
  | "Draft"
  | "Failed";

type ObjectiveLabel = "Lead Generation" | "Engagement" | "Awareness" | "Website Traffic" | "Sales";

type CampaignRecord = CampaignItem & {
  isDraftOnly?: boolean;
  strategyId?: string;
  submissionStatus?: string;
};

const OBJECTIVE_OPTIONS: ObjectiveLabel[] = [
  "Lead Generation",
  "Engagement",
  "Awareness",
  "Website Traffic",
  "Sales",
];

const STATUS_OPTIONS: DisplayStatus[] = [
  "Active",
  "Paused",
  "Under Review",
  "Completed",
  "Draft",
  "Rejected",
  "Failed",
];

const DATE_RANGE_OPTIONS = [
  { value: "all", label: "All Time", days: 0 },
  { value: "7", label: "Last 7 Days", days: 7 },
  { value: "30", label: "Last 30 Days", days: 30 },
  { value: "90", label: "Last 90 Days", days: 90 },
] as const;

const ITEMS_PER_PAGE = 10;

/** Maps equivalent stored objectives to one consistent label. */
function normalizeObjective(raw: string): ObjectiveLabel {
  const v = (raw || "").toLowerCase();
  if (v.includes("lead")) return "Lead Generation";
  if (v.includes("traffic") || v.includes("click")) return "Website Traffic";
  if (v.includes("aware") || v.includes("reach")) return "Awareness";
  if (v.includes("sale") || v.includes("conversion") || v.includes("purchase")) return "Sales";
  return "Engagement"; // engagement, messages
}

function getDisplayStatus(c: CampaignRecord): DisplayStatus {
  if (c.submissionStatus === "failed") return "Failed";
  if (c.approvalStatus === "Rejected") return "Rejected";
  if (c.isDraftOnly) return "Draft";
  return c.status;
}

function parseCampaignDate(value: string | undefined): Date | null {
  if (!value) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t);
}

/** "01 Nov – 30 Nov 2026", or "02 Dec '26 – 01 Jan '27" across years (full dates in tooltip). */
function formatSchedule(startRaw: string, endRaw: string, full = false): string {
  const start = parseCampaignDate(startRaw);
  const end = parseCampaignDate(endRaw);
  const dm = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  const dmy = (d: Date) => `${dm(d)} ${d.getFullYear()}`;
  const dmyShort = (d: Date) => `${dm(d)} '${String(d.getFullYear()).slice(-2)}`;
  if (start && end) {
    if (start.getFullYear() === end.getFullYear()) return `${dm(start)} – ${dmy(end)}`;
    return full ? `${dmy(start)} – ${dmy(end)}` : `${dmyShort(start)} – ${dmyShort(end)}`;
  }
  if (start) return `From ${dmy(start)}`;
  return [startRaw, endRaw].filter(Boolean).join(" – ") || "Schedule not set";
}

/** Total approved budget for utilisation (never the daily figure). */
function getTotalBudget(c: CampaignRecord): number {
  if (c.budget > 0) return c.budget;
  const start = parseCampaignDate(c.startDate);
  const end = parseCampaignDate(c.endDate);
  if (c.dailyBudget && start && end) {
    const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
    return c.dailyBudget * days;
  }
  return 0;
}

function getUtilization(c: CampaignRecord): number {
  const total = getTotalBudget(c);
  if (total <= 0) return 0;
  return Math.round((Math.max(0, c.spent) / total) * 100);
}

/** Leads are meaningful for lead / engagement campaigns, or whenever leads were attributed. */
function leadsAreTracked(c: CampaignRecord): boolean {
  const obj = normalizeObjective(c.objective);
  return obj === "Lead Generation" || obj === "Engagement" || c.leads > 0;
}

function formatInr(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
}

function isVideoUrl(url?: string): boolean {
  return Boolean(url && /\.(mp4|mov|webm)(\?|$)/i.test(url));
}

// ---------------------------------------------------------------------------
// Small presentational components
// ---------------------------------------------------------------------------
const STATUS_STYLES: Record<DisplayStatus, { badge: string; dot: string }> = {
  Active: { badge: "bg-[#E4F7EC] text-[#16865C]", dot: "bg-[#16865C]" },
  Paused: { badge: "bg-[#FFF4D6] text-[#B7791F]", dot: "bg-[#B7791F]" },
  Completed: { badge: "bg-[#EEF0F4] text-[#687184]", dot: "bg-[#687184]" },
  "Under Review": { badge: "bg-[#E9F2FF] text-[#0867E8]", dot: "bg-[#0867E8]" },
  Rejected: { badge: "bg-[#FDEBEC] text-[#DC3545]", dot: "bg-[#DC3545]" },
  Draft: { badge: "bg-[#F1F3F7] text-[#687184]", dot: "bg-[#A3ABBA]" },
  Failed: { badge: "bg-[#FDEBEC] text-[#DC3545]", dot: "bg-[#DC3545]" },
};

function StatusBadge({ status }: { status: DisplayStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 min-[1440px]:px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${s.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />
      {status}
    </span>
  );
}

function PlatformBadge({ platform }: { platform: PlatformType }) {
  const label = platform === "Meta + Google" ? "Meta + Google" : platform;
  return (
    <span className="inline-flex items-center gap-1.5 px-2 min-[1440px]:px-2.5 py-1 rounded-lg bg-[#F5F6FC] border border-[#E3E8F2] text-xs font-semibold text-[#0B1A3E] whitespace-nowrap max-w-full">
      {platform !== "Google Ads" && <MetaIcon className="w-4 h-4 shrink-0" />}
      {platform !== "Meta Ads" && <GoogleIcon className="w-3.5 h-3.5 shrink-0" />}
      <span className="truncate">{label}</span>
    </span>
  );
}

function ObjectiveBadge({ objective }: { objective: string }) {
  return (
    <span className="inline-block px-2 min-[1440px]:px-2.5 py-1 rounded-md bg-[#E9F2FF] text-xs font-medium text-[#0B1A3E] whitespace-nowrap max-w-full truncate align-middle">
      {normalizeObjective(objective)}
    </span>
  );
}

function CampaignThumbnail({ campaign, size }: { campaign: CampaignRecord; size?: number }) {
  const url = campaign.creative?.imageUrl;
  // Without an explicit size: 48px on laptops, 56px on wide screens
  const style = size ? { width: size, height: size } : undefined;
  const sizeCls = size ? "" : "w-12 h-12 min-[1440px]:w-14 min-[1440px]:h-14";
  if (!url) {
    return (
      <div
        style={style}
        className={`rounded-lg bg-[#E9F2FF] border border-[#E3E8F2] text-[#0867E8] flex items-center justify-center shrink-0 ${sizeCls}`}
        aria-label="No creative selected"
      >
        <Megaphone className="w-5 h-5" />
      </div>
    );
  }
  if (isVideoUrl(url)) {
    return (
      <div style={style} className={`rounded-lg bg-[#0B1A3E] text-white flex items-center justify-center shrink-0 ${sizeCls}`} aria-label="Video creative">
        <Film className="w-5 h-5" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      style={style}
      className={`rounded-lg object-cover border border-[#E3E8F2] shrink-0 bg-[#F5F6FC] ${sizeCls}`}
    />
  );
}

function SpendCell({ campaign }: { campaign: CampaignRecord }) {
  const pct = getUtilization(campaign);
  return (
    <div className="min-w-0">
      <div className="text-sm font-semibold text-[#0B1A3E] whitespace-nowrap">{formatInr(campaign.spent)}</div>
      <div className="mt-1.5 flex items-center gap-2" title={`${pct}% of ${formatInr(getTotalBudget(campaign))} budget spent`}>
        <div className="h-1.5 flex-1 max-w-[110px] rounded-full bg-[#E3E8F2] overflow-hidden">
          <div className="h-full rounded-full bg-[#0867E8]" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
        <span className="text-[11px] font-medium text-[#687184] tabular-nums">{pct}%</span>
      </div>
    </div>
  );
}

function LeadsValue({ campaign }: { campaign: CampaignRecord }) {
  if (!leadsAreTracked(campaign)) {
    return (
      <span className="text-sm font-medium text-[#A3ABBA]" title="Leads aren't tracked for this objective">
        —
      </span>
    );
  }
  return <span className="text-sm font-bold text-[#0B1A3E] tabular-nums">{campaign.leads.toLocaleString("en-IN")}</span>;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function CampaignsManagementPage() {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState("All Platforms");
  const [objectiveFilter, setObjectiveFilter] = useState("All Objectives");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [dateRangeFilter, setDateRangeFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  // Reference time for date-range filtering, captured once per visit
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    // Set after mount so the server prerender never depends on the current time
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNowMs(Date.now());
  }, []);

  // Menus & modals
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [actionMenu, setActionMenu] = useState<{
    campaign: CampaignRecord;
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [modalAction, setModalAction] = useState<{
    type: "pause" | "resume" | "complete" | "duplicate" | "edit" | "delete";
    campaign: CampaignItem;
  } | null>(null);
  const [duplicateName, setDuplicateName] = useState("");
  const [editName, setEditName] = useState("");
  const [editBudget, setEditBudget] = useState<number>(0);
  const [editDailyBudget, setEditDailyBudget] = useState<number>(0);
  const [isActionProcessing, setIsActionProcessing] = useState(false);
  const createMenuRef = useRef<HTMLDivElement>(null);

  const loadCampaignsFromApi = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/campaigns", { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/login?redirect=/campaigns");
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.data)) {
        setCampaigns(json.data);
        setIsDemoMode(Boolean(json.isDemoMode));
        setLoadError(null);
      } else {
        setLoadError(json?.error?.message || "Unable to load campaigns.");
      }
    } catch {
      setLoadError("Network error while loading campaigns.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCampaignsFromApi();
  }, [loadCampaignsFromApi]);

  const handleSimulateDemoActivity = async (campaignId?: string) => {
    setIsSimulating(true);
    try {
      const res = await fetch("/api/v1/demo/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(campaignId ? { campaignId } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setToastMessage(json?.error?.message || "Unable to simulate demo activity.");
        return;
      }
      await loadCampaignsFromApi();
      window.dispatchEvent(new Event("advista_notifications_updated"));
      setToastMessage(
        `[DEMO] Simulated ₹${json.addedSpendRupees?.toLocaleString("en-IN")} spend, ${json.addedImpressions?.toLocaleString("en-IN")} impressions & ${json.newLeads?.length || 0} lead(s) for "${json.campaign?.name}".`
      );
    } catch {
      setToastMessage("Failed to simulate demo activity.");
    } finally {
      setIsSimulating(false);
    }
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Close menus on outside click, Escape, scroll or resize
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-action-menu]")) setActionMenu(null);
      if (createMenuRef.current && !createMenuRef.current.contains(target)) setCreateMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActionMenu(null);
        setCreateMenuOpen(false);
      }
    };
    const onScrollOrResize = () => setActionMenu(null);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, []);

  const summary = useMemo(
    () => ({
      total: campaigns.length,
      active: campaigns.filter((c) => getDisplayStatus(c) === "Active").length,
      leads: campaigns.reduce((sum, c) => sum + (c.leads || 0), 0),
      spend: campaigns.reduce((sum, c) => sum + (c.spent || 0), 0),
    }),
    [campaigns]
  );

  const filteredCampaigns = useMemo(() => {
    const range = DATE_RANGE_OPTIONS.find((r) => r.value === dateRangeFilter);
    const now = nowMs ?? 0;
    const rangeStart = nowMs !== null && range && range.days > 0 ? now - range.days * 86400000 : null;
    const q = searchQuery.trim().toLowerCase();

    return campaigns
      .filter((c) => {
        if (q) {
          const haystack = `${c.name} ${normalizeObjective(c.objective)} ${c.objective} ${c.platform}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        if (platformFilter !== "All Platforms") {
          const key = platformFilter === "Meta Ads" ? "meta" : "google";
          if (!c.platform.toLowerCase().includes(key)) return false;
        }
        if (objectiveFilter !== "All Objectives" && normalizeObjective(c.objective) !== objectiveFilter) {
          return false;
        }
        if (statusFilter !== "All Statuses" && getDisplayStatus(c) !== statusFilter) return false;
        if (rangeStart !== null) {
          // Include campaigns whose schedule overlaps the selected period
          const start = parseCampaignDate(c.startDate);
          const end = parseCampaignDate(c.endDate) || start;
          if (start && end && (start.getTime() > now || end.getTime() < rangeStart)) return false;
        }
        return true;
      })
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  }, [campaigns, searchQuery, platformFilter, objectiveFilter, statusFilter, dateRangeFilter, nowMs]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * ITEMS_PER_PAGE;
  const pageCampaigns = filteredCampaigns.slice(pageStart, pageStart + ITEMS_PER_PAGE);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    platformFilter !== "All Platforms" ||
    objectiveFilter !== "All Objectives" ||
    statusFilter !== "All Statuses" ||
    dateRangeFilter !== "all";

  const handleResetFilters = () => {
    setSearchQuery("");
    setPlatformFilter("All Platforms");
    setObjectiveFilter("All Objectives");
    setStatusFilter("All Statuses");
    setDateRangeFilter("all");
    setCurrentPage(1);
  };

  const handleOpenModal = (
    type: "pause" | "resume" | "complete" | "duplicate" | "edit" | "delete",
    campaign: CampaignItem
  ) => {
    setActionMenu(null);
    if (type === "duplicate") {
      setDuplicateName(`Copy of ${campaign.name}`);
    } else if (type === "edit") {
      setEditName(campaign.name);
      setEditBudget(campaign.budget ?? 0);
      setEditDailyBudget(campaign.dailyBudget ?? 0);
    }
    setModalAction({ type, campaign });
  };

  const openActionMenu = (e: React.MouseEvent<HTMLButtonElement>, campaign: CampaignRecord) => {
    e.stopPropagation();
    if (actionMenu?.campaign.id === campaign.id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedHeight = 330;
    const openUp = rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight;
    setActionMenu({
      campaign,
      right: Math.max(8, window.innerWidth - rect.right),
      ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });
  };

  const handleConfirmAction = async () => {
    if (!modalAction) return;
    setIsActionProcessing(true);
    try {
      const { type, campaign } = modalAction;
      if (type === "delete") {
        const res = await fetch(`/api/v1/campaigns/${campaign.id}`, { method: "DELETE" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setToastMessage(json?.error?.message || "Failed to delete campaign.");
          return;
        }
        await loadCampaignsFromApi();
        window.dispatchEvent(new Event("advista_notifications_updated"));
        setToastMessage(json.message || `Campaign "${campaign.name}" was deleted successfully.`);
      } else {
        const payload =
          type === "edit"
            ? {
                action: "edit",
                name: editName.trim() || campaign.name,
                budget: editBudget > 0 ? editBudget : campaign.budget,
                dailyBudget: editDailyBudget > 0 ? editDailyBudget : campaign.dailyBudget,
              }
            : type === "duplicate"
              ? { action: "duplicate", name: duplicateName.trim() || `Copy of ${campaign.name}` }
              : { action: type };
        const res = await fetch(`/api/v1/campaigns/${campaign.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          setToastMessage(json?.error?.message || "Failed to update campaign.");
          return;
        }
        await loadCampaignsFromApi();
        window.dispatchEvent(new Event("advista_notifications_updated"));
        setToastMessage(json.message || `Campaign "${campaign.name}" updated.`);
      }
    } catch (err) {
      console.error(err);
      setToastMessage("Failed to execute action. Please try again.");
    } finally {
      setIsActionProcessing(false);
      setModalAction(null);
    }
  };

  const pageNumbers = useMemo(() => {
    const pages: Array<number | "gap"> = [];
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) pages.push(p);
      else if (pages[pages.length - 1] !== "gap") pages.push("gap");
    }
    return pages;
  }, [totalPages, safePage]);

  const selectCls =
    "h-11 w-full appearance-none pl-3.5 pr-9 rounded-xl bg-white border border-[#E3E8F2] text-sm font-semibold text-[#0B1A3E] cursor-pointer focus:outline-none focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 shadow-[0_1px_2px_rgba(8,26,59,0.03)]";

  const summaryCards = [
    { label: "Total Campaigns", value: summary.total.toLocaleString("en-IN"), icon: Megaphone, tint: "bg-[#E9F2FF] text-[#0867E8]" },
    { label: "Active Campaigns", value: summary.active.toLocaleString("en-IN"), icon: Play, tint: "bg-[#E4F7EC] text-[#16865C]" },
    { label: "Total Leads", value: summary.leads.toLocaleString("en-IN"), icon: Users, tint: "bg-[#E9F2FF] text-[#0867E8]" },
    { label: "Total Ad Spend", value: formatInr(summary.spend), icon: Database, tint: "bg-[#EFEAFD] text-[#6A4BD8]" },
  ];

  const renderActionsButton = (campaign: CampaignRecord) => (
    <button
      type="button"
      data-action-menu
      onClick={(e) => openActionMenu(e, campaign)}
      aria-haspopup="menu"
      aria-expanded={actionMenu?.campaign.id === campaign.id}
      aria-label={`Actions for ${campaign.name}`}
      className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors ${
        actionMenu?.campaign.id === campaign.id
          ? "bg-[#E9F2FF] text-[#0867E8]"
          : "text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC]"
      }`}
    >
      <MoreVertical className="w-[18px] h-[18px]" />
    </button>
  );

  const menuItemCls =
    "w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-[#0B1A3E] hover:bg-[#F5F6FC] transition-colors text-left";

  const renderActionMenu = () => {
    if (!actionMenu) return null;
    const c = actionMenu.campaign;
    const status = getDisplayStatus(c);
    const launched = !c.isDraftOnly;
    return (
      <div
        role="menu"
        data-action-menu
        style={{ position: "fixed", top: actionMenu.top, bottom: actionMenu.bottom, right: actionMenu.right }}
        className="z-50 w-56 bg-white border border-[#E3E8F2] rounded-xl shadow-[0_16px_40px_rgba(8,26,59,0.16)] py-1.5"
      >
        <Link role="menuitem" href={`/campaigns/${c.id}`} className={menuItemCls} onClick={() => setActionMenu(null)}>
          <Eye className="w-4 h-4 text-[#687184]" /> View Campaign
        </Link>
        {launched && (
          <Link role="menuitem" href={`/campaigns/${c.id}/performance`} className={menuItemCls} onClick={() => setActionMenu(null)}>
            <BarChart3 className="w-4 h-4 text-[#687184]" /> View Performance
          </Link>
        )}
        {c.strategyId && (
          <Link
            role="menuitem"
            href={`/ai-strategies/${encodeURIComponent(c.strategyId)}/performance`}
            className={menuItemCls}
            onClick={() => setActionMenu(null)}
          >
            <Sparkles className="w-4 h-4 text-[#0867E8]" /> AI Performance Advisor
          </Link>
        )}
        <div className="my-1 border-t border-[#E3E8F2]" />
        <button role="menuitem" type="button" className={menuItemCls} onClick={() => handleOpenModal("edit", c)}>
          <Pencil className="w-4 h-4 text-[#687184]" /> Edit Campaign
        </button>
        {launched && status === "Active" && (
          <button role="menuitem" type="button" className={menuItemCls} onClick={() => handleOpenModal("pause", c)}>
            <Pause className="w-4 h-4 text-[#B7791F]" /> Pause Campaign
          </button>
        )}
        {launched && status === "Paused" && (
          <button role="menuitem" type="button" className={menuItemCls} onClick={() => handleOpenModal("resume", c)}>
            <Play className="w-4 h-4 text-[#16865C]" /> Resume Campaign
          </button>
        )}
        {launched && (status === "Active" || status === "Paused") && (
          <button role="menuitem" type="button" className={menuItemCls} onClick={() => handleOpenModal("complete", c)}>
            <CheckCheck className="w-4 h-4 text-[#687184]" /> Complete Campaign
          </button>
        )}
        <button role="menuitem" type="button" className={menuItemCls} onClick={() => handleOpenModal("duplicate", c)}>
          <Copy className="w-4 h-4 text-[#687184]" /> Duplicate Campaign
        </button>
        {isDemoMode && launched && status === "Active" && (
          <button
            role="menuitem"
            type="button"
            className={menuItemCls}
            onClick={() => {
              setActionMenu(null);
              void handleSimulateDemoActivity(c.id);
            }}
          >
            <RefreshCw className="w-4 h-4 text-[#0867E8]" /> Simulate Spend &amp; Leads
          </button>
        )}
        <div className="my-1 border-t border-[#E3E8F2]" />
        <button
          role="menuitem"
          type="button"
          className={`${menuItemCls} text-[#DC3545] hover:bg-[#FDEBEC]`}
          onClick={() => handleOpenModal("delete", c)}
        >
          <Trash2 className="w-4 h-4" /> Delete Campaign
        </button>
      </div>
    );
  };

  return (
    <AppShell>
      <main className="page-container">
        {toastMessage && (
          <div className="fixed top-6 right-6 z-[60] flex items-center gap-2.5 bg-[#0B1A3E] text-white px-4 py-3 rounded-xl shadow-lg text-sm max-w-[calc(100vw-3rem)]">
            <CheckCircle2 className="w-4 h-4 text-[#38EF7D] shrink-0" />
            <span>{toastMessage}</span>
            <button type="button" onClick={() => setToastMessage(null)} className="ml-2 hover:opacity-80 p-0.5" aria-label="Dismiss">
              <X className="w-4 h-4 text-white/70" />
            </button>
          </div>
        )}

        {/* 1. Header */}
        <header className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-[28px] sm:text-[32px] font-bold tracking-tight text-[#0B1A3E] leading-tight">
              Campaigns
            </h1>
            <p className="text-sm sm:text-[15px] text-[#687184] mt-1">
              View, manage and track the performance of your advertising campaigns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isDemoMode && (
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => handleSimulateDemoActivity()}
                data-testid="simulate-demo-activity-btn"
                aria-label="Simulate demo activity"
                title="Simulate demo activity"
                className="inline-flex items-center gap-2 h-11 px-3.5 rounded-xl bg-white border border-[#E3E8F2] text-[#0867E8] text-sm font-semibold hover:bg-[#E9F2FF] transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span className="hidden sm:inline">{isSimulating ? "Simulating..." : "Simulate Demo Activity"}</span>
              </button>
            )}
            <NotificationBell />
            <div className="relative" ref={createMenuRef}>
              <button
                type="button"
                onClick={() => setCreateMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={createMenuOpen}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm sm:text-[15px] font-semibold shadow-[0_6px_16px_rgba(8,103,232,0.25)] transition-colors"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Create Campaign</span>
              </button>
              {createMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-[300px] max-w-[calc(100vw-2.5rem)] bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_18px_44px_rgba(8,26,59,0.18)] p-2 z-40"
                >
                  <Link
                    role="menuitem"
                    href="/campaign-builder"
                    className="flex items-start gap-3 p-3 rounded-xl hover:bg-[#F5F6FC] transition-colors"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
                      <Megaphone className="w-4 h-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-[#0B1A3E]">Campaign Builder</span>
                      <span className="block text-xs text-[#687184] mt-0.5">Create a campaign step by step.</span>
                    </span>
                  </Link>
                  <Link
                    role="menuitem"
                    href="/ai-strategies"
                    className="flex items-start gap-3 p-3 rounded-xl hover:bg-[#F5F6FC] transition-colors"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-[#0B1A3E]">
                        AI Smart Campaigns
                        <span className="text-[10px] font-bold bg-[#0867E8] text-white rounded-full px-1.5 py-0.5 leading-none">AI</span>
                      </span>
                      <span className="block text-xs text-[#687184] mt-0.5">Create a campaign using a business description.</span>
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* 2. Summary cards */}
        <section aria-label="Campaign summary" className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white border border-[#E3E8F2] rounded-[14px] px-5 py-4 shadow-[0_6px_20px_rgba(8,26,59,0.04)] flex items-center gap-4 min-w-0"
              >
                <span className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${card.tint}`}>
                  <Icon className="w-5 h-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#687184] truncate">{card.label}</p>
                  <p className="font-display text-2xl sm:text-[26px] font-bold text-[#0B1A3E] leading-tight mt-0.5 truncate tabular-nums">
                    {loading ? "—" : card.value}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* 3. Search & filters */}
        <section aria-label="Search and filters" className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] basis-[280px]">
            <Search className="w-[18px] h-[18px] text-[#687184] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search campaigns..."
              aria-label="Search campaigns"
              className="h-11 w-full pl-10 pr-9 rounded-xl bg-white border border-[#E3E8F2] text-sm text-[#0B1A3E] placeholder-[#687184] focus:outline-none focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 shadow-[0_1px_2px_rgba(8,26,59,0.03)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#687184] hover:text-[#0B1A3E]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {[
            {
              label: "Filter by platform",
              value: platformFilter,
              set: setPlatformFilter,
              options: ["All Platforms", "Meta Ads", "Google Ads"],
            },
            {
              label: "Filter by objective",
              value: objectiveFilter,
              set: setObjectiveFilter,
              options: ["All Objectives", ...OBJECTIVE_OPTIONS],
            },
            {
              label: "Filter by status",
              value: statusFilter,
              set: setStatusFilter,
              options: ["All Statuses", ...STATUS_OPTIONS],
            },
          ].map((f) => (
            <div key={f.label} className="relative w-[calc(50%-6px)] sm:w-[165px]">
              <select
                value={f.value}
                aria-label={f.label}
                onChange={(e) => {
                  f.set(e.target.value);
                  setCurrentPage(1);
                }}
                className={selectCls}
              >
                {f.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#0B1A3E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          ))}

          <div className="relative w-[calc(50%-6px)] sm:w-[175px]">
            <Calendar className="w-4 h-4 text-[#0B1A3E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={dateRangeFilter}
              aria-label="Filter by date range"
              onChange={(e) => {
                setDateRangeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={`${selectCls} pl-10`}
            >
              {DATE_RANGE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#0B1A3E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-11 px-3.5 rounded-xl text-sm font-semibold text-[#0867E8] hover:bg-[#E9F2FF] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </section>

        {/* 4. Campaigns list */}
        <section
          aria-label="Campaigns"
          className="mt-5 bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_4px_16px_rgba(13,27,64,0.04)] overflow-hidden"
        >
          {loading ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#0867E8] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-[#687184]">Loading campaigns...</p>
            </div>
          ) : loadError ? (
            <div className="p-12 text-center space-y-3">
              <AlertCircle className="w-7 h-7 text-[#DC3545] mx-auto" />
              <p className="text-sm font-semibold text-[#DC3545]">{loadError}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadCampaignsFromApi();
                }}
                className="px-4 py-2 rounded-lg border border-[#0867E8] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF]"
              >
                Retry
              </button>
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center mx-auto">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B1A3E]">No campaigns found</h3>
                <p className="text-sm text-[#687184] mt-1 max-w-md mx-auto">
                  {hasActiveFilters
                    ? "No campaigns match your search or filters."
                    : "You haven't created any campaigns yet."}
                </p>
              </div>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] rounded-lg"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCreateMenuOpen(true);
                  }}
                  className="px-4 py-2 bg-[#0867E8] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Campaign
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop table (≥1280px) */}
              <div className="hidden xl:block w-full min-w-0 overflow-x-auto">
                <table className="w-full table-fixed border-collapse text-left">
                  <colgroup>
                    <col style={{ width: "29%" }} />
                    <col style={{ width: "13.2%" }} />
                    <col style={{ width: "13.8%" }} />
                    <col style={{ width: "8.2%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "4.9%" }} />
                    <col style={{ width: "12.5%" }} />
                    <col style={{ width: "52px" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#F1F4FA] text-[13px] font-semibold text-[#0B1A3E]">
                      <th scope="col" className="py-3.5 pl-4 min-[1440px]:pl-5 pr-2.5">Campaign</th>
                      <th scope="col" className="py-3.5 px-2.5 min-[1440px]:px-3">Platform</th>
                      <th scope="col" className="py-3.5 px-2.5 min-[1440px]:px-3">Objective</th>
                      <th scope="col" className="py-3.5 px-2.5 min-[1440px]:px-3">Budget</th>
                      <th scope="col" className="py-3.5 px-2.5 min-[1440px]:px-3">Ad Spend</th>
                      <th scope="col" className="py-3.5 px-2.5 min-[1440px]:px-3">Leads</th>
                      <th scope="col" className="py-3.5 px-2.5 min-[1440px]:px-3">Status</th>
                      <th scope="col" className="py-3.5 pl-1 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageCampaigns.map((c) => {
                      const schedule = formatSchedule(c.startDate, c.endDate);
                      return (
                        <tr key={c.id} className="border-t border-[#E3E8F2] hover:bg-[#F8FAFE] transition-colors">
                          <td className="py-3.5 pl-4 min-[1440px]:pl-5 pr-2.5 align-middle">
                            <div className="flex items-center gap-3 min-w-0">
                              <CampaignThumbnail campaign={c} />
                              <div className="flex-1 min-w-0">
                                <Link
                                  href={`/campaigns/${c.id}`}
                                  title={c.name}
                                  className="block truncate text-[15px] font-semibold text-[#0B1A3E] hover:text-[#0867E8] transition-colors"
                                >
                                  {c.name}
                                </Link>
                                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#687184] min-w-0" title={`${formatSchedule(c.startDate, c.endDate, true)} · ${c.budgetType}`}>
                                  <Calendar className="w-3.5 h-3.5 shrink-0 hidden min-[1440px]:block" />
                                  <span className="truncate">{schedule}</span>
                                  <span className="shrink-0 whitespace-nowrap">· {c.budgetType}</span>
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-2.5 min-[1440px]:px-3 align-middle overflow-hidden">
                            <PlatformBadge platform={c.platform} />
                          </td>
                          <td className="py-3.5 px-2.5 min-[1440px]:px-3 align-middle overflow-hidden">
                            <ObjectiveBadge objective={c.objective} />
                          </td>
                          <td className="py-3.5 px-2.5 min-[1440px]:px-3 align-middle text-sm font-semibold text-[#0B1A3E] whitespace-nowrap tabular-nums">
                            {formatInr(getTotalBudget(c))}
                          </td>
                          <td className="py-3.5 px-2.5 min-[1440px]:px-3 align-middle">
                            <SpendCell campaign={c} />
                          </td>
                          <td className="py-3.5 px-2.5 min-[1440px]:px-3 align-middle">
                            <LeadsValue campaign={c} />
                          </td>
                          <td className="py-3.5 px-2.5 min-[1440px]:px-3 align-middle">
                            <StatusBadge status={getDisplayStatus(c)} />
                          </td>
                          <td className="py-3.5 pl-1 pr-3 align-middle text-right">{renderActionsButton(c)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Tablet & mobile cards (<1280px) */}
              <ul className="xl:hidden grid grid-cols-1 md:grid-cols-2">
                {pageCampaigns.map((c) => (
                  <li key={c.id} className="bg-white p-4 min-w-0 border-b border-[#E3E8F2] md:odd:border-r">
                    <div className="flex items-start gap-3 min-w-0">
                      <CampaignThumbnail campaign={c} size={52} />
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/campaigns/${c.id}`}
                          title={c.name}
                          className="block truncate text-[15px] font-semibold text-[#0B1A3E] hover:text-[#0867E8]"
                        >
                          {c.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#687184] truncate">
                          {formatSchedule(c.startDate, c.endDate)} · {c.budgetType}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <PlatformBadge platform={c.platform} />
                          <StatusBadge status={getDisplayStatus(c)} />
                        </div>
                      </div>
                      <div className="shrink-0 -mr-1 -mt-1">{renderActionsButton(c)}</div>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-3 rounded-xl bg-[#F5F6FC] px-3 py-2.5">
                      <div className="min-w-0">
                        <dt className="text-[11px] text-[#687184]">Budget</dt>
                        <dd className="text-sm font-semibold text-[#0B1A3E] truncate tabular-nums">{formatInr(getTotalBudget(c))}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] text-[#687184]">Ad Spend</dt>
                        <dd className="min-w-0">
                          <SpendCell campaign={c} />
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] text-[#687184]">Leads</dt>
                        <dd>
                          <LeadsValue campaign={c} />
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-[11px] text-[#687184]">{normalizeObjective(c.objective)}</p>
                  </li>
                ))}
              </ul>

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E3E8F2]">
                <p className="text-sm text-[#687184]">
                  Showing {pageStart + 1}–{Math.min(filteredCampaigns.length, pageStart + ITEMS_PER_PAGE)} of{" "}
                  {filteredCampaigns.length} {filteredCampaigns.length === 1 ? "campaign" : "campaigns"}
                </p>
                <nav aria-label="Pagination" className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage(safePage - 1)}
                    aria-label="Previous page"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E3E8F2] bg-white text-[#0B1A3E] hover:bg-[#F5F6FC] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {pageNumbers.map((p, i) =>
                    p === "gap" ? (
                      <span key={`gap-${i}`} className="w-6 text-center text-sm text-[#687184]">
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setCurrentPage(p)}
                        aria-current={p === safePage ? "page" : undefined}
                        className={`w-9 h-9 rounded-lg text-sm font-semibold transition-colors ${
                          p === safePage
                            ? "bg-[#0867E8] text-white"
                            : "border border-[#E3E8F2] bg-white text-[#0B1A3E] hover:bg-[#F5F6FC]"
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage(safePage + 1)}
                    aria-label="Next page"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E3E8F2] bg-white text-[#0B1A3E] hover:bg-[#F5F6FC] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </nav>
              </div>
            </>
          )}
        </section>

        {renderActionMenu()}

        {/* 6. Confirmation & Edit/Delete Modals */}
        {modalAction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] max-w-md w-full p-5 shadow-2xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-[#E3E8F2]">
                <h3 className="text-base font-bold text-[#0B1A3E]">
                  {modalAction.type === "pause" && "Pause Campaign"}
                  {modalAction.type === "resume" && "Resume Campaign"}
                  {modalAction.type === "complete" && "Complete Campaign"}
                  {modalAction.type === "edit" && "Edit Campaign"}
                  {modalAction.type === "delete" && "Delete Campaign"}
                  {modalAction.type === "duplicate" && "Duplicate Campaign"}
                </h3>
                <button
                  onClick={() => setModalAction(null)}
                  disabled={isActionProcessing}
                  className="text-[#687184] hover:text-[#0B1A3E] p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Pause / Hold Confirmation Body */}
              {modalAction.type === "pause" && (
                <div className="space-y-3">
                  <p className="text-sm text-[#687184] leading-relaxed">
                    Are you sure you want to pause{" "}
                    <strong className="text-[#0B1A3E] font-semibold">
                      {modalAction.campaign.name}
                    </strong>
                    ?
                  </p>
                  <div className="p-3 bg-[#FFF4D6] border border-[#FDE3B2] rounded-xl text-xs text-[#B7791F] leading-relaxed">
                    Ad delivery will be temporarily paused on {modalAction.campaign.platform}. Any unspent wallet funds remain securely in your account. You can reactivate this campaign anytime.
                  </div>
                </div>
              )}

              {/* Resume / Active Confirmation Body */}
              {modalAction.type === "resume" && (
                <div className="space-y-3">
                  <p className="text-sm text-[#687184] leading-relaxed">
                    Reactivate delivery for{" "}
                    <strong className="text-[#0B1A3E] font-semibold">
                      {modalAction.campaign.name}
                    </strong>
                    ?
                  </p>
                  <div className="p-3 bg-[#E4F7EC] border border-[#C2EBD6] rounded-xl text-xs text-[#16865C] leading-relaxed">
                    Ad impressions will become active immediately on {modalAction.campaign.platform} within your configured budget of ₹{modalAction.campaign.budget.toLocaleString("en-IN")}.
                  </div>
                </div>
              )}

              {/* Complete Campaign Confirmation Body */}
              {modalAction.type === "complete" && (
                <div className="space-y-3">
                  <p className="text-sm text-[#687184] leading-relaxed">
                    Mark{" "}
                    <strong className="text-[#0B1A3E] font-semibold">
                      {modalAction.campaign.name}
                    </strong>{" "}
                    as Completed?
                  </p>
                  <div className="p-3 bg-[#E9F2FF] border border-[#D0E2FB] rounded-xl text-xs text-[#0B1A3E] leading-relaxed">
                    Delivery will stop permanently for this campaign, and any unused reserved wallet funds will be automatically released back to your Available Wallet Balance.
                  </div>
                </div>
              )}

              {/* Edit Campaign Body */}
              {modalAction.type === "edit" && (
                <div className="space-y-3.5">
                  <p className="text-xs text-[#687184] leading-relaxed">
                    Update the essential details and budget limits for this campaign.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1">
                      Campaign Name
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[#E9F2FF] border border-[#E3E8F2] rounded-lg text-sm text-[#0B1A3E] focus:bg-white focus:border-[#0867E8] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1">
                        Daily Budget (₹)
                      </label>
                      <input
                        type="number"
                        min="100"
                        step="100"
                        value={editDailyBudget}
                        onChange={(e) => setEditDailyBudget(Number(e.target.value))}
                        className="w-full px-3.5 py-2 bg-[#E9F2FF] border border-[#E3E8F2] rounded-lg text-sm text-[#0B1A3E] focus:bg-white focus:border-[#0867E8] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1">
                        Total Budget (₹)
                      </label>
                      <input
                        type="number"
                        min="500"
                        step="500"
                        value={editBudget}
                        onChange={(e) => setEditBudget(Number(e.target.value))}
                        className="w-full px-3.5 py-2 bg-[#E9F2FF] border border-[#E3E8F2] rounded-lg text-sm text-[#0B1A3E] focus:bg-white focus:border-[#0867E8] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#E9F2FF] border border-[#E3E8F2] rounded-lg text-[11px] text-[#687184]">
                    Platform: <strong className="text-[#0B1A3E]">{modalAction.campaign.platform}</strong> • Current Status: <strong className="text-[#0B1A3E]">{modalAction.campaign.status}</strong>
                  </div>
                </div>
              )}

              {/* Delete Campaign Body */}
              {modalAction.type === "delete" && (
                <div className="space-y-3">
                  <p className="text-sm text-[#687184] leading-relaxed">
                    Are you sure you want to permanently delete{" "}
                    <strong className="text-[#0B1A3E] font-semibold">
                      {modalAction.campaign.name}
                    </strong>
                    ?
                  </p>
                  <div className="p-3 bg-[#FDEBEC] border border-[#FECDCA] rounded-xl text-xs text-[#DC3545] leading-relaxed">
                    This action cannot be undone. All delivery data, leads metrics, and campaign settings associated with this campaign will be removed from your dashboard.
                  </div>
                </div>
              )}

              {/* Duplicate Body */}
              {modalAction.type === "duplicate" && (
                <div className="space-y-3">
                  <p className="text-sm text-[#687184] leading-relaxed">
                    Create a replica of{" "}
                    <strong className="text-[#0B1A3E] font-semibold">
                      {modalAction.campaign.name}
                    </strong>{" "}
                    with the same targeting, budget allocation, and creative assets.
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

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E3E8F2]">
                <button
                  type="button"
                  disabled={isActionProcessing}
                  onClick={() => setModalAction(null)}
                  className="px-4 py-2 bg-white border border-[#E3E8F2] text-xs font-semibold text-[#0B1A3E] hover:bg-[#E9F2FF] rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={isActionProcessing}
                  onClick={handleConfirmAction}
                  className={`px-4 py-2 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                    modalAction.type === "pause"
                      ? "bg-[#B7791F] hover:bg-[#835300]"
                      : modalAction.type === "delete"
                      ? "bg-[#DC3545] hover:bg-[#B42318]"
                      : modalAction.type === "resume"
                      ? "bg-[#16865C] hover:bg-[#085D38]"
                      : "bg-[#0867E8] hover:bg-[#0655C4]"
                  }`}
                >
                  {isActionProcessing && (
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  <span>
                    {modalAction.type === "pause" && (isActionProcessing ? "Pausing..." : "Confirm Pause")}
                    {modalAction.type === "resume" && (isActionProcessing ? "Resuming..." : "Confirm Resume")}
                    {modalAction.type === "complete" && (isActionProcessing ? "Completing..." : "Confirm Complete")}
                    {modalAction.type === "edit" && (isActionProcessing ? "Saving..." : "Save Changes")}
                    {modalAction.type === "delete" && (isActionProcessing ? "Deleting..." : "Delete Campaign")}
                    {modalAction.type === "duplicate" && (isActionProcessing ? "Duplicating..." : "Create Duplicate")}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
