"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Check,
  ChevronRight,
  MapPin,
  FileText,
  Image as ImageIcon,
  Users,
  Wallet,
  Info,
  Megaphone,
  AlertCircle,
  Loader2,
  RefreshCw,
  BarChart3,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { SmartCampaignSteps } from "@/components/ai-strategies/SmartCampaignSteps";
import type {
  AiStrategyRecord,
  StrategyPrimaryGoal,
  TargetLocationBrief,
} from "@/lib/strategiesStore";
import type {
  AiServiceCapabilities,
  ValidatedLocationSuggestion,
} from "@/lib/aiStrategyService";
import {
  BRIEF_DURATION_OPTIONS,
  isLaunchedSubmissionStatus,
  validateBriefBudget,
} from "@/lib/smartCampaignRules";

const GOAL_OPTIONS: Array<{ label: string; hint: string; goal: StrategyPrimaryGoal }> = [
  { label: "Get more enquiries", hint: "Calls, forms and messages", goal: "Lead generation" },
  { label: "Get website visits", hint: "People visiting your site", goal: "Traffic" },
  { label: "Get more engagement", hint: "Likes, comments and chats", goal: "Engagement" },
  { label: "Get known locally", hint: "Reach many nearby people", goal: "Awareness" },
];

const PREPARE_ITEMS = [
  { label: "Three ready-to-use ad designs", icon: ImageIcon },
  { label: "Ad text, headline and button", icon: FileText },
  { label: "Who should see your ad and where", icon: MapPin },
  { label: "How you'll receive enquiries", icon: Users },
  { label: "How your budget is spent", icon: Wallet },
];

const EXAMPLE_BRIEF = {
  description:
    "I run an elevator installation and maintenance company in Hubballi, Karnataka. I want more enquiries from builders and apartment owners for new installations and annual maintenance contracts.",
  goal: "Lead generation" as StrategyPrimaryGoal,
  budget: "15000",
  durationDays: 30,
};

type HistoryStatus = { label: string; className: string };

function getHistoryStatus(item: AiStrategyRecord): HistoryStatus {
  if (isLaunchedSubmissionStatus(item.launchState?.submissionStatus)) {
    return { label: "Launched", className: "bg-[#E4F7EC] text-[#16865C] border border-[#16865C]/20" };
  }
  if (item.status === "Generated") {
    return { label: "Ready to review", className: "bg-[#E9F2FF] text-[#0867E8] border border-[#5AA8FA]/40" };
  }
  if (item.status === "Generating") {
    return { label: "Creating...", className: "bg-[#E9F2FF] text-[#0867E8] border border-[#5AA8FA]/40" };
  }
  if (item.status === "Failed") {
    return { label: "Needs retry", className: "bg-[#FDEBEC] text-[#DC3545] border border-[#DC3545]/20" };
  }
  return { label: "Draft", className: "bg-[#F5F6FC] text-[#687184] border border-[#E3E8F2]" };
}

function MetaInfinityIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M6.9 7.2C4.6 7.2 3 9.2 3 12C3 14.8 4.6 16.8 6.8 16.8C8.5 16.8 9.9 15.6 11.4 13.1L12.6 11C14.1 8.4 15.5 7.2 17.2 7.2C19.4 7.2 21 9.2 21 12C21 14.8 19.4 16.8 17.1 16.8C15.5 16.8 14.2 15.8 12.9 13.9"
        stroke="#0867E8"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function AiSmartCampaignsBriefPage() {
  const router = useRouter();

  const [description, setDescription] = useState("");
  const [goal, setGoal] = useState<StrategyPrimaryGoal>("Lead generation");
  const [budgetInput, setBudgetInput] = useState("");
  const [durationDays, setDurationDays] = useState<number>(30);

  // Location is extracted from the description; the field appears only when needed.
  const [showLocationField, setShowLocationField] = useState(false);
  const [locationPrompt, setLocationPrompt] = useState<string | null>(null);
  const [locationText, setLocationText] = useState("");
  const [selectedValidatedLoc, setSelectedValidatedLoc] =
    useState<ValidatedLocationSuggestion | null>(null);
  const [locationSuggestions, setLocationSuggestions] = useState<ValidatedLocationSuggestion[]>([]);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [isSearchingLocations, setIsSearchingLocations] = useState(false);

  const [capabilities, setCapabilities] = useState<AiServiceCapabilities | null>(null);
  const [strategies, setStrategies] = useState<AiStrategyRecord[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [formError, setFormError] = useState<{ field?: string; message: string } | null>(null);
  const [aiError, setAiError] = useState<{
    message: string;
    missingEnvVars?: string[];
    failedStrategyId?: string;
  } | null>(null);

  const locationBoxRef = useRef<HTMLDivElement>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);

  const loadStrategies = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/ai-strategies", { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/login?redirect=/ai-strategies");
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setListError(json?.error?.message || "Unable to load your campaigns.");
        return;
      }
      setListError(null);
      setStrategies(Array.isArray(json.strategies) ? json.strategies : []);
      if (json.capabilities) setCapabilities(json.capabilities);
    } catch {
      setListError("Network error while loading your campaigns.");
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStrategies();
  }, [loadStrategies]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (locationBoxRef.current && !locationBoxRef.current.contains(e.target as Node)) {
        setShowLocationDropdown(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  // Optional Meta location lookup when the location field is shown and Meta is configured
  useEffect(() => {
    if (!showLocationField || !capabilities?.metaLocationSearchConfigured) return;
    const q = locationText.trim();
    if (q.length < 2 || (selectedValidatedLoc && selectedValidatedLoc.displayName === q)) return;

    const timer = setTimeout(async () => {
      setIsSearchingLocations(true);
      try {
        const res = await fetch(`/api/v1/ai-strategies/locations?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const json = await res.json();
          setLocationSuggestions(Array.isArray(json.results) ? json.results : []);
        }
      } catch {
        // Degrade to a pending text location
      } finally {
        setIsSearchingLocations(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [locationText, showLocationField, capabilities?.metaLocationSearchConfigured, selectedValidatedLoc]);

  const buildLocationPayload = (): TargetLocationBrief | null => {
    const clean = locationText.trim();
    if (!showLocationField || clean.length < 2) return null;
    if (
      selectedValidatedLoc &&
      selectedValidatedLoc.displayName === clean &&
      selectedValidatedLoc.metaTargetingKey
    ) {
      return selectedValidatedLoc;
    }
    return {
      rawText: clean,
      displayName: clean,
      metaTargetingKey: null,
      status: "pending_meta_validation",
    };
  };

  const validateBrief = (): { field?: string; message: string } | null => {
    const trimmed = description.trim();
    if (trimmed.length < 20 || trimmed.split(/\s+/).filter(Boolean).length < 4) {
      return {
        field: "description",
        message: "Tell us a little more about your business and what you'd like to achieve.",
      };
    }
    const budget = Number(budgetInput.replace(/[,\s₹]/g, ""));
    const budgetIssue = validateBriefBudget(budget, durationDays);
    if (budgetIssue) return { field: "budget", message: budgetIssue };
    if (showLocationField && locationText.trim().length < 2) {
      return { field: "location", message: "Enter the city or area where your ads should be shown." };
    }
    return null;
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isGenerating) return;

    setFormError(null);
    setAiError(null);

    const issue = validateBrief();
    if (issue) {
      setFormError(issue);
      return;
    }

    setIsGenerating(true);
    try {
      const location = buildLocationPayload();
      const res = await fetch("/api/v1/ai-strategies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessDescription: description.trim(),
          goal,
          totalBudgetInr: Number(budgetInput.replace(/[,\s₹]/g, "")),
          durationDays,
          ...(location ? { targetLocation: location } : {}),
          mode: "generate",
        }),
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/ai-strategies");
        return;
      }

      const json = await res.json().catch(() => ({}));

      if (json?.error?.code === "LOCATION_REQUIRED") {
        setShowLocationField(true);
        setLocationPrompt(json.error.message);
        if (!locationText.trim() && json.error.suggestedLocation) {
          setLocationText(json.error.suggestedLocation);
        }
        setTimeout(() => locationInputRef.current?.focus(), 50);
        return;
      }

      if (!res.ok || !json.success) {
        if (json?.error?.code === "VALIDATION_ERROR") {
          setFormError({ field: json.error.field, message: json.error.message });
          return;
        }
        await loadStrategies();
        setAiError({
          message: json?.error?.message || "We couldn't create your campaign right now. Please try again.",
          missingEnvVars: Array.isArray(json?.error?.missingEnvVars) ? json.error.missingEnvVars : undefined,
          failedStrategyId: json?.strategy?.id,
        });
        return;
      }

      if (json?.strategy?.id) {
        router.push(`/ai-strategies/${encodeURIComponent(json.strategy.id)}`);
      }
    } catch {
      setAiError({ message: "Network error while contacting the AI service." });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRetryFailed = async () => {
    if (isGenerating) return;
    if (!aiError?.failedStrategyId) {
      await handleGenerate();
      return;
    }
    setIsGenerating(true);
    setAiError(null);
    try {
      const res = await fetch(
        `/api/v1/ai-strategies/${encodeURIComponent(aiError.failedStrategyId)}/generate`,
        { method: "POST" }
      );
      if (res.status === 401) {
        window.location.replace("/login?redirect=/ai-strategies");
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        await loadStrategies();
        setAiError({
          message: json?.error?.message || "Campaign creation could not complete. Please retry.",
          missingEnvVars: Array.isArray(json?.error?.missingEnvVars) ? json.error.missingEnvVars : undefined,
          failedStrategyId: json?.strategy?.id || aiError.failedStrategyId,
        });
        return;
      }
      if (json?.strategy?.id) {
        router.push(`/ai-strategies/${encodeURIComponent(json.strategy.id)}`);
      }
    } catch {
      setAiError({
        message: "Network error while retrying.",
        failedStrategyId: aiError.failedStrategyId,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const fieldBorder = (field: string) =>
    formError?.field === field ? "border-[#DC3545]" : "border-[#D9E2EF]";

  return (
    <AppShell>
      <main className="page-container space-y-6">
        <header className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[32px] font-bold tracking-tight text-[#0B1A3E] leading-tight">
                AI Smart Campaigns
              </h1>
              <p className="text-sm sm:text-[15px] text-[#687184] mt-1.5">
                Describe your business goals and let AI create, plan and optimize your advertising campaigns.
              </p>
            </div>
            <div
              className="self-start inline-flex items-center gap-2 rounded-full border border-[#E3E8F2] bg-[#FFFFFF] px-4 py-2 text-xs sm:text-sm font-medium text-[#0B1A3E] shadow-[0_4px_12px_rgba(8,26,59,0.04)] shrink-0"
              title="Supported advertising platform"
            >
              <MetaInfinityIcon className="w-4 h-4 shrink-0" />
              <span>Facebook &amp; Instagram</span>
            </div>
          </div>
          <SmartCampaignSteps current={1} />
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* BRIEF FORM */}
          <section
            aria-labelledby="brief-heading"
            className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="brief-heading" className="font-display text-lg sm:text-xl font-bold text-[#0B1A3E]">
                  Describe your campaign
                </h2>
                <p className="text-xs sm:text-sm text-[#687184] mt-1">
                  Write it the way you&apos;d explain it to a friend. AI handles the technical setup.
                </p>
              </div>
              {!description && (
                <button
                  type="button"
                  onClick={() => {
                    setDescription(EXAMPLE_BRIEF.description);
                    setGoal(EXAMPLE_BRIEF.goal);
                    setBudgetInput(EXAMPLE_BRIEF.budget);
                    setDurationDays(EXAMPLE_BRIEF.durationDays);
                    setFormError(null);
                  }}
                  className="text-xs font-semibold text-[#0867E8] hover:underline cursor-pointer shrink-0"
                >
                  Show me an example
                </button>
              )}
            </div>

            <form onSubmit={handleGenerate} className="mt-5 space-y-6" noValidate>
              {/* Large description prompt */}
              <div>
                <label htmlFor="brief-description" className="block text-sm font-semibold text-[#0B1A3E] mb-1.5">
                  What does your business do, and who are your customers?
                </label>
                <textarea
                  id="brief-description"
                  rows={7}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (formError?.field === "description") setFormError(null);
                  }}
                  disabled={isGenerating}
                  placeholder="e.g. We run a dental clinic in Pune offering implants and braces. We want more appointment bookings from families and working professionals nearby."
                  className={`w-full min-h-[180px] rounded-[14px] border ${fieldBorder("description")} bg-[#FFFFFF] px-4 py-3.5 text-[15px] text-[#0B1A3E] placeholder-[#687184]/75 leading-relaxed focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 transition-colors resize-y disabled:bg-[#F5F6FC] disabled:cursor-not-allowed`}
                />
                <p className="text-[11px] text-[#687184] mt-1.5">
                  Mention your city or service area. AI picks up your services, location and likely customers from this.
                </p>
              </div>

              {/* Advertising goal */}
              <fieldset>
                <legend className="block text-sm font-semibold text-[#0B1A3E] mb-2">
                  What do you want from your ads?
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {GOAL_OPTIONS.map((opt) => {
                    const selected = goal === opt.goal;
                    return (
                      <button
                        key={opt.goal}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setGoal(opt.goal)}
                        aria-pressed={selected}
                        className={`text-left flex items-start gap-3 px-4 py-3 rounded-[14px] border transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                          selected
                            ? "bg-[#E9F2FF] border-[#0867E8]"
                            : "bg-white border-[#E3E8F2] hover:bg-[#F5F6FC]"
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected ? "border-[#0867E8] bg-[#0867E8]" : "border-[#D9E2EF] bg-white"
                          }`}
                        >
                          {selected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3.5} />}
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-[#0B1A3E]">{opt.label}</span>
                          <span className="block text-xs text-[#687184]">{opt.hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Budget + Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="brief-budget" className="block text-sm font-semibold text-[#0B1A3E] mb-1.5">
                    Total advertising budget
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#687184]">
                      ₹
                    </span>
                    <input
                      id="brief-budget"
                      type="text"
                      inputMode="numeric"
                      value={budgetInput}
                      disabled={isGenerating}
                      onChange={(e) => {
                        setBudgetInput(e.target.value.replace(/[^\d,]/g, ""));
                        if (formError?.field === "budget") setFormError(null);
                      }}
                      placeholder="15,000"
                      className={`w-full h-11 pl-8 pr-3.5 rounded-[12px] border ${fieldBorder("budget")} bg-white text-sm text-[#0B1A3E] placeholder-[#687184]/70 focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 disabled:bg-[#F5F6FC]`}
                    />
                  </div>
                  <p className="text-[11px] text-[#687184] mt-1">
                    Reserved from your wallet only when you launch.
                  </p>
                </div>

                <div>
                  <label htmlFor="brief-duration" className="block text-sm font-semibold text-[#0B1A3E] mb-1.5">
                    How long should it run?
                  </label>
                  <select
                    id="brief-duration"
                    value={durationDays}
                    disabled={isGenerating}
                    onChange={(e) => {
                      setDurationDays(Number(e.target.value));
                      if (formError?.field === "budget") setFormError(null);
                    }}
                    className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 cursor-pointer disabled:bg-[#F5F6FC]"
                  >
                    {BRIEF_DURATION_OPTIONS.map((opt) => (
                      <option key={opt.days} value={opt.days}>
                        {opt.label} ({opt.days} days)
                      </option>
                    ))}
                  </select>
                  {Number(budgetInput.replace(/[,\s]/g, "")) > 0 && (
                    <p className="text-[11px] text-[#687184] mt-1">
                      About ₹
                      {Math.round(Number(budgetInput.replace(/[,\s]/g, "")) / durationDays).toLocaleString("en-IN")}{" "}
                      per day
                    </p>
                  )}
                </div>
              </div>

              {/* Location: asked only when it can't be found in the description */}
              {showLocationField ? (
                <div ref={locationBoxRef} className="relative">
                  {locationPrompt && (
                    <div className="mb-2 rounded-[12px] bg-[#E9F2FF] border border-[#0867E8]/20 px-3.5 py-2.5 flex items-start gap-2 text-xs sm:text-sm text-[#0B1A3E]">
                      <Info className="w-4 h-4 text-[#0867E8] shrink-0 mt-0.5" />
                      <span>{locationPrompt}</span>
                    </div>
                  )}
                  <label htmlFor="brief-location" className="block text-sm font-semibold text-[#0B1A3E] mb-1.5">
                    Where should your ads be shown?
                  </label>
                  <input
                    id="brief-location"
                    ref={locationInputRef}
                    type="text"
                    value={locationText}
                    disabled={isGenerating}
                    onFocus={() => setShowLocationDropdown(true)}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setLocationText(nextVal);
                      setSelectedValidatedLoc(null);
                      if (nextVal.trim().length < 2) setLocationSuggestions([]);
                      setShowLocationDropdown(true);
                      if (formError?.field === "location") setFormError(null);
                    }}
                    placeholder="e.g. Hubballi, Karnataka"
                    className={`w-full h-11 px-3.5 rounded-[12px] border ${fieldBorder("location")} bg-white text-sm text-[#0B1A3E] placeholder-[#687184]/70 focus:border-[#0867E8] focus:ring-2 focus:ring-[#0867E8]/15 disabled:bg-[#F5F6FC]`}
                  />
                  {showLocationDropdown &&
                    capabilities?.metaLocationSearchConfigured &&
                    (isSearchingLocations || locationSuggestions.length > 0) && (
                      <ul className="absolute left-0 right-0 mt-1.5 max-h-52 overflow-y-auto rounded-[12px] border border-[#E3E8F2] bg-[#FFFFFF] shadow-[0_12px_28px_rgba(8,26,59,0.12)] py-1 z-30">
                        {isSearchingLocations ? (
                          <li className="px-3.5 py-2.5 text-xs text-[#687184] flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0867E8]" />
                            <span>Searching locations...</span>
                          </li>
                        ) : (
                          locationSuggestions.map((item) => (
                            <li key={item.metaTargetingKey || item.displayName}>
                              <button
                                type="button"
                                onClick={() => {
                                  setLocationText(item.displayName);
                                  setSelectedValidatedLoc(item);
                                  setShowLocationDropdown(false);
                                }}
                                className="w-full text-left px-3.5 py-2 text-xs sm:text-sm text-[#0B1A3E] hover:bg-[#E9F2FF] flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="truncate font-medium">{item.displayName}</span>
                                <span className="text-[10px] font-semibold uppercase text-[#16865C] bg-[#E4F7EC] px-2 py-0.5 rounded-full shrink-0">
                                  Verified
                                </span>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLocationField(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0867E8] hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Add a specific location (optional)</span>
                </button>
              )}

              {formError && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[#DC3545]/25 bg-[#FDEBEC] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#DC3545] font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError.message}</span>
                </div>
              )}

              {aiError && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[#DC3545]/25 bg-[#FDEBEC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#DC3545]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Your campaign could not be created</span>
                    </div>
                    <p className="text-[#0B1A3E] text-xs">{aiError.message}</p>
                    {aiError.missingEnvVars && aiError.missingEnvVars.length > 0 && (
                      <p className="text-[11px] text-[#687184]">
                        Missing server config:{" "}
                        <span className="font-mono font-semibold text-[#0B1A3E]">
                          {aiError.missingEnvVars.join(" or ")}
                        </span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleRetryFailed}
                    disabled={isGenerating}
                    className="h-9 px-4 rounded-[10px] bg-[#FFFFFF] border border-[#DC3545]/40 text-xs font-semibold text-[#DC3545] inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="w-full h-[52px] rounded-[14px] bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] disabled:bg-[#9DB5DA] disabled:cursor-not-allowed text-white text-[15px] sm:text-base font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(8,103,232,0.22)] transition-colors cursor-pointer"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                      <span>Creating your campaign...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 shrink-0" strokeWidth={2} />
                      <span>Generate My Campaign</span>
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-[#687184] mt-3">
                  Nothing is published or charged until you confirm in Step 3.
                </p>
              </div>
            </form>
          </section>

          {/* WHAT AI WILL PREPARE */}
          <aside
            aria-labelledby="what-ai-prepares-heading"
            className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col"
          >
            <h2 id="what-ai-prepares-heading" className="font-display text-lg font-bold text-[#0B1A3E] mb-3">
              AI will prepare
            </h2>
            <ul className="divide-y divide-[#E3E8F2]">
              {PREPARE_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label} className="py-3.5 flex items-center gap-3.5">
                    <div
                      className="w-9 h-9 rounded-[10px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.9} />
                    </div>
                    <span className="text-sm font-medium text-[#0B1A3E]">{item.label}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 rounded-[12px] bg-[#F5F6FC] border border-[#E3E8F2] px-3.5 py-3 flex items-center gap-2.5 text-xs text-[#687184]">
              <Info className="w-4 h-4 text-[#0867E8] shrink-0" aria-hidden="true" />
              <span>
                Want full manual control instead?{" "}
                <Link href="/campaign-builder" className="font-semibold text-[#0867E8] hover:underline">
                  Use Campaign Builder
                </Link>
              </span>
            </div>
          </aside>
        </div>

        {/* AI SMART CAMPAIGNS HISTORY */}
        <section
          aria-labelledby="history-heading"
          className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]"
        >
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E3E8F2]">
            <h2 id="history-heading" className="font-display text-lg font-bold text-[#0B1A3E]">
              Your AI Smart Campaigns
            </h2>
            {strategies.length > 0 && (
              <span className="text-xs font-medium text-[#687184]">
                {strategies.length} {strategies.length === 1 ? "campaign" : "campaigns"}
              </span>
            )}
          </div>

          {isLoadingList ? (
            <div className="py-6 space-y-3 animate-pulse">
              {[0, 1].map((idx) => (
                <div key={idx} className="h-14 rounded-[12px] bg-[#F5F6FC] border border-[#E3E8F2]" />
              ))}
            </div>
          ) : listError ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#DC3545] font-medium">{listError}</p>
              <button
                type="button"
                onClick={() => void loadStrategies()}
                className="px-4 py-2 rounded-[10px] border border-[#0867E8] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF] cursor-pointer"
              >
                Retry Loading
              </button>
            </div>
          ) : strategies.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-11 h-11 rounded-[12px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0B1A3E]">No campaigns yet</h3>
              <p className="text-xs sm:text-sm text-[#687184] max-w-md mx-auto">
                Describe your business above and click Generate My Campaign to create your first one.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E3E8F2]">
              {strategies.map((item) => {
                const status = getHistoryStatus(item);
                const launched = isLaunchedSubmissionStatus(item.launchState?.submissionStatus);
                const linkedCampaignId = item.launchState?.linkedCampaignId;
                const base = `/ai-strategies/${encodeURIComponent(item.id)}`;
                return (
                  <li key={item.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div
                        className="w-9 h-9 rounded-[10px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <Megaphone className="w-4 h-4" strokeWidth={1.9} />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={launched ? `${base}/review` : base}
                          className="text-sm font-semibold text-[#0B1A3E] hover:text-[#0867E8] transition-colors truncate block"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-[#687184] truncate">
                          {item.goal} • {item.targetLocation.displayName}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0 ml-auto">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold leading-none ${status.className}`}
                      >
                        {status.label}
                      </span>

                      {launched ? (
                        <>
                          {linkedCampaignId && (
                            <Link
                              href={`/campaigns/${encodeURIComponent(linkedCampaignId)}`}
                              className="text-xs sm:text-sm font-semibold text-[#0B1A3E] hover:underline whitespace-nowrap"
                            >
                              View campaign
                            </Link>
                          )}
                          <Link
                            href={`${base}/performance`}
                            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline whitespace-nowrap"
                          >
                            <BarChart3 className="w-4 h-4 shrink-0" />
                            <span>AI Performance Advisor</span>
                          </Link>
                        </>
                      ) : (
                        <div className="inline-flex items-center gap-3">
                          <Link
                            href={base}
                            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline whitespace-nowrap"
                          >
                            <span>Continue</span>
                            <ChevronRight className="w-4 h-4 shrink-0" />
                          </Link>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={async () => {
                              setDeletingId(item.id);
                              try {
                                const res = await fetch(
                                  `/api/v1/ai-strategies/${encodeURIComponent(item.id)}`,
                                  { method: "DELETE" }
                                );
                                if (res.ok) {
                                  setStrategies((prev) => prev.filter((s) => s.id !== item.id));
                                }
                              } finally {
                                setDeletingId(null);
                              }
                            }}
                            title="Delete draft campaign"
                            aria-label={`Delete ${item.title}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#687184] hover:text-[#DC3545] disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{deletingId === item.id ? "Deleting..." : "Delete"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </AppShell>
  );
}
