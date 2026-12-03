"use client";

import React, { useState, useEffect } from "react";
import { X, AlertCircle, Loader2, Plus, Trash2, CheckCircle2, Clock } from "lucide-react";
import type {
  AiStrategyRecord,
  AudienceModeOption,
  MetaTargetingOption,
  StructuredAiStrategy,
} from "@/lib/strategiesStore";
import type {
  AiServiceCapabilities,
  LeadDestinationKey,
  SupportedLeadDestinationInfo,
  ValidatedLocationSuggestion,
} from "@/lib/aiStrategyService";

export type ActiveEditorSection =
  | "targeting"
  | "copy"
  | "leadPlan"
  | "budget"
  | null;

interface StrategySectionEditorsProps {
  activeSection: ActiveEditorSection;
  strategy: AiStrategyRecord;
  structured: StructuredAiStrategy;
  capabilities: AiServiceCapabilities | null;
  supportedDestinations: SupportedLeadDestinationInfo[];
  onClose: () => void;
  onSaved: (
    updated: AiStrategyRecord,
    nextDestinations?: SupportedLeadDestinationInfo[]
  ) => void;
}

const ALL_CTAS = [
  "Get Quote",
  "Learn More",
  "Send Message",
  "Sign Up",
  "Contact Us",
  "Book Now",
  "Call Now",
];

const RADIUS_OPTIONS = [5, 10, 15, 25, 50];

export function StrategySectionEditors({
  activeSection,
  strategy,
  structured,
  capabilities,
  supportedDestinations,
  onClose,
  onSaved,
}: StrategySectionEditorsProps) {
  if (!activeSection) return null;
  return (
    <EditorModalContent
      key={`${activeSection}:${strategy.updatedAt}`}
      activeSection={activeSection}
      strategy={strategy}
      structured={structured}
      capabilities={capabilities}
      supportedDestinations={supportedDestinations}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function EditorModalContent({
  activeSection,
  strategy,
  structured,
  capabilities,
  supportedDestinations,
  onClose,
  onSaved,
}: {
  activeSection: Exclude<ActiveEditorSection, null>;
  strategy: AiStrategyRecord;
  structured: StructuredAiStrategy;
  capabilities: AiServiceCapabilities | null;
  supportedDestinations: SupportedLeadDestinationInfo[];
  onClose: () => void;
  onSaved: (
    updated: AiStrategyRecord,
    nextDestinations?: SupportedLeadDestinationInfo[]
  ) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Targeting state
  const [locDisplay, setLocDisplay] = useState(strategy.targetLocation.displayName);
  const [validatedLoc, setValidatedLoc] =
    useState<ValidatedLocationSuggestion | null>(null);
  const [locResults, setLocResults] = useState<ValidatedLocationSuggestion[]>([]);
  const [radiusKm, setRadiusKm] = useState<number>(
    structured.locationSuggestions[0]?.radiusKm || 25
  );
  const [ageMin, setAgeMin] = useState<number>(
    structured.targetAudienceSuggestions.ageRange.min || 24
  );
  const [ageMax, setAgeMax] = useState<number>(
    structured.targetAudienceSuggestions.ageRange.max || 55
  );
  const [audienceMode, setAudienceMode] = useState<AudienceModeOption>(
    structured.targetAudienceSuggestions.audienceMode || "Advantage+ suggestions"
  );
  const [segmentsText, setSegmentsText] = useState<string>(
    structured.targetAudienceSuggestions.audienceSegments.join(", ")
  );
  const [targetingOpts, setTargetingOpts] = useState<MetaTargetingOption[]>(
    structured.targetAudienceSuggestions.metaTargetingOptions || []
  );
  const [newTargetingLabel, setNewTargetingLabel] = useState("");

  // Copy state
  const [primaryText, setPrimaryText] = useState(structured.primaryAdCopy);
  const [headline, setHeadline] = useState(
    structured.selectedHeadline || structured.headlineOptions[0] || ""
  );
  const [cta, setCta] = useState(
    structured.selectedCta || structured.ctaSuggestions[0] || "Learn More"
  );
  const [themesText, setThemesText] = useState(
    structured.messagingThemes.join(", ")
  );

  // Lead plan state
  const [destination, setDestination] = useState<string>(
    structured.leadGenerationApproach.recommendedChannel || "Meta Instant Form"
  );
  const [conversionGoal, setConversionGoal] = useState<string>(
    structured.leadGenerationApproach.conversionGoal || "Qualified enquiries"
  );
  const [formFields, setFormFields] = useState<string[]>(
    structured.leadGenerationApproach.leadFormFields.length > 0
      ? structured.leadGenerationApproach.leadFormFields
      : ["Name", "Phone"]
  );
  const [newFieldText, setNewFieldText] = useState("");
  const [followUp, setFollowUp] = useState(
    structured.leadGenerationApproach.followUpCadence ||
      "Contact within one business day"
  );

  // Budget state
  const [dailyBudget, setDailyBudget] = useState<string>(
    String(structured.budgetRecommendations.suggestedDailyBudgetInr || 500)
  );
  const [durationDays, setDurationDays] = useState<string>(
    String(structured.budgetRecommendations.recommendedDurationDays || 30)
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  useEffect(() => {
    if (
      activeSection !== "targeting" ||
      !capabilities?.metaLocationSearchConfigured
    ) {
      return;
    }
    const q = locDisplay.trim();
    if (q.length < 2 || validatedLoc?.displayName === q) return;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/ai-strategies/locations?q=${encodeURIComponent(q)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const json = await res.json();
          setLocResults(Array.isArray(json.results) ? json.results : []);
        }
      } catch {
        // Ignore transient autocomplete error
      }
    }, 280);
    return () => clearTimeout(t);
  }, [activeSection, locDisplay, capabilities?.metaLocationSearchConfigured, validatedLoc]);

  const submitPatch = async (payload: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/ai-strategies/${encodeURIComponent(strategy.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (res.status === 401) {
        window.location.replace(
          `/login?redirect=/ai-strategies/${encodeURIComponent(strategy.id)}`
        );
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.strategy) {
        setError(json?.error?.message || "Failed to save changes.");
        return;
      }
      onSaved(json.strategy, json.supportedLeadDestinations);
      onClose();
    } catch {
      setError("Network error while saving strategy edits.");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (activeSection === "targeting") {
      if (locDisplay.trim().length < 2) {
        setError("Please enter a valid target city or region.");
        return;
      }
      if (ageMin < 18 || ageMax > 65 || ageMax <= ageMin) {
        setError("Age range must be between 18 and 65 with max > min.");
        return;
      }
      const segments = segmentsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (segments.length === 0) {
        setError("Add at least one target audience segment.");
        return;
      }
      const isMetaValidated =
        validatedLoc?.displayName === locDisplay.trim() &&
        Boolean(validatedLoc?.metaTargetingKey);
      await submitPatch({
        section: "targeting",
        data: {
          locationDisplayName: locDisplay.trim(),
          metaLocationStatus: isMetaValidated
            ? "validated"
            : strategy.targetLocation.displayName === locDisplay.trim()
              ? strategy.targetLocation.status
              : "pending_meta_validation",
          metaTargetingKey: isMetaValidated
            ? validatedLoc?.metaTargetingKey
            : strategy.targetLocation.displayName === locDisplay.trim()
              ? strategy.targetLocation.metaTargetingKey
              : null,
          radiusKm,
          ageMin,
          ageMax,
          audienceSegments: segments,
          audienceMode,
          metaTargetingOptions: targetingOpts,
        },
      });
      return;
    }

    if (activeSection === "copy") {
      if (!primaryText.trim() || primaryText.trim().length > 2200) {
        setError("Primary ad text must be 1–2,200 characters.");
        return;
      }
      if (!headline.trim() || headline.trim().length > 120) {
        setError("Headline must be 1–120 characters.");
        return;
      }
      const themes = themesText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      await submitPatch({
        section: "copy",
        data: {
          primaryAdCopy: primaryText.trim(),
          selectedHeadline: headline.trim(),
          selectedCta: cta,
          messagingThemes: themes,
        },
      });
      return;
    }

    if (activeSection === "leadPlan") {
      const destCheck = supportedDestinations.find(
        (d) => d.destination === (destination as LeadDestinationKey)
      );
      if (destCheck && !destCheck.supported) {
        setError(
          destCheck.reason ||
            "Selected lead destination is not supported by your current connections."
        );
        return;
      }
      if (formFields.length === 0) {
        setError("Add at least one suggested form question.");
        return;
      }
      await submitPatch({
        section: "leadPlan",
        data: {
          recommendedChannel: destination,
          conversionGoal: conversionGoal.trim() || "Qualified enquiries",
          leadFormFields: formFields,
          followUpCadence: followUp.trim(),
        },
      });
      return;
    }

    if (activeSection === "budget") {
      const dailyNum = Math.round(Number(dailyBudget));
      const durNum = Math.round(Number(durationDays));
      if (!Number.isFinite(dailyNum) || dailyNum < 100) {
        setError("Daily budget must be at least ₹100 (Meta INR minimum).");
        return;
      }
      if (!Number.isFinite(durNum) || durNum < 1 || durNum > 365) {
        setError("Duration must be between 1 and 365 days.");
        return;
      }
      await submitPatch({
        section: "budget",
        data: {
          suggestedDailyBudgetInr: dailyNum,
          recommendedDurationDays: durNum,
        },
      });
    }
  };

  const titleBySection: Record<Exclude<ActiveEditorSection, null>, string> = {
    targeting: "Edit Audience & Location",
    copy: "Edit Ad Messaging",
    leadPlan: "Edit Lead Generation Plan",
    budget: "Edit Budget Recommendation",
  };

  const dailyParsed = Math.max(0, Math.round(Number(dailyBudget) || 0));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="strategy-editor-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1B40]/55 backdrop-blur-[1px] overflow-y-auto"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-xl rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] shadow-[0_16px_40px_rgba(8,26,59,0.2)] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E3E8F2] flex items-center justify-between gap-3">
          <h2
            id="strategy-editor-title"
            className="font-display text-lg font-bold text-[#0B1A3E]"
          >
            {titleBySection[activeSection]}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close editor"
            className="p-1.5 rounded-lg text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {activeSection === "targeting" && (
            <>
              <div className="relative">
                <label
                  htmlFor="edit-target-loc"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Target city / region
                </label>
                <input
                  id="edit-target-loc"
                  type="text"
                  value={locDisplay}
                  onChange={(e) => {
                    setLocDisplay(e.target.value);
                    setValidatedLoc(null);
                  }}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                />
                {locResults.length > 0 && (
                  <ul className="mt-1 max-h-40 overflow-y-auto rounded-[12px] border border-[#E3E8F2] bg-white divide-y divide-[#E3E8F2]">
                    {locResults.map((r) => (
                      <li key={r.metaTargetingKey || r.displayName}>
                        <button
                          type="button"
                          onClick={() => {
                            setLocDisplay(r.displayName);
                            setValidatedLoc(r);
                            setLocResults([]);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs text-[#0B1A3E] hover:bg-[#E9F2FF] flex items-center justify-between cursor-pointer"
                        >
                          <span>{r.displayName}</span>
                          <span className="text-[10px] font-semibold text-[#16865C]">
                            Meta Validated
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                  Radius around target location
                </span>
                <div className="flex flex-wrap gap-2">
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setRadiusKm(km)}
                      className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold border cursor-pointer ${
                        radiusKm === km
                          ? "bg-[#0867E8] border-[#0867E8] text-white"
                          : "bg-white border-[#E3E8F2] text-[#0B1A3E] hover:bg-[#F5F6FC]"
                      }`}
                    >
                      +{km} km
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="edit-age-min"
                    className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                  >
                    Min age
                  </label>
                  <input
                    id="edit-age-min"
                    type="number"
                    min={18}
                    max={64}
                    value={ageMin}
                    onChange={(e) => setAgeMin(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-age-max"
                    className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                  >
                    Max age
                  </label>
                  <input
                    id="edit-age-max"
                    type="number"
                    min={19}
                    max={65}
                    value={ageMax}
                    onChange={(e) => setAgeMax(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-audience-mode"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Audience mode
                </label>
                <select
                  id="edit-audience-mode"
                  value={audienceMode}
                  onChange={(e) =>
                    setAudienceMode(e.target.value as AudienceModeOption)
                  }
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                >
                  <option value="Advantage+ suggestions">Advantage+ suggestions</option>
                  <option value="Manual targeting">Manual targeting</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-audience-segments"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Audience segments (comma separated)
                </label>
                <input
                  id="edit-audience-segments"
                  type="text"
                  value={segmentsText}
                  onChange={(e) => setSegmentsText(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                />
              </div>

              <div className="rounded-[12px] border border-[#E3E8F2] bg-[#F5F6FC] p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-[#0B1A3E]">
                  Meta Targeting Options (Verified vs AI Suggestions)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {targetingOpts.map((opt, idx) => (
                    <span
                      key={`${opt.label}-${idx}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                        opt.validationStatus === "validated"
                          ? "bg-[#E4F7EC] border-[#16865C]/25 text-[#16865C]"
                          : "bg-white border-[#E3E8F2] text-[#0B1A3E]"
                      }`}
                    >
                      {opt.validationStatus === "validated" ? (
                        <CheckCircle2 className="w-3 h-3 text-[#16865C]" />
                      ) : (
                        <Clock className="w-3 h-3 text-[#B7791F]" />
                      )}
                      <span>{opt.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setTargetingOpts((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label={`Remove ${opt.label}`}
                        className="text-[#687184] hover:text-[#DC3545] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTargetingLabel}
                    onChange={(e) => setNewTargetingLabel(e.target.value)}
                    placeholder="Add interest suggestion to validate..."
                    className="flex-1 h-9 px-3 rounded-[10px] border border-[#D9E2EF] bg-white text-xs text-[#0B1A3E]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newTargetingLabel.trim();
                      if (!val) return;
                      setTargetingOpts((prev) => [
                        ...prev,
                        {
                          label: val,
                          category: "interest",
                          metaTargetingId: null,
                          validationStatus: "requires_meta_api_check",
                        },
                      ]);
                      setNewTargetingLabel("");
                    }}
                    className="h-9 px-3 rounded-[10px] border border-[#0867E8] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF] cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </>
          )}

          {activeSection === "copy" && (
            <>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="edit-primary-copy"
                    className="text-xs font-semibold text-[#0B1A3E]"
                  >
                    Primary ad text
                  </label>
                  <span
                    className={`text-[11px] ${
                      primaryText.length > 2200
                        ? "text-[#DC3545] font-semibold"
                        : "text-[#687184]"
                    }`}
                  >
                    {primaryText.length} / 2,200 chars (125 recommended above fold)
                  </span>
                </div>
                <textarea
                  id="edit-primary-copy"
                  rows={4}
                  value={primaryText}
                  onChange={(e) => setPrimaryText(e.target.value)}
                  className="w-full rounded-[12px] border border-[#D9E2EF] bg-white p-3.5 text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="edit-headline"
                    className="text-xs font-semibold text-[#0B1A3E]"
                  >
                    Headline
                  </label>
                  <span className="text-[11px] text-[#687184]">
                    {headline.length} / 120 chars
                  </span>
                </div>
                <input
                  id="edit-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                />
                {structured.headlineOptions.length > 1 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {structured.headlineOptions.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHeadline(h)}
                        className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
                          headline === h
                            ? "bg-[#E9F2FF] border-[#0867E8] text-[#0867E8] font-semibold"
                            : "bg-white border-[#E3E8F2] text-[#687184]"
                        }`}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-cta"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Call-to-Action
                </label>
                <select
                  id="edit-cta"
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                >
                  {ALL_CTAS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-themes"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Messaging themes (comma separated)
                </label>
                <input
                  id="edit-themes"
                  type="text"
                  value={themesText}
                  onChange={(e) => setThemesText(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                />
              </div>
            </>
          )}

          {activeSection === "leadPlan" && (
            <>
              <div>
                <span className="block text-xs font-semibold text-[#0B1A3E] mb-2">
                  Lead Destination (based on connected accounts &amp; objective)
                </span>
                <div className="space-y-2">
                  {supportedDestinations.map((dest) => {
                    const active = destination === dest.destination;
                    return (
                      <label
                        key={dest.destination}
                        className={`block rounded-[12px] border p-3 transition-colors ${
                          !dest.supported
                            ? "border-[#E3E8F2] bg-[#F5F6FC] opacity-70 cursor-not-allowed"
                            : active
                              ? "border-[#0867E8] bg-[#E9F2FF]/60 cursor-pointer"
                              : "border-[#E3E8F2] bg-white hover:bg-[#F5F6FC] cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="lead-destination"
                              checked={active}
                              disabled={!dest.supported}
                              onChange={() => setDestination(dest.destination)}
                              className="accent-[#0867E8]"
                            />
                            <span className="text-sm font-semibold text-[#0B1A3E]">
                              {dest.destination}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              dest.supported
                                ? "bg-[#E4F7EC] text-[#16865C]"
                                : "bg-[#FFF4D6] text-[#B7791F]"
                            }`}
                          >
                            {dest.supported ? "Supported" : "Unavailable"}
                          </span>
                        </div>
                        {dest.reason && (
                          <p className="text-[11px] text-[#687184] mt-1 pl-6">
                            {dest.reason}
                          </p>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-conversion-goal"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Primary conversion goal
                </label>
                <input
                  id="edit-conversion-goal"
                  type="text"
                  value={conversionGoal}
                  onChange={(e) => setConversionGoal(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                  Suggested form questions
                </span>
                <div className="space-y-1.5 mb-2">
                  {formFields.map((f, idx) => (
                    <div
                      key={`${f}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E3E8F2] px-3 py-2 text-xs text-[#0B1A3E]"
                    >
                      <span>{f}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormFields((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${f}`}
                        className="text-[#687184] hover:text-[#DC3545] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFieldText}
                    onChange={(e) => setNewFieldText(e.target.value)}
                    placeholder="Add question (e.g. City / Budget)"
                    className="flex-1 h-9 px-3 rounded-[10px] border border-[#D9E2EF] bg-white text-xs text-[#0B1A3E]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const q = newFieldText.trim();
                      if (!q) return;
                      setFormFields((prev) => [...prev, q]);
                      setNewFieldText("");
                    }}
                    className="h-9 px-3 rounded-[10px] border border-[#0867E8] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-followup"
                  className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Follow-up recommendation
                </label>
                <input
                  id="edit-followup"
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                />
              </div>

              <p className="text-[11px] text-[#687184]">
                Saving this plan does not create or publish a Meta Lead Form yet.
              </p>
            </>
          )}

          {activeSection === "budget" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="edit-daily-budget"
                    className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                  >
                    Suggested daily budget (₹ INR)
                  </label>
                  <input
                    id="edit-daily-budget"
                    type="number"
                    min={100}
                    step={50}
                    value={dailyBudget}
                    onChange={(e) => setDailyBudget(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                  />
                  <p className="text-[11px] text-[#687184] mt-1">
                    Meta INR minimum: ₹100 / day
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="edit-duration-days"
                    className="block text-xs font-semibold text-[#0B1A3E] mb-1.5"
                  >
                    Suggested duration (days)
                  </label>
                  <input
                    id="edit-duration-days"
                    type="number"
                    min={1}
                    max={365}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E]"
                  />
                </div>
              </div>

              <div className="rounded-[12px] bg-[#E9F2FF] border border-[#5AA8FA]/40 px-4 py-3 text-xs text-[#0B1A3E] space-y-1">
                <p className="font-semibold">
                  Estimated monthly pace: ₹{(dailyParsed * 30).toLocaleString("en-IN")} / month
                </p>
                <p className="text-[#687184]">
                  Recommendation only. Wallet funds are reserved only when you submit a campaign.
                </p>
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#DC3545]/25 bg-[#FDEBEC] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#DC3545] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E3E8F2]">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-10 px-4 rounded-[12px] border border-[#E3E8F2] bg-white hover:bg-[#F5F6FC] text-xs sm:text-sm font-semibold text-[#0B1A3E] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
