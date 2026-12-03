"use client";

import React, { useState, useEffect, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import {
  ArrowLeft,
  ChevronDown,
  Copy,
  Check,
  Eye,
  EyeOff,
  FileText,
  User,
  Megaphone,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Info,
  SquarePen,
  ExternalLink,
  X,
} from "lucide-react";

type LeadStatus = "New" | "Contacted" | "Converted" | "Closed";
type LeadActivityType =
  | "lead_received"
  | "lead_assigned"
  | "status_updated"
  | "note_added"
  | "lead_converted"
  | "lead_closed";

interface LeadActivityItem {
  id: string;
  type: LeadActivityType;
  description: string;
  timestamp: string;
  actorName?: string | null;
  source?: string;
}

interface LeadNoteItem {
  id: string;
  leadId: string;
  userId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

interface LeadDetail {
  id: string;
  leadCode: string;
  externalLeadId: string;
  isDemoSample?: boolean;
  name: string;
  email: string | null;
  phone: string | null;
  maskedPhone: string | null;
  location: string | null;
  contactRestricted?: boolean;
  campaignId: string;
  campaignName: string;
  leadFormName: string | null;
  platform: "Meta Ads" | "Google Ads";
  source: string;
  platformSubmissionStatus: string;
  status: LeadStatus;
  statusHistory: LeadStatus[];
  assignedTo: string | null;
  receivedAt: string;
  updatedAt: string;
  notes: LeadNoteItem[];
  activities: LeadActivityItem[];
}

const ALL_STATUSES: LeadStatus[] = ["New", "Contacted", "Converted", "Closed"];

const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-[#0867E8] text-white",
  Contacted: "bg-[#FFF4D6] text-[#B7791F]",
  Converted: "bg-[#E4F7EC] text-[#16865C]",
  Closed: "bg-[#EDEFF4] text-[#4B5565]",
};

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function renderActivityIcon(type: LeadActivityType) {
  switch (type) {
    case "lead_received":
      return <Megaphone className="w-4 h-4 text-[#0867E8]" />;
    case "lead_assigned":
      return <User className="w-4 h-4 text-[#0867E8]" />;
    case "note_added":
      return <FileText className="w-4 h-4 text-[#0867E8]" />;
    case "lead_converted":
      return <CheckCircle2 className="w-4 h-4 text-[#16865C]" />;
    case "lead_closed":
      return <XCircle className="w-4 h-4 text-[#687184]" />;
    default:
      return <RefreshCw className="w-4 h-4 text-[#0867E8]" />;
  }
}

function LeadDetailsContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const leadId = params?.id;

  // Data state
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [isDemoAccount, setIsDemoAccount] = useState(false);
  const [allowedTransitions, setAllowedTransitions] = useState<LeadStatus[]>([]);
  const [canViewCampaign, setCanViewCampaign] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Interaction & feedback states
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"email" | "phone" | null>(null);
  const [showFullPhone, setShowFullPhone] = useState(false);

  // Header More Actions menu
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Status Update panel
  const [isStatusPickerOpen, setIsStatusPickerOpen] = useState(false);
  const [selectedNextStatus, setSelectedNextStatus] = useState<LeadStatus | "">("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Follow-up note input
  const [noteContent, setNoteContent] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreMenuOpen(false);
        setIsStatusPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const fetchLead = useCallback(async () => {
    if (!leadId) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await fetch(`/api/v1/leads/${encodeURIComponent(leadId)}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.replace(`/login?redirect=/leads/${leadId}`);
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json?.error?.message || "Lead record not found.");
        setLead(null);
        return;
      }
      setLead(json.lead);
      setIsDemoAccount(Boolean(json.isDemoAccount));
      const transitions: LeadStatus[] = Array.isArray(json.allowedTransitions)
        ? json.allowedTransitions
        : [];
      setAllowedTransitions(transitions);
      setSelectedNextStatus(transitions[0] || "");
      setCanViewCampaign(Boolean(json.canViewCampaign));
    } catch {
      setErrorMessage("Network error while loading lead details.");
    } finally {
      setIsLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLead();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchLead]);

  // Copy helper (Email or Authorized Phone)
  const handleCopy = async (field: "email" | "phone", value: string | null) => {
    if (!value) return;
    let copied = false;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      try {
        const el = document.createElement("textarea");
        el.value = value;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        copied = document.execCommand("copy");
        el.remove();
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedField(field);
      setSuccessMessage(
        field === "email"
          ? "Email address copied to clipboard."
          : "Phone number copied to clipboard."
      );
      setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2500);
    } else {
      setErrorMessage("Unable to copy contact details to clipboard.");
    }
  };

  // Status transition request
  const applyStatusUpdate = async (nextStatus: LeadStatus) => {
    if (!lead) return;
    if (!allowedTransitions.includes(nextStatus)) {
      setErrorMessage(`Cannot transition lead from ${lead.status} to ${nextStatus}.`);
      return;
    }

    setIsUpdatingStatus(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(`/api/v1/leads/${encodeURIComponent(lead.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.status === 401) {
        window.location.replace(`/login?redirect=/leads/${lead.id}`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json?.error?.message || "Failed to update lead status.");
        return;
      }

      setLead(json.lead);
      const transitions: LeadStatus[] = Array.isArray(json.allowedTransitions)
        ? json.allowedTransitions
        : [];
      setAllowedTransitions(transitions);
      setSelectedNextStatus(transitions[0] || "");
      setIsStatusPickerOpen(false);
      setSuccessMessage(`Lead status updated to ${nextStatus}.`);
    } catch {
      setErrorMessage("Network error while updating lead status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Add follow-up note
  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;

    const trimmed = noteContent.trim();
    if (!trimmed) {
      setNoteError("Please enter a note before saving.");
      return;
    }

    setIsSavingNote(true);
    setNoteError(null);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(
        `/api/v1/leads/${encodeURIComponent(lead.id)}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed }),
        }
      );

      if (res.status === 401) {
        window.location.replace(`/login?redirect=/leads/${lead.id}`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setNoteError(json?.error?.message || "Failed to save note.");
        return;
      }

      setLead(json.lead);
      setNoteContent("");
      setSuccessMessage("Follow-up note added.");
    } catch {
      setNoteError("Network error while saving note. Please retry.");
    } finally {
      setIsSavingNote(false);
    }
  };

  const canMarkContacted = allowedTransitions.includes("Contacted");

  return (
    <AppShell>
      <main className="page-container flex-1 space-y-6">
        {/* ============================================================== */}
        {/* BREADCRUMB & TOP NAVIGATION                                    */}
        {/* ============================================================== */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-[#687184]">
              <Link
                href="/leads"
                className="text-[#0867E8] font-medium hover:underline"
              >
                Leads
              </Link>
              <span> / </span>
              <span className="text-[#0B1A3E] font-medium truncate">
                {lead ? lead.name : "Lead Details"}
              </span>
            </nav>

            <div>
              <Link
                href="/leads"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Leads</span>
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <NotificationBell />
            <UserProfileDropdown className="hidden lg:inline-block" />
          </div>
        </div>

        {/* ============================================================== */}
        {/* DEMO BANNER & FEEDBACK MESSAGES                                */}
        {/* ============================================================== */}
        {isDemoAccount && lead && (
          <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] px-4 py-2.5 flex items-center gap-2 text-xs text-[#0B1A3E]">
            <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
            <span>
              <strong>Demo Sample Lead:</strong> Isolated sample record for testing lead status updates, notes, and activity logs (not received from a live ad platform).
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="p-1 text-red-600 hover:text-red-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-emerald-900"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              aria-label="Dismiss notification"
              className="p-1 text-emerald-700 hover:text-emerald-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ============================================================== */}
        {/* MAIN CONTENT STATES                                            */}
        {/* ============================================================== */}
        {isLoading ? (
          <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-10 flex flex-col items-center justify-center gap-3 text-sm text-[#687184]">
            <Loader2 className="w-7 h-7 animate-spin text-[#0867E8]" />
            <span>Loading lead details...</span>
          </div>
        ) : !lead ? (
          <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-10 text-center space-y-3">
            <XCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h1 className="text-xl font-bold text-[#0B1A3E]">Lead Not Found</h1>
            <p className="text-sm text-[#687184]">
              This lead does not exist or you do not have permission to view it.
            </p>
            <Link
              href="/leads"
              className="inline-block px-4 py-2.5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold transition-colors"
            >
              Back to Leads
            </Link>
          </div>
        ) : (
          <>
            {/* ============================================================ */}
            {/* LEAD TITLE & ACTIONS HEADER                                  */}
            {/* ============================================================ */}
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
                    {lead.name}
                  </h1>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                      STATUS_BADGE_STYLES[lead.status]
                    }`}
                  >
                    {lead.status}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#687184] mt-1">
                  Received {formatDateShort(lead.receivedAt)} &bull; {lead.source}
                  {lead.leadFormName ? " Lead Form" : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {canMarkContacted && (
                  <button
                    type="button"
                    disabled={isUpdatingStatus}
                    onClick={() => applyStatusUpdate("Contacted")}
                    className="px-4 py-2.5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isUpdatingStatus && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    <span>Mark Contacted</span>
                  </button>
                )}

                {/* More Actions Dropdown */}
                <div className="relative" ref={moreMenuRef}>
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={moreMenuOpen}
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                    className="px-4 py-2.5 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-sm font-semibold text-[#0B1A3E] inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <span>More Actions</span>
                    <ChevronDown className="w-4 h-4 text-[#687184]" />
                  </button>

                  {moreMenuOpen && (
                    <div
                      role="menu"
                      aria-label="More lead actions"
                      className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] shadow-lg py-1.5 z-40"
                    >
                      {allowedTransitions.length > 0 && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setIsStatusPickerOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#0B1A3E] hover:bg-[#E9F2FF] flex items-center gap-2.5 cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4 text-[#687184]" />
                          <span>Update Status</span>
                        </button>
                      )}

                      {!lead.contactRestricted && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            noteInputRef.current?.focus();
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#0B1A3E] hover:bg-[#E9F2FF] flex items-center gap-2.5 cursor-pointer"
                        >
                          <SquarePen className="w-4 h-4 text-[#687184]" />
                          <span>Add Note</span>
                        </button>
                      )}

                      {canViewCampaign && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            router.push(`/campaigns/${lead.campaignId}`);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#0867E8] hover:bg-[#E9F2FF] flex items-center gap-2.5 cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4 text-[#0867E8]" />
                          <span>View Campaign</span>
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          router.push(`/leads/${lead.id}/activity`);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#0B1A3E] hover:bg-[#E9F2FF] flex items-center gap-2.5 cursor-pointer border-t border-[#E3E8F2]/60 mt-1 pt-2"
                      >
                        <FileText className="w-4 h-4 text-[#687184]" />
                        <span>View Full Activity</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* ============================================================ */}
            {/* TWO-COLUMN GRID (60% LEFT / 40% RIGHT)                       */}
            {/* ============================================================ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN (60% -> 7 of 12 cols) */}
              <div className="lg:col-span-7 space-y-6">
                {/* 1. CONTACT INFORMATION CARD */}
                <section
                  aria-labelledby="contact-info-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-5"
                >
                  <h2
                    id="contact-info-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                  >
                    Contact Information
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                    {/* Full Name */}
                    <div>
                      <p className="text-xs font-medium text-[#687184]">
                        Full Name
                      </p>
                      <p className="text-sm font-semibold text-[#0B1A3E] mt-1">
                        {lead.name}
                      </p>
                    </div>

                    {/* Email */}
                    <div>
                      <p className="text-xs font-medium text-[#687184]">
                        Email
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 mt-1">
                        <span className="text-sm font-semibold text-[#0B1A3E] break-all">
                          {lead.email || "Not provided"}
                        </span>
                        {lead.email && !lead.contactRestricted && (
                          <button
                            type="button"
                            onClick={() => handleCopy("email", lead.email)}
                            className="px-2.5 py-1 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-xs font-medium text-[#0B1A3E] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                          >
                            {copiedField === "email" ? (
                              <Check className="w-3.5 h-3.5 text-[#16865C]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#687184]" />
                            )}
                            <span>
                              {copiedField === "email" ? "Copied" : "Copy Email"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Phone */}
                    <div>
                      <p className="text-xs font-medium text-[#687184]">
                        Phone
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 mt-1">
                        <span className="text-sm font-semibold text-[#0B1A3E] tabular-nums">
                          {lead.maskedPhone
                            ? showFullPhone && lead.phone
                              ? lead.phone
                              : lead.maskedPhone
                            : "Not provided"}
                        </span>
                        {lead.phone && !lead.contactRestricted && (
                          <>
                            <button
                              type="button"
                              onClick={() => setShowFullPhone((prev) => !prev)}
                              aria-label={
                                showFullPhone
                                  ? "Mask phone number"
                                  : "Reveal full phone number"
                              }
                              className="p-1 rounded-md text-[#687184] hover:text-[#0B1A3E] hover:bg-[#E9F2FF] cursor-pointer"
                            >
                              {showFullPhone ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy("phone", lead.phone)}
                              className="px-2.5 py-1 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-xs font-medium text-[#0B1A3E] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            >
                              {copiedField === "phone" ? (
                                <Check className="w-3.5 h-3.5 text-[#16865C]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#687184]" />
                              )}
                              <span>
                                {copiedField === "phone" ? "Copied" : "Copy Phone"}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Location */}
                    <div>
                      <p className="text-xs font-medium text-[#687184]">
                        Location
                      </p>
                      <p className="text-sm font-semibold text-[#0B1A3E] mt-1">
                        {lead.location || "Not provided"}
                      </p>
                    </div>
                  </div>
                </section>

                {/* 2. LEAD DETAILS CARD */}
                <section
                  aria-labelledby="lead-details-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-3"
                >
                  <h2
                    id="lead-details-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                  >
                    Lead Details
                  </h2>

                  <dl className="divide-y divide-[#E3E8F2]/80 text-sm">
                    <div className="py-3 grid grid-cols-3 gap-3 items-center">
                      <dt className="text-[#687184] font-medium">Campaign</dt>
                      <dd className="col-span-2 font-medium text-[#0B1A3E]">
                        {canViewCampaign ? (
                          <Link
                            href={`/campaigns/${lead.campaignId}`}
                            className="text-[#0867E8] hover:underline font-semibold"
                          >
                            {lead.campaignName}
                          </Link>
                        ) : (
                          <span>{lead.campaignName}</span>
                        )}
                      </dd>
                    </div>

                    <div className="py-3 grid grid-cols-3 gap-3 items-center">
                      <dt className="text-[#687184] font-medium">Source</dt>
                      <dd className="col-span-2 font-medium text-[#0B1A3E]">
                        {lead.source}
                      </dd>
                    </div>

                    <div className="py-3 grid grid-cols-3 gap-3 items-center">
                      <dt className="text-[#687184] font-medium">Form</dt>
                      <dd className="col-span-2 font-medium text-[#0B1A3E]">
                        {lead.leadFormName || "Not provided"}
                      </dd>
                    </div>

                    <div className="py-3 grid grid-cols-3 gap-3 items-center">
                      <dt className="text-[#687184] font-medium">Lead ID</dt>
                      <dd className="col-span-2 font-medium text-[#0B1A3E] font-mono text-xs sm:text-sm">
                        {lead.leadCode || lead.id}
                      </dd>
                    </div>

                    <div className="py-3 grid grid-cols-3 gap-3 items-center">
                      <dt className="text-[#687184] font-medium">Received</dt>
                      <dd className="col-span-2 font-medium text-[#0B1A3E]">
                        {formatDateTime(lead.receivedAt)}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* 3. FOLLOW-UP NOTES CARD */}
                <section
                  aria-labelledby="followup-notes-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
                >
                  <h2
                    id="followup-notes-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                  >
                    Follow-up Notes
                  </h2>

                  {!lead.contactRestricted && (
                    <form onSubmit={handleAddNote} className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-start">
                        <textarea
                          ref={noteInputRef}
                          rows={2}
                          maxLength={2000}
                          value={noteContent}
                          onChange={(e) => {
                            setNoteContent(e.target.value);
                            if (noteError) setNoteError(null);
                          }}
                          placeholder="Write a note about this lead..."
                          aria-label="Follow-up note"
                          className="flex-1 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0B1A3E] placeholder-[#687184]/60 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                        />
                        <button
                          type="submit"
                          disabled={isSavingNote}
                          className="px-4 py-2.5 h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {isSavingNote && (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          )}
                          <span>{isSavingNote ? "Saving..." : "Add Note"}</span>
                        </button>
                      </div>

                      {noteError && (
                        <p className="text-xs text-red-600 font-medium">
                          {noteError}
                        </p>
                      )}
                    </form>
                  )}

                  {lead.notes.length === 0 ? (
                    <p className="text-sm text-[#687184]">
                      No follow-up notes recorded yet.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {lead.notes.map((n) => (
                        <li
                          key={n.id}
                          className="rounded-xl bg-[#E9F2FF] border border-[#E3E8F2] p-3.5 flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0 mt-0.5">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#0B1A3E] whitespace-pre-wrap break-words">
                              {n.content}
                            </p>
                            <p className="text-xs text-[#687184] mt-1">
                              {n.authorName} &bull; {formatDateTime(n.createdAt)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* RIGHT COLUMN (40% -> 5 of 12 cols) */}
              <div className="lg:col-span-5 space-y-6">
                {/* 1. LEAD STATUS CARD */}
                <section
                  aria-labelledby="lead-status-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-5"
                >
                  <h2
                    id="lead-status-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                  >
                    Lead Status
                  </h2>

                  {/* Vertical Stepper Reflecting Actual Status History */}
                  <ol className="space-y-0" aria-label="Lead workflow status history">
                    {ALL_STATUSES.map((st, index) => {
                      const isCurrent = lead.status === st;
                      const isInHistory = lead.statusHistory.includes(st);
                      const isCompletedPast = !isCurrent && isInHistory;
                      const isLast = index === ALL_STATUSES.length - 1;

                      return (
                        <li
                          key={st}
                          className="relative flex items-start gap-3.5 pb-5 last:pb-0"
                        >
                          {/* Connecting vertical track (not drawn from Converted into Closed as mandatory) */}
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-[7px] top-[18px] bottom-0 w-[2px] ${
                                st === "Converted"
                                  ? "border-l-2 border-dashed border-[#E3E8F2] bg-transparent w-0"
                                  : isCompletedPast || (isCurrent && st !== "Closed")
                                    ? "bg-[#E3E8F2]"
                                    : "bg-[#E3E8F2]"
                              }`}
                            />
                          )}

                          {/* Node Indicator */}
                          <span
                            aria-hidden="true"
                            className={`relative z-10 mt-0.5 w-4 h-4 rounded-full shrink-0 flex items-center justify-center ${
                              isCurrent
                                ? "bg-[#0867E8] ring-4 ring-[#E9F2FF]"
                                : isCompletedPast
                                  ? "bg-[#E9F2FF] border-2 border-[#0867E8]"
                                  : "bg-[#FFFFFF] border-2 border-[#D9E2EF]"
                            }`}
                          >
                            {isCompletedPast && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0867E8]" />
                            )}
                          </span>

                          <div className="flex items-center justify-between flex-1 gap-2">
                            <span
                              className={`text-sm leading-tight ${
                                isCurrent
                                  ? "font-bold text-[#0867E8]"
                                  : isCompletedPast
                                    ? "font-semibold text-[#0B1A3E]"
                                    : "font-medium text-[#687184]"
                              }`}
                            >
                              {st}
                            </span>

                            {st === "Closed" && !isCurrent && (
                              <span className="text-[11px] text-[#687184]">
                                Separate outcome
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {/* Update Status Trigger & Transition Picker */}
                  {!lead.contactRestricted && allowedTransitions.length > 0 && (
                    <div className="pt-1 space-y-3">
                      <button
                        type="button"
                        onClick={() => setIsStatusPickerOpen((prev) => !prev)}
                        className="px-4 py-2 rounded-xl border border-[#0867E8]/40 bg-[#FFFFFF] hover:bg-[#E9F2FF] text-xs sm:text-sm font-semibold text-[#0867E8] transition-colors cursor-pointer"
                      >
                        Update Status
                      </button>

                      {isStatusPickerOpen && (
                        <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] p-3.5 space-y-3">
                          <label
                            htmlFor="lead-status-select"
                            className="block text-xs font-semibold text-[#0B1A3E]"
                          >
                            Select Next Status
                          </label>
                          <select
                            id="lead-status-select"
                            value={selectedNextStatus}
                            onChange={(e) =>
                              setSelectedNextStatus(e.target.value as LeadStatus)
                            }
                            className="w-full h-10 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                          >
                            {allowedTransitions.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isUpdatingStatus}
                              onClick={() => setIsStatusPickerOpen(false)}
                              className="px-3 py-1.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-xs font-medium text-[#687184] hover:text-[#0B1A3E] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!selectedNextStatus || isUpdatingStatus}
                              onClick={() => {
                                if (selectedNextStatus) {
                                  void applyStatusUpdate(selectedNextStatus);
                                }
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {isUpdatingStatus && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              )}
                              <span>Save Status</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* 2. ACTIVITY CARD */}
                <section
                  aria-labelledby="activity-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      id="activity-heading"
                      className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                    >
                      Activity
                    </h2>
                    <Link
                      href={`/leads/${lead.id}/activity`}
                      className="text-xs font-semibold text-[#0867E8] hover:underline"
                    >
                      View all →
                    </Link>
                  </div>

                  {lead.activities.length === 0 ? (
                    <p className="text-sm text-[#687184]">
                      No recorded activity yet.
                    </p>
                  ) : (
                    <ul className="space-y-4">
                      {lead.activities.map((act) => (
                        <li key={act.id} className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#E9F2FF] border border-[#E3E8F2] flex items-center justify-center shrink-0">
                            {renderActivityIcon(act.type)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#0B1A3E]">
                              {act.description}
                            </p>
                            <p className="text-xs text-[#687184] mt-0.5">
                              {formatDateTime(act.timestamp)}
                              {act.actorName && act.type !== "lead_assigned"
                                ? ` • ${act.actorName}`
                                : ""}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}

export default function LeadDetailsPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <main className="page-container flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-sm text-[#687184] py-16">
              <Loader2 className="w-7 h-7 animate-spin text-[#0867E8]" />
              <span>Loading lead details...</span>
            </div>
          </main>
        </AppShell>
      }
    >
      <LeadDetailsContent />
    </Suspense>
  );
}
