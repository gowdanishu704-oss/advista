"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import {
  useIsClientMounted,
  formatClientDate,
  formatClientDateTime,
} from "@/lib/dateFormat";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  FileText,
  User,
  Inbox,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Info,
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

interface LeadActivityEvent {
  id: string;
  leadId?: string;
  type: LeadActivityType;
  description: string;
  timestamp: string;
  actorId?: string | null;
  actorName?: string | null;
  source?: string;
  previousStatus?: LeadStatus;
  newStatus?: LeadStatus;
  noteContent?: string;
}

interface LeadSummaryData {
  id: string;
  leadCode: string;
  name: string;
  campaignId: string;
  campaignName: string;
  source: string;
  leadFormName: string | null;
  platform: "Meta Ads" | "Google Ads";
  status: LeadStatus;
  receivedAt: string;
  isDemoSample: boolean;
}

const HEADER_STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-[#0867E8] text-white",
  Contacted: "bg-[#0867E8] text-white",
  Converted: "bg-[#16865C] text-white",
  Closed: "bg-[#4B5565] text-white",
};

const INLINE_STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-[#EDEFF4] text-[#0B1A3E]",
  Contacted: "bg-[#0867E8] text-white",
  Converted: "bg-[#E4F7EC] text-[#16865C]",
  Closed: "bg-[#EDEFF4] text-[#4B5565]",
};

function renderTimelineIcon(type: LeadActivityType) {
  switch (type) {
    case "status_updated":
      return <ArrowLeftRight className="w-4 h-4 text-[#0867E8]" />;
    case "note_added":
      return <FileText className="w-4 h-4 text-[#0867E8]" />;
    case "lead_assigned":
      return <User className="w-4 h-4 text-[#0867E8]" />;
    case "lead_converted":
      return <CheckCircle2 className="w-4 h-4 text-[#16865C]" />;
    case "lead_closed":
      return <XCircle className="w-4 h-4 text-[#687184]" />;
    case "lead_received":
    default:
      return <Inbox className="w-4 h-4 text-[#0867E8]" />;
  }
}

function getEventHeadline(event: LeadActivityEvent, leadFormName: string | null): string {
  if (event.type === "lead_received") {
    if (leadFormName && event.source) {
      return `Lead received from ${event.source} Lead Form`;
    }
    return event.description;
  }
  if (event.type === "lead_assigned" && event.actorName) {
    return `Lead assigned to ${event.actorName}`;
  }
  if (event.type === "status_updated" && event.newStatus) {
    return `Status changed to ${event.newStatus}`;
  }
  if (event.type === "note_added") {
    return "Follow-up note added";
  }
  return event.description;
}

function LeadActivityContent() {
  const params = useParams<{ id: string }>();
  const leadId = params?.id;
  const mounted = useIsClientMounted();

  const [leadSummary, setLeadSummary] = useState<LeadSummaryData | null>(null);
  const [activities, setActivities] = useState<LeadActivityEvent[]>([]);
  const [isDemoAccount, setIsDemoAccount] = useState(false);
  const [canAddFollowUp, setCanAddFollowUp] = useState(true);
  const [canViewCampaign, setCanViewCampaign] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Add Follow-up Note state
  const [noteContent, setNoteContent] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);

  const fetchActivity = useCallback(async () => {
    if (!leadId) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await fetch(
        `/api/v1/leads/${encodeURIComponent(leadId)}/activity`,
        { cache: "no-store" }
      );

      if (res.status === 401) {
        window.location.replace(`/login?redirect=/leads/${leadId}/activity`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json?.error?.message || "Failed to load lead activity.");
        setLeadSummary(null);
        setActivities([]);
        return;
      }

      setLeadSummary(json.leadSummary);
      setActivities(Array.isArray(json.activities) ? json.activities : []);
      setIsDemoAccount(Boolean(json.isDemoAccount));
      setCanAddFollowUp(Boolean(json.canAddFollowUp));
      setCanViewCampaign(Boolean(json.canViewCampaign));
    } catch {
      setErrorMessage("Network error while loading lead activity.");
    } finally {
      setIsLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchActivity();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchActivity]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadSummary) return;

    const trimmed = noteContent.trim();
    if (!trimmed) {
      setNoteError("Please enter a follow-up note before saving.");
      return;
    }

    setIsSavingNote(true);
    setNoteError(null);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(
        `/api/v1/leads/${encodeURIComponent(leadSummary.id)}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed }),
        }
      );

      if (res.status === 401) {
        window.location.replace(`/login?redirect=/leads/${leadSummary.id}/activity`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        setNoteError(json?.error?.message || "Failed to save follow-up note.");
        return;
      }

      setNoteContent("");
      await fetchActivity();
      setSuccessMessage("Follow-up note added to activity timeline.");
    } catch {
      setNoteError("Network error while saving note. Please retry.");
    } finally {
      setIsSavingNote(false);
    }
  };

  return (
    <AppShell>
      <main className="page-container flex-1 space-y-6">
        {/* ============================================================== */}
        {/* BREADCRUMB & BACK NAVIGATION                                   */}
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
              {leadSummary ? (
                <Link
                  href={`/leads/${leadSummary.id}`}
                  className="text-[#0867E8] font-medium hover:underline"
                >
                  {leadSummary.name}
                </Link>
              ) : (
                <span className="text-[#0B1A3E]">Lead</span>
              )}
              <span> / </span>
              <span className="text-[#0B1A3E] font-medium">Activity</span>
            </nav>

            <div>
              <Link
                href={leadId ? `/leads/${leadId}` : "/leads"}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Lead Details</span>
              </Link>
            </div>
          </div>

          <div className="hidden lg:block shrink-0">
            <UserProfileDropdown className="hidden lg:inline-block" />
          </div>
        </div>

        {/* ============================================================== */}
        {/* DEMO & FEEDBACK BANNERS                                        */}
        {/* ============================================================== */}
        {isDemoAccount && leadSummary && (
          <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] px-4 py-2.5 flex items-center gap-2 text-xs text-[#0B1A3E]">
            <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
            <span>
              <strong>Demo Sample Activity:</strong> Showing isolated sandbox events for testing notes and status history (not synced from live Meta or Google accounts).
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
        {/* LOADING / NOT FOUND / CONTENT                                  */}
        {/* ============================================================== */}
        {isLoading ? (
          <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-10 flex flex-col items-center justify-center gap-3 text-sm text-[#687184]">
            <Loader2 className="w-7 h-7 animate-spin text-[#0867E8]" />
            <span>Loading activity timeline...</span>
          </div>
        ) : !leadSummary ? (
          <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-10 text-center space-y-3">
            <XCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h1 className="text-xl font-bold text-[#0B1A3E]">
              Lead Activity Unavailable
            </h1>
            <p className="text-sm text-[#687184]">
              This lead was not found or belongs to another business workspace.
            </p>
            <Link
              href="/leads"
              className="inline-block px-4 py-2.5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold transition-colors"
            >
              Return to Leads Center
            </Link>
          </div>
        ) : (
          <>
            {/* ============================================================ */}
            {/* PAGE HEADER                                                  */}
            {/* ============================================================ */}
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
                  Lead Activity
                </h1>
                <p className="text-sm text-[#687184] mt-1">
                  History and follow-ups for {leadSummary.name}.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs sm:text-sm font-medium text-[#687184]">
                  Current Status:
                </span>
                <span
                  className={`inline-flex items-center px-3.5 py-1 rounded-full text-xs sm:text-sm font-semibold ${
                    HEADER_STATUS_BADGE_STYLES[leadSummary.status]
                  }`}
                >
                  {leadSummary.status}
                </span>
              </div>
            </header>

            {/* ============================================================ */}
            {/* TWO-COLUMN LAYOUT (~65% LEFT / ~35% RIGHT)                   */}
            {/* ============================================================ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: ACTIVITY TIMELINE (65% -> 8 of 12 cols) */}
              <section
                aria-labelledby="activity-timeline-heading"
                className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between"
              >
                <div>
                  <h2
                    id="activity-timeline-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E] mb-6"
                  >
                    Activity Timeline
                  </h2>

                  {activities.length === 0 ? (
                    <div className="py-10 text-center text-sm text-[#687184]">
                      No activity recorded yet for this lead.
                    </div>
                  ) : (
                    <ol className="space-y-0">
                      {activities.map((ev, index) => {
                        const isLast = index === activities.length - 1;
                        const headline = getEventHeadline(
                          ev,
                          leadSummary.leadFormName
                        );

                        return (
                          <li
                            key={ev.id}
                            className="relative flex items-start gap-4 pb-7 last:pb-2"
                          >
                            {/* Thin Vertical Blue Line */}
                            {!isLast && (
                              <span
                                aria-hidden="true"
                                className="absolute left-[17px] top-[36px] bottom-0 w-[1.5px] bg-[#BFDBFE]"
                              />
                            )}

                            {/* Circular Event Icon Chip */}
                            <div
                              aria-hidden="true"
                              className="relative z-10 w-9 h-9 rounded-full border border-[#93C5FD] bg-[#E9F2FF] flex items-center justify-center shrink-0"
                            >
                              {renderTimelineIcon(ev.type)}
                            </div>

                            {/* Event Content */}
                            <div className="min-w-0 flex-1 pt-0.5 space-y-1.5">
                              <p className="text-sm sm:text-[15px] font-bold text-[#0B1A3E]">
                                {headline}
                              </p>

                              {/* Previous Status -> New Status Badges */}
                              {ev.previousStatus && ev.newStatus && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                      INLINE_STATUS_BADGE_STYLES[ev.previousStatus]
                                    }`}
                                  >
                                    {ev.previousStatus}
                                  </span>
                                  <ArrowRight
                                    className="w-3.5 h-3.5 text-[#0B1A3E]"
                                    aria-hidden="true"
                                  />
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                      INLINE_STATUS_BADGE_STYLES[ev.newStatus]
                                    }`}
                                  >
                                    {ev.newStatus}
                                  </span>
                                </div>
                              )}

                              {/* Note Content */}
                              {ev.noteContent && (
                                <p className="text-sm text-[#0B1A3E] whitespace-pre-wrap break-words">
                                  {ev.noteContent}
                                </p>
                              )}

                              {/* Actor + Server Timestamp */}
                              <p className="text-xs text-[#687184]">
                                {ev.actorName && ev.type !== "lead_assigned"
                                  ? `${ev.actorName} • `
                                  : ""}
                                {formatClientDateTime(ev.timestamp, mounted)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>

                {activities.length > 0 && (
                  <div className="mt-6 pt-4 border-t border-[#E3E8F2]/80 text-xs sm:text-sm text-[#687184]">
                    Showing {activities.length}{" "}
                    {activities.length === 1 ? "activity" : "activities"}
                  </div>
                )}
              </section>

              {/* RIGHT: ADD FOLLOW-UP + LEAD SUMMARY (35% -> 4 of 12 cols) */}
              <div className="lg:col-span-4 space-y-6">
                {/* 1. ADD FOLLOW-UP CARD */}
                <section
                  aria-labelledby="add-followup-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
                >
                  <h2
                    id="add-followup-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                  >
                    Add Follow-up
                  </h2>

                  {!canAddFollowUp ? (
                    <p className="text-xs text-[#687184]">
                      Your role has read-only access to lead activity.
                    </p>
                  ) : (
                    <form onSubmit={handleAddNote} className="space-y-3">
                      <textarea
                        rows={4}
                        maxLength={2000}
                        value={noteContent}
                        onChange={(e) => {
                          setNoteContent(e.target.value);
                          if (noteError) setNoteError(null);
                        }}
                        placeholder="Write a follow-up note..."
                        aria-label="Follow-up note"
                        className="w-full rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] p-3 text-sm text-[#0B1A3E] placeholder-[#687184]/60 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                      />

                      {noteError && (
                        <p className="text-xs text-red-600 font-medium">
                          {noteError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={isSavingNote}
                        className="w-full h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isSavingNote && (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        <span>{isSavingNote ? "Saving..." : "Add Note"}</span>
                      </button>
                    </form>
                  )}
                </section>

                {/* 2. LEAD SUMMARY CARD */}
                <section
                  aria-labelledby="lead-summary-heading"
                  className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-3"
                >
                  <h2
                    id="lead-summary-heading"
                    className="text-base sm:text-lg font-bold text-[#0B1A3E]"
                  >
                    Lead Summary
                  </h2>

                  <dl className="divide-y divide-[#E3E8F2]/80 text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#687184]">Lead</dt>
                      <dd className="font-semibold text-[#0B1A3E] text-right">
                        <Link
                          href={`/leads/${leadSummary.id}`}
                          className="hover:text-[#0867E8] transition-colors"
                        >
                          {leadSummary.name}
                        </Link>
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#687184]">Campaign</dt>
                      <dd className="font-semibold text-right">
                        {canViewCampaign ? (
                          <Link
                            href={`/campaigns/${leadSummary.campaignId}`}
                            className="text-[#0867E8] hover:underline"
                          >
                            {leadSummary.campaignName}
                          </Link>
                        ) : (
                          <span className="text-[#0B1A3E]">
                            {leadSummary.campaignName}
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#687184]">Source</dt>
                      <dd className="font-medium text-[#0B1A3E] text-right">
                        {leadSummary.source}
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#687184]">Status</dt>
                      <dd className="font-medium text-[#0B1A3E] text-right">
                        {leadSummary.status}
                      </dd>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <dt className="text-[#687184]">Received</dt>
                      <dd className="font-medium text-[#0B1A3E] text-right">
                        {formatClientDate(leadSummary.receivedAt, mounted)}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}

export default function LeadActivityPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <main className="page-container flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-sm text-[#687184] py-16">
              <Loader2 className="w-7 h-7 animate-spin text-[#0867E8]" />
              <span>Loading lead activity...</span>
            </div>
          </main>
        </AppShell>
      }
    >
      <LeadActivityContent />
    </Suspense>
  );
}
