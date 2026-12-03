"use client";

import React, { useState, useEffect, useCallback, useId } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { NotificationBell } from "@/components/layout/NotificationBell";
import {
  Download,
  RefreshCw,
  Users,
  Sparkles,
  Phone,
  CheckCircle2,
  Search,
  ChevronDown,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Eye,
  SquarePen,
  XCircle,
  X,
  AlertCircle,
  Loader2,
  Info,
  Globe,
} from "lucide-react";

type LeadStatus = "New" | "Contacted" | "Converted" | "Closed";
type LeadSource = "Facebook" | "Instagram" | "Google" | "WhatsApp" | "Website";
type DateRangeKey = "30d" | "7d" | "90d" | "all";

interface LeadNoteItem {
  id: string;
  leadId: string;
  userId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

interface LeadListItem {
  id: string;
  externalLeadId: string;
  isDemoSample: boolean;
  name: string;
  email: string | null;
  maskedPhone: string | null;
  hasPhone: boolean;
  campaignId: string;
  campaignName: string;
  platform: "Meta Ads" | "Google Ads";
  source: LeadSource;
  platformSubmissionStatus: string;
  status: LeadStatus;
  receivedAt: string;
  updatedAt: string;
  notesCount: number;
  notes: LeadNoteItem[];
}

interface LeadsResponse {
  success: boolean;
  leads: LeadListItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalFiltered: number;
    totalPages: number;
  };
  summary: {
    total: number;
    new: number;
    contacted: number;
    converted: number;
    closed: number;
  };
  allUserLeadsCount: number;
  filtersMeta: {
    campaigns: { id: string; name: string }[];
    sources: LeadSource[];
    statuses: LeadStatus[];
  };
  syncStatus: {
    isDemoAccount: boolean;
    lastSyncedAt: string | null;
    connectedChannels: {
      channel: string;
      channelTitle: string;
      accountName: string;
    }[];
    liveSyncConfigured: boolean;
    missingIntegrations: string[];
  };
}

const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-[#E9F2FF] text-[#0867E8]",
  Contacted: "bg-[#FFF4D6] text-[#B7791F]",
  Converted: "bg-[#E4F7EC] text-[#16865C]",
  Closed: "bg-[#EDEFF4] text-[#4B5565]",
};


const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

function LeadAvatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="w-8 h-8 rounded-full bg-[#E9F2FF] text-[#0867E8] text-xs font-bold flex items-center justify-center shrink-0"
    >
      {getInitials(name)}
    </span>
  );
}

function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 min-[1440px]:px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${STATUS_BADGE_STYLES[status]}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
      {status}
    </span>
  );
}

function SourceIcon({ source }: { source: string }) {
  // Unique gradient id per icon: a shared id breaks when the first copy is in a hidden layout
  const gradientId = `lead-ig-${useId().replace(/:/g, "")}`;
  const cls = "w-4 h-4 shrink-0";
  if (source === "Facebook") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path fill="#fff" d="M15.5 12.05h-2.2v8.45h-3.5v-8.45H8v-3h1.8V7.3C9.8 5.4 10.9 4 13.5 4h2.4v3h-1.5c-1 0-1.2.5-1.2 1.2v1.05h2.8l-.5 2.8z" />
      </svg>
    );
  }
  if (source === "Instagram") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F58529" />
            <stop offset="0.5" stopColor="#DD2A7B" />
            <stop offset="1" stopColor="#8134AF" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="7" fill={`url(#${gradientId})`} />
        <rect x="6" y="6" width="12" height="12" rx="3.5" fill="none" stroke="#fff" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="2.8" fill="none" stroke="#fff" strokeWidth="1.6" />
        <circle cx="15.6" cy="8.4" r="0.9" fill="#fff" />
      </svg>
    );
  }
  if (source === "Google") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.63h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.8z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.2 7.2 0 0 1-10.7-3.78H1.36v3.1A12 12 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.36 14.32a7.2 7.2 0 0 1 0-4.64v-3.1H1.36a12 12 0 0 0 0 10.84l4-3.1z" />
        <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.8l3.43-3.43A12 12 0 0 0 1.36 6.58l4 3.1A7.17 7.17 0 0 1 12 4.77z" />
      </svg>
    );
  }
  if (source === "WhatsApp") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#25D366" />
        <path fill="#fff" d="M12 5.6a6.3 6.3 0 0 0-5.43 9.5l-.86 3.13 3.2-.84A6.3 6.3 0 1 0 12 5.6zm3.68 8.9c-.15.43-.9.83-1.25.86-.33.04-.64.16-2.16-.45-1.83-.72-2.99-2.6-3.08-2.72-.09-.12-.74-.98-.74-1.88s.47-1.33.63-1.52c.17-.18.36-.22.48-.22h.35c.11 0 .26-.04.41.31.15.36.51 1.25.56 1.34.04.09.07.2.01.32-.06.12-.09.2-.18.3l-.27.32c-.09.09-.18.19-.08.37.11.18.47.78 1.01 1.26.7.62 1.28.81 1.46.9.18.09.29.08.39-.05.11-.12.45-.53.57-.71.12-.18.24-.15.41-.09.17.06 1.06.5 1.24.59.18.09.3.14.35.21.04.08.04.44-.11.87z" />
      </svg>
    );
  }
  return <Globe className="w-4 h-4 shrink-0 text-[#687184]" aria-hidden="true" />;
}

function SourceLabel({ source }: { source: string }) {
  if (!source) return <span className="text-xs text-[#A3ABBA]">Not recorded</span>;
  return (
    <span className="inline-flex items-center gap-2 min-w-0 text-[13px] font-medium text-[#0B1A3E]">
      <SourceIcon source={source} />
      <span className="truncate">{source}</span>
    </span>
  );
}

function ContactCell({ lead }: { lead: LeadListItem }) {
  if (!lead.email && !lead.maskedPhone) {
    return <span className="text-xs text-[#687184]">Not provided</span>;
  }
  return (
    <div className="min-w-0">
      {lead.email && (
        <span title={lead.email} className="block truncate text-[13px] text-[#0B1A3E]">
          {lead.email}
        </span>
      )}
      {lead.maskedPhone && (
        <span className="block truncate text-xs text-[#687184] mt-0.5 tabular-nums">{lead.maskedPhone}</span>
      )}
    </div>
  );
}

function formatReceivedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return "Not synced yet";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LeadsCenterPage() {
  const router = useRouter();

  // Filters & Pagination
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRangeKey>("30d");
  const [page, setPage] = useState(1);
  const [filtersRestored, setFiltersRestored] = useState(false);
  const [pageSize, setPageSize] = useState<number>(10);

  // Data States
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);

  // Feedback States
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "info" | "warning";
    text: string;
  } | null>(null);

  // Actions Dropdown Menu
  // Rendered in a portal with fixed positioning so the table never clips it
  const [actionMenu, setActionMenu] = useState<{
    lead: LeadListItem;
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  // Add Note Dialog State
  const [noteModalLead, setNoteModalLead] = useState<LeadListItem | null>(null);
  const [noteContent, setNoteContent] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Restore persisted list filters on mount (when returning from /leads/:id)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = sessionStorage.getItem("advista_leads_filters");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.search === "string") {
            setSearchInput(parsed.search);
            setDebouncedSearch(parsed.search);
          }
          if (typeof parsed.campaignFilter === "string") setCampaignFilter(parsed.campaignFilter);
          if (typeof parsed.sourceFilter === "string") setSourceFilter(parsed.sourceFilter);
          if (typeof parsed.statusFilter === "string") setStatusFilter(parsed.statusFilter);
          if (typeof parsed.dateRange === "string") setDateRange(parsed.dateRange as DateRangeKey);
          if (typeof parsed.page === "number" && parsed.page >= 1) setPage(parsed.page);
          if ((PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed.pageSize)) setPageSize(parsed.pageSize);
        }
      } catch {
        // Ignore storage errors
      } finally {
        setFiltersRestored(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Save active list filters to sessionStorage
  useEffect(() => {
    if (!filtersRestored) return;
    try {
      sessionStorage.setItem(
        "advista_leads_filters",
        JSON.stringify({
          search: searchInput,
          campaignFilter,
          sourceFilter,
          statusFilter,
          dateRange,
          page,
          pageSize,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [filtersRestored, searchInput, campaignFilter, sourceFilter, statusFilter, dateRange, page, pageSize]);

  // Debounce search input
  useEffect(() => {
    if (!filtersRestored) return;
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchInput) {
          setPage(1);
        }
        return searchInput;
      });
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput, filtersRestored]);

  // Close row actions menu on outside click, Escape, scroll or resize
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-lead-menu]")) setActionMenu(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActionMenu(null);
    };
    const close = () => setActionMenu(null);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, []);

  const openActionMenu = (e: React.MouseEvent<HTMLButtonElement>, lead: LeadListItem) => {
    if (actionMenu?.lead.id === lead.id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estimatedHeight = 230;
    const openUp = rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight;
    setActionMenu({
      lead,
      right: Math.max(8, window.innerWidth - rect.right),
      ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
    });
  };

  const fetchLeads = useCallback(
    async (opts?: { silentLoading?: boolean }) => {
      try {
        if (!opts?.silentLoading) {
          setIsLoading(true);
        }
        setErrorMessage(null);
        const params = new URLSearchParams({
          search: debouncedSearch,
          campaignId: campaignFilter,
          source: sourceFilter,
          status: statusFilter,
          dateRange,
          page: String(page),
          pageSize: String(pageSize),
        });

        const res = await fetch(`/api/v1/leads?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
        });

        if (res.status === 401) {
          window.location.replace("/login?redirect=/leads");
          return;
        }

        const json = await res.json();
        if (!res.ok || !json.success) {
          setErrorMessage(json?.error?.message || "Failed to load leads.");
          return;
        }

        setData(json as LeadsResponse);
      } catch {
        setErrorMessage("Network error while loading leads. Please retry.");
      } finally {
        setIsLoading(false);
      }
    },
    [debouncedSearch, campaignFilter, sourceFilter, statusFilter, dateRange, page, pageSize]
  );

  useEffect(() => {
    if (!filtersRestored) return;
    const timer = setTimeout(() => {
      void fetchLeads();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchLeads, filtersRestored]);

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    campaignFilter !== "all" ||
    sourceFilter !== "all" ||
    statusFilter !== "all" ||
    dateRange !== "30d";

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setCampaignFilter("all");
    setSourceFilter("all");
    setStatusFilter("all");
    setDateRange("30d");
    setPage(1);
  };

  // Refresh Leads from Backend
  const handleRefreshLeads = async () => {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/leads/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/leads");
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json?.error?.message || "Failed to refresh leads.");
        return;
      }

      await fetchLeads({ silentLoading: true });
      setFeedbackBanner({
        type: json.mode === "synced" ? "success" : "info",
        text: json.message || "Leads refreshed.",
      });
    } catch {
      setErrorMessage("Failed to reach lead synchronization service.");
    } finally {
      setIsRefreshing(false);
    }
  };

  // Export CSV matching active filters
  const handleExportCsv = async () => {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams({
        search: debouncedSearch,
        campaignId: campaignFilter,
        source: sourceFilter,
        status: statusFilter,
        dateRange,
      });

      const res = await fetch(`/api/v1/leads/export?${params.toString()}`, {
        method: "GET",
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/leads");
        return;
      }

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setErrorMessage(json?.error?.message || "Failed to export leads CSV.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = res.headers.get("content-disposition") || "";
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/);
      a.download = filenameMatch?.[1] || `advista-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setFeedbackBanner({
        type: "success",
        text: `Exported ${data?.pagination.totalFiltered ?? 0} filtered lead(s) to CSV.`,
      });
    } catch {
      setErrorMessage("Network error while exporting CSV.");
    } finally {
      setIsExporting(false);
    }
  };

  // Update Lead Workflow Status
  const handleUpdateStatus = async (lead: LeadListItem, nextStatus: LeadStatus) => {
    setActionMenu(null);
    setUpdatingLeadId(lead.id);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/leads/${encodeURIComponent(lead.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/leads");
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json?.error?.message || "Failed to update lead status.");
        return;
      }

      await fetchLeads({ silentLoading: true });
      setFeedbackBanner({
        type: "success",
        text: `${lead.name} marked as ${nextStatus}.`,
      });
    } catch {
      setErrorMessage("Network error while updating lead status.");
    } finally {
      setUpdatingLeadId(null);
    }
  };

  // Open & Submit Add Note Modal
  const openAddNoteDialog = (lead: LeadListItem) => {
    setActionMenu(null);
    setNoteModalLead(lead);
    setNoteContent("");
    setNoteError(null);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteModalLead) return;

    const trimmed = noteContent.trim();
    if (!trimmed) {
      setNoteError("Please enter a follow-up note before saving.");
      return;
    }

    setIsSavingNote(true);
    setNoteError(null);
    try {
      const res = await fetch(`/api/v1/leads/${encodeURIComponent(noteModalLead.id)}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/leads");
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setNoteError(json?.error?.message || "Failed to save note.");
        return;
      }

      await fetchLeads({ silentLoading: true });
      setFeedbackBanner({
        type: "success",
        text: `Follow-up note added to ${noteModalLead.name}.`,
      });
      setNoteModalLead(null);
      setNoteContent("");
    } catch {
      setNoteError("Network error while saving note. Please retry.");
    } finally {
      setIsSavingNote(false);
    }
  };

  const leads = data?.leads || [];
  const summary = data?.summary || { total: 0, new: 0, contacted: 0, converted: 0, closed: 0 };
  const pagination = data?.pagination || {
    page: 1,
    pageSize,
    totalFiltered: 0,
    totalPages: 1,
  };
  const syncStatus = data?.syncStatus;

  const startItem =
    pagination.totalFiltered === 0
      ? 0
      : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(
    pagination.totalFiltered,
    pagination.page * pagination.pageSize
  );

  const pageNumbers: Array<number | "gap"> = [];
  for (let p = 1; p <= pagination.totalPages; p++) {
    if (p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 1) pageNumbers.push(p);
    else if (pageNumbers[pageNumbers.length - 1] !== "gap") pageNumbers.push("gap");
  }

  const selectCls =
    "h-10 w-full appearance-none pl-3.5 pr-9 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm font-semibold text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 cursor-pointer shadow-[0_1px_2px_rgba(8,26,59,0.03)]";

  const summaryCards = [
    { label: "Total Leads", value: summary.total, icon: Users, tint: "bg-[#E9F2FF] text-[#0867E8]" },
    { label: "New Leads", value: summary.new, icon: Sparkles, tint: "bg-[#E9F2FF] text-[#0867E8]" },
    { label: "Contacted", value: summary.contacted, icon: Phone, tint: "bg-[#FFF4D6] text-[#B7791F]" },
    { label: "Converted", value: summary.converted, icon: CheckCircle2, tint: "bg-[#E4F7EC] text-[#16865C]" },
  ];

  const renderActionsButton = (lead: LeadListItem) => {
    const isMenuOpen = actionMenu?.lead.id === lead.id;
    const isUpdating = updatingLeadId === lead.id;
    return (
      <button
        type="button"
        data-lead-menu
        disabled={isUpdating}
        aria-label={`Actions for ${lead.name}`}
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        onClick={(e) => openActionMenu(e, lead)}
        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
          isMenuOpen ? "bg-[#E9F2FF] text-[#0867E8]" : "text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC]"
        }`}
      >
        {isUpdating ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
        ) : (
          <MoreVertical className="w-[18px] h-[18px]" />
        )}
      </button>
    );
  };

  const menuItemCls =
    "w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#0B1A3E] hover:bg-[#F5F6FC] flex items-center gap-2.5 cursor-pointer";

  const actionMenuPortal =
    actionMenu && typeof document !== "undefined"
      ? createPortal(
          <div
            role="menu"
            data-lead-menu
            aria-label={`Lead actions for ${actionMenu.lead.name}`}
            style={{ position: "fixed", top: actionMenu.top, bottom: actionMenu.bottom, right: actionMenu.right }}
            className="z-50 w-52 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] shadow-[0_16px_40px_rgba(8,26,59,0.16)] py-1.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const id = actionMenu.lead.id;
                setActionMenu(null);
                router.push(`/leads/${id}`);
              }}
              className={menuItemCls}
            >
              <Eye className="w-4 h-4 text-[#687184]" />
              <span>View Details</span>
            </button>
            {actionMenu.lead.status === "New" && (
              <button type="button" role="menuitem" onClick={() => handleUpdateStatus(actionMenu.lead, "Contacted")} className={menuItemCls}>
                <Phone className="w-4 h-4 text-[#B7791F]" />
                <span>Mark Contacted</span>
              </button>
            )}
            <button type="button" role="menuitem" onClick={() => openAddNoteDialog(actionMenu.lead)} className={menuItemCls}>
              <SquarePen className="w-4 h-4 text-[#687184]" />
              <span>Add Note</span>
            </button>
            {(actionMenu.lead.status === "New" || actionMenu.lead.status === "Contacted") && (
              <button type="button" role="menuitem" onClick={() => handleUpdateStatus(actionMenu.lead, "Converted")} className={menuItemCls}>
                <CheckCircle2 className="w-4 h-4 text-[#16865C]" />
                <span>Mark Converted</span>
              </button>
            )}
            {actionMenu.lead.status !== "Closed" && (
              <>
                <div className="my-1 border-t border-[#E3E8F2]" />
                <button type="button" role="menuitem" onClick={() => handleUpdateStatus(actionMenu.lead, "Closed")} className={menuItemCls}>
                  <XCircle className="w-4 h-4 text-[#687184]" />
                  <span>Close Lead</span>
                </button>
              </>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <AppShell>
      <main className="page-container flex-1 space-y-5">
        {/* HEADER */}
        <header className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-[28px] sm:text-[32px] font-bold tracking-tight text-[#0B1A3E] leading-tight">
              Leads Center
            </h1>
            <p className="text-sm sm:text-[15px] text-[#687184] mt-1">
              Manage leads from your advertising campaigns
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting || isLoading}
              className="h-11 px-4 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-sm font-semibold text-[#0867E8] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
            </button>
            <NotificationBell />
            <button
              type="button"
              onClick={handleRefreshLeads}
              disabled={isRefreshing}
              className="h-11 px-5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm sm:text-[15px] font-semibold inline-flex items-center gap-2 shadow-[0_6px_16px_rgba(8,103,232,0.25)] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Refreshing..." : "Refresh Leads"}</span>
            </button>
          </div>
        </header>

        {/* BANNERS */}
        {syncStatus?.isDemoAccount && (
          <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#0B1A3E]">
            <div className="flex items-start sm:items-center gap-2">
              <Info className="w-4 h-4 text-[#0867E8] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Demo Account Sample Leads:</strong> Displaying isolated sample records for testing search, filters, notes, status updates, and CSV export. Not received from live Meta or Google accounts.
              </span>
            </div>
            <span className="text-[#687184] shrink-0">Last checked: {formatSyncTimestamp(syncStatus.lastSyncedAt)}</span>
          </div>
        )}

        {syncStatus && !syncStatus.isDemoAccount && syncStatus.connectedChannels.length === 0 && (
          <div className="rounded-xl border border-[#B7791F]/30 bg-[#FFF4D6] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#0B1A3E]">
            <div className="flex items-start sm:items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#B7791F] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                No advertising accounts are currently connected. Connect Facebook, Instagram, or WhatsApp to receive live campaign leads.
              </span>
            </div>
            <Link href="/settings/connections" className="font-semibold text-[#0867E8] hover:underline shrink-0">
              Manage Connections →
            </Link>
          </div>
        )}

        {errorMessage && (
          <div role="alert" className="rounded-xl border border-[#DC3545]/25 bg-[#FDEBEC] px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-[#DC3545]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button type="button" onClick={() => setErrorMessage(null)} aria-label="Dismiss error" className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {feedbackBanner && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-2.5 flex items-center justify-between gap-3 text-sm ${
              feedbackBanner.type === "success"
                ? "border-[#16865C]/25 bg-[#E4F7EC] text-[#16865C]"
                : "border-[#E3E8F2] bg-[#E9F2FF] text-[#0B1A3E]"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackBanner.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
              )}
              <span>{feedbackBanner.text}</span>
            </div>
            <button type="button" onClick={() => setFeedbackBanner(null)} aria-label="Dismiss notification" className="p-1 opacity-70 hover:opacity-100 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}
        <section aria-label="Lead Summary Metrics" className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-4">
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
                  <p className="font-display text-2xl sm:text-[26px] font-bold text-[#0B1A3E] leading-tight mt-0.5 tabular-nums">
                    {isLoading && !data ? "—" : card.value.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* SEARCH & FILTERS */}
        <section aria-label="Search and Filter Leads" className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] basis-[260px]">
            <Search className="w-[18px] h-[18px] text-[#687184] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, phone or email"
              aria-label="Search leads by name, phone or email"
              className="w-full h-10 pl-10 pr-9 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] placeholder-[#687184] focus:outline-none focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 shadow-[0_1px_2px_rgba(8,26,59,0.03)]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687184] hover:text-[#0B1A3E] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative w-[calc(50%-6px)] sm:w-[170px]">
            <select
              value={campaignFilter}
              onChange={(e) => {
                setCampaignFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by campaign"
              className={`${selectCls} truncate`}
            >
              <option value="all">All campaigns</option>
              {(data?.filtersMeta.campaigns || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#0B1A3E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative w-[calc(50%-6px)] sm:w-[150px]">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by source"
              className={selectCls}
            >
              <option value="all">All sources</option>
              <option value="Facebook">Facebook</option>
              <option value="Instagram">Instagram</option>
              <option value="Google">Google</option>
              <option value="WhatsApp">WhatsApp</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#0B1A3E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative w-[calc(50%-6px)] sm:w-[150px]">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className={selectCls}
            >
              <option value="all">All statuses</option>
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Converted">Converted</option>
              <option value="Closed">Closed</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#0B1A3E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative w-[calc(50%-6px)] sm:w-[165px]">
            <Calendar className="w-4 h-4 text-[#0B1A3E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value as DateRangeKey);
                setPage(1);
              }}
              aria-label="Filter by date range"
              className={`${selectCls} pl-10`}
            >
              <option value="30d">Last 30 days</option>
              <option value="7d">Last 7 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#0B1A3E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="h-10 px-3.5 rounded-xl text-sm font-semibold text-[#0867E8] hover:bg-[#E9F2FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Clear filters
            </button>
          )}
        </section>

        {/* LEADS LIST */}
        <section
          aria-labelledby="all-leads-heading"
          className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] shadow-[0_4px_16px_rgba(13,27,64,0.04)] overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[#E3E8F2] flex flex-wrap items-center justify-between gap-2">
            <h2 id="all-leads-heading" className="text-base font-bold text-[#0B1A3E]">
              All Leads
            </h2>
            {syncStatus && (
              <span className="text-xs text-[#687184]">
                {syncStatus.liveSyncConfigured
                  ? `Synced ${formatSyncTimestamp(syncStatus.lastSyncedAt)}`
                  : syncStatus.isDemoAccount
                    ? "Sample Sandbox Data"
                    : "Local Storage"}
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-3 text-sm text-[#687184]">
              <Loader2 className="w-7 h-7 animate-spin text-[#0867E8]" />
              <span>Loading leads...</span>
            </div>
          ) : (data?.allUserLeadsCount ?? 0) === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-[14px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#0B1A3E]">No leads received yet</h3>
              <p className="text-sm text-[#687184] max-w-md mx-auto">
                Leads submitted through your connected Meta Lead Ads or Google Ads forms will appear here automatically.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link href="/campaign-builder" className="px-4 py-2.5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold transition-colors">
                  Create Ad Campaign
                </Link>
                <Link href="/settings/connections" className="px-4 py-2.5 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-sm font-semibold text-[#0B1A3E] transition-colors">
                  Account Connections
                </Link>
              </div>
            </div>
          ) : leads.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <h3 className="text-base font-bold text-[#0B1A3E]">No leads match your filters</h3>
              <p className="text-sm text-[#687184]">Try broadening your search query, status, source, or date range.</p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-4 py-2 rounded-xl bg-[#E9F2FF] text-sm font-semibold text-[#0867E8] cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <>
              {/* Desktop table (≥1280px) */}
              <div className="hidden xl:block w-full min-w-0 overflow-x-auto">
                <table className="w-full min-w-[860px] table-fixed border-collapse text-left">
                  <colgroup>
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "24%" }} />
                    <col style={{ width: "17.5%" }} />
                    <col style={{ width: "11.5%" }} />
                    <col style={{ width: "11.5%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "52px" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#F1F4FA] text-[13px] font-semibold text-[#0B1A3E]">
                      <th scope="col" className="py-3 pl-4 min-[1440px]:pl-5 pr-2.5">Name</th>
                      <th scope="col" className="py-3 px-2.5 min-[1440px]:px-3">Contact</th>
                      <th scope="col" className="py-3 px-2.5 min-[1440px]:px-3">Campaign</th>
                      <th scope="col" className="py-3 px-2.5 min-[1440px]:px-3">Source</th>
                      <th scope="col" className="py-3 px-2.5 min-[1440px]:px-3">Received</th>
                      <th scope="col" className="py-3 px-2.5 min-[1440px]:px-3">Status</th>
                      <th scope="col" className="py-3 pl-1 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((lead) => (
                      <tr key={lead.id} className="h-[76px] border-t border-[#E3E8F2] hover:bg-[#F5F8FE] transition-colors">
                        <td className="py-3 pl-4 min-[1440px]:pl-5 pr-2.5 align-middle">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <LeadAvatar name={lead.name} />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/leads/${lead.id}`}
                                title={lead.name}
                                className="block truncate text-sm font-semibold text-[#0B1A3E] hover:text-[#0867E8] focus-visible:text-[#0867E8] transition-colors"
                              >
                                {lead.name}
                              </Link>
                              {lead.notesCount > 0 && (
                                <span className="block text-[11px] text-[#687184] truncate">
                                  {lead.notesCount} {lead.notesCount === 1 ? "note" : "notes"}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2.5 min-[1440px]:px-3 align-middle">
                          <ContactCell lead={lead} />
                        </td>
                        <td className="py-3 px-2.5 min-[1440px]:px-3 align-middle">
                          <div className="min-w-0">
                            <Link
                              href={`/campaigns/${encodeURIComponent(lead.campaignId)}`}
                              title={lead.campaignName}
                              className="block truncate text-sm font-medium text-[#0B1A3E] hover:text-[#0867E8] transition-colors"
                            >
                              {lead.campaignName}
                            </Link>
                            <span className="block truncate text-xs text-[#687184] mt-0.5">{lead.platform}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2.5 min-[1440px]:px-3 align-middle">
                          <SourceLabel source={lead.source} />
                        </td>
                        <td className="py-3 px-2.5 min-[1440px]:px-3 align-middle text-[13px] text-[#687184] whitespace-nowrap tabular-nums">
                          {formatReceivedDate(lead.receivedAt)}
                        </td>
                        <td className="py-3 px-2.5 min-[1440px]:px-3 align-middle">
                          <LeadStatusBadge status={lead.status} />
                        </td>
                        <td className="py-3 pl-1 pr-3 align-middle text-right">{renderActionsButton(lead)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Tablet & mobile cards (<1280px) */}
              <ul className="xl:hidden grid grid-cols-1 md:grid-cols-2">
                {leads.map((lead) => (
                  <li key={lead.id} className="bg-white p-4 min-w-0 border-b border-[#E3E8F2] md:odd:border-r">
                    <div className="flex items-start gap-3 min-w-0">
                      <LeadAvatar name={lead.name} />
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/leads/${lead.id}`}
                          title={lead.name}
                          className="block truncate text-[15px] font-semibold text-[#0B1A3E] hover:text-[#0867E8]"
                        >
                          {lead.name}
                        </Link>
                        <div className="mt-1">
                          <ContactCell lead={lead} />
                        </div>
                      </div>
                      <div className="shrink-0 -mr-1 -mt-1">{renderActionsButton(lead)}</div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-[#F5F6FC] px-3 py-2.5 min-w-0">
                      <LeadStatusBadge status={lead.status} />
                      <SourceLabel source={lead.source} />
                      <span className="text-xs text-[#687184] whitespace-nowrap tabular-nums">{formatReceivedDate(lead.receivedAt)}</span>
                    </div>
                    <Link
                      href={`/campaigns/${encodeURIComponent(lead.campaignId)}`}
                      title={lead.campaignName}
                      className="mt-2 block truncate text-xs text-[#687184] hover:text-[#0867E8]"
                    >
                      <span className="font-medium text-[#0B1A3E]">{lead.campaignName}</span> · {lead.platform}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* PAGINATION */}
          {!isLoading && pagination.totalFiltered > 0 && (
            <div className="px-5 py-3 border-t border-[#E3E8F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#687184]">
                <span>
                  Showing {startItem}–{endItem} of {pagination.totalFiltered} {pagination.totalFiltered === 1 ? "lead" : "leads"}
                </span>
                <label className="inline-flex items-center gap-2 text-xs">
                  <span>Rows</span>
                  <span className="relative">
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      aria-label="Leads per page"
                      className="h-8 appearance-none pl-2.5 pr-7 rounded-lg border border-[#E3E8F2] bg-white text-xs font-semibold text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] cursor-pointer"
                    >
                      {PAGE_SIZE_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#0B1A3E] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </span>
                </label>
              </div>

              <nav aria-label="Pagination" className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#E3E8F2] bg-white text-[#0B1A3E] hover:bg-[#F5F6FC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {pageNumbers.map((p, i) =>
                  p === "gap" ? (
                    <span key={`gap-${i}`} className="w-6 text-center text-sm text-[#687184]">…</span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      aria-current={p === pagination.page ? "page" : undefined}
                      onClick={() => setPage(p)}
                      className={`w-8 h-8 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                        p === pagination.page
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
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  aria-label="Next page"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#E3E8F2] bg-white text-[#0B1A3E] hover:bg-[#F5F6FC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            </div>
          )}
        </section>
      </main>

      {actionMenuPortal}

      {/* ================================================================ */}
      {/* ADD FOLLOW-UP NOTE DIALOG                                        */}
      {/* ================================================================ */}
      {noteModalLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-note-title"
          className="fixed inset-0 z-50 bg-[#0D1B40]/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] max-w-lg w-full p-5 shadow-xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="add-note-title"
                  className="text-lg font-bold text-[#0B1A3E]"
                >
                  Add Follow-Up Note
                </h3>
                <p className="text-xs text-[#687184] mt-0.5">
                  {noteModalLead.name} &bull; {noteModalLead.campaignName} ({noteModalLead.source})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalLead(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#687184] hover:text-[#0B1A3E] hover:bg-[#E9F2FF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {noteModalLead.notes.length > 0 && (
              <div className="bg-[#E9F2FF] border border-[#E3E8F2] rounded-xl p-3 space-y-2 max-h-36 overflow-y-auto">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#687184]">
                  Recent Notes ({noteModalLead.notes.length})
                </p>
                {noteModalLead.notes.map((n) => (
                  <div
                    key={n.id}
                    className="text-xs text-[#0B1A3E] border-t border-[#E3E8F2]/70 pt-1.5 first:border-t-0 first:pt-0"
                  >
                    <p>{n.content}</p>
                    <p className="text-[11px] text-[#687184] mt-0.5">
                      {n.authorName} &bull; {formatReceivedDate(n.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveNote} className="space-y-4">
              <div>
                <label
                  htmlFor="lead-note-textarea"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Follow-up Note
                </label>
                <textarea
                  id="lead-note-textarea"
                  rows={4}
                  maxLength={2000}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Record call outcome, customer requirements, or next follow-up date..."
                  className="w-full rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] p-3 text-sm text-[#0B1A3E] placeholder-[#687184]/60 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                />
                <div className="flex justify-between items-center mt-1 text-[11px] text-[#687184]">
                  <span>Associated with your authenticated account</span>
                  <span>{noteContent.length}/2000</span>
                </div>
              </div>

              {noteError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{noteError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setNoteModalLead(null)}
                  disabled={isSavingNote}
                  className="px-4 py-2 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-gray-50 text-sm font-medium text-[#0B1A3E] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingNote}
                  className="px-5 py-2 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSavingNote && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSavingNote ? "Saving..." : "Save Note"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
