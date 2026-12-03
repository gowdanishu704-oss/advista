"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FileText,
  GripVertical,
  Info,
  Link2,
  MessageCircle,
  MessagesSquare,
  Plus,
  X,
} from "lucide-react";
import type { DestinationCapability } from "@/lib/audienceStrategyRules";
import type {
  AudienceLeadDestination,
  LeadFormQuestionItem,
  StrategyAudienceLeadConfig,
} from "@/lib/strategiesStore";

interface PixelTrackingCapability {
  configured: boolean;
  pixelId: string | null;
  reason?: string;
}

interface LeadDestinationPanelProps {
  config: StrategyAudienceLeadConfig;
  destinations: DestinationCapability[];
  pixelTracking: PixelTrackingCapability;
  fieldErrors: Record<string, string>;
  onSelectDestination: (dest: AudienceLeadDestination) => void;
  onUpdateInstantForm: (
    patch: Partial<StrategyAudienceLeadConfig["instantForm"]>
  ) => void;
  onUpdateWhatsapp: (
    patch: Partial<StrategyAudienceLeadConfig["whatsapp"]>
  ) => void;
  onUpdateMessenger: (
    patch: Partial<StrategyAudienceLeadConfig["messenger"]>
  ) => void;
  onUpdateWebsite: (
    patch: Partial<StrategyAudienceLeadConfig["website"]>
  ) => void;
}

const DESTINATION_ICONS: Record<
  AudienceLeadDestination,
  React.ComponentType<{ className?: string }>
> = {
  "Instant Form": FileText,
  WhatsApp: MessageCircle,
  Messenger: MessagesSquare,
  Website: Link2,
};

const QUICK_QUESTION_PRESETS: Array<{
  label: string;
  fieldType: LeadFormQuestionItem["fieldType"];
}> = [
  { label: "Full Name", fieldType: "full_name" },
  { label: "Phone Number", fieldType: "phone" },
  { label: "Email Address", fieldType: "email" },
  { label: "Company / Property Name", fieldType: "custom" },
  { label: "Preferred Timeline", fieldType: "custom" },
];

let clientSeq = 1;
function nextUiId(prefix: string): string {
  clientSeq += 1;
  return `${prefix}_${clientSeq}`;
}

export function LeadDestinationPanel({
  config,
  destinations,
  pixelTracking,
  fieldErrors,
  onSelectDestination,
  onUpdateInstantForm,
  onUpdateWhatsapp,
  onUpdateMessenger,
  onUpdateWebsite,
}: LeadDestinationPanelProps) {
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [customQuestionText, setCustomQuestionText] = useState("");

  const activeCap =
    destinations.find((d) => d.destination === config.selectedDestination) ||
    destinations[0];

  const handleAddQuestion = (
    label: string,
    fieldType: LeadFormQuestionItem["fieldType"]
  ) => {
    const clean = label.trim();
    if (!clean) return;
    const exists = config.instantForm.questions.some(
      (q) => q.label.toLowerCase() === clean.toLowerCase()
    );
    if (exists) {
      setShowAddQuestion(false);
      setCustomQuestionText("");
      return;
    }
    const nextItem: LeadFormQuestionItem = {
      id: nextUiId("q"),
      label: clean,
      fieldType,
      required: fieldType === "full_name" || fieldType === "phone",
    };
    onUpdateInstantForm({
      questions: [...config.instantForm.questions, nextItem],
    });
    setCustomQuestionText("");
    setShowAddQuestion(false);
  };

  const handleToggleQuestionRequired = (
    questionId: string,
    required: boolean
  ) => {
    onUpdateInstantForm({
      questions: config.instantForm.questions.map((q) =>
        q.id === questionId ? { ...q, required } : q
      ),
    });
  };

  const handleUpdateQuestionLabel = (questionId: string, label: string) => {
    onUpdateInstantForm({
      questions: config.instantForm.questions.map((q) =>
        q.id === questionId ? { ...q, label } : q
      ),
    });
  };

  const handleRemoveQuestion = (questionId: string) => {
    onUpdateInstantForm({
      questions: config.instantForm.questions.filter((q) => q.id !== questionId),
    });
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.instantForm.questions.length) return;
    const next = [...config.instantForm.questions];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateInstantForm({ questions: next });
  };

  return (
    <div className="space-y-6">
      {/* Lead Destination Selector Card */}
      <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1A3E]">
            Lead destination
          </h2>
          <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
            Choose where people will submit their enquiries.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {destinations.map((dest) => {
            const Icon = DESTINATION_ICONS[dest.destination];
            const isSelected = config.selectedDestination === dest.destination;
            const disabled = !dest.objectiveSupported;

            return (
              <button
                key={dest.destination}
                type="button"
                disabled={disabled}
                onClick={() => onSelectDestination(dest.destination)}
                title={disabled ? dest.reason : undefined}
                aria-pressed={isSelected}
                className={`relative rounded-[14px] p-3.5 text-left transition-all flex flex-col justify-between gap-2.5 min-h-[92px] ${
                  disabled
                    ? "border border-[#E3E8F2] bg-[#F5F6FC] opacity-55 cursor-not-allowed"
                    : isSelected
                      ? "border-2 border-[#0867E8] bg-[#E9F2FF]/45 shadow-[0_6px_18px_rgba(8,103,232,0.1)]"
                      : "border border-[#D9E2EF] bg-white hover:border-[#5AA8FA] cursor-pointer"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${
                      isSelected
                        ? "bg-[#E9F2FF] text-[#0867E8]"
                        : "bg-[#F5F6FC] text-[#687184]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  {/* Radio Indicator */}
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected
                        ? "border-[#0867E8] bg-[#0867E8]"
                        : "border-[#D9E2EF] bg-white"
                    }`}
                  >
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                </div>

                <div>
                  <p className="text-xs sm:text-[13px] font-bold text-[#0B1A3E] leading-tight">
                    {dest.destination}
                  </p>
                  {!dest.connectionReady && dest.objectiveSupported && (
                    <p className="text-[10px] font-semibold text-[#B7791F] mt-0.5">
                      Setup needed
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {fieldErrors.destination && (
          <p className="text-xs font-medium text-[#DC3545] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{fieldErrors.destination}</span>
          </p>
        )}
      </section>

      {/* Dynamic Setup Card for Selected Destination */}
      <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
        {config.selectedDestination === "Instant Form" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0B1A3E]">
                Lead Form Setup
              </h2>
              {activeCap && !activeCap.connectionReady && (
                <Link
                  href="/settings/connections"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0867E8] hover:underline"
                >
                  <span>Connect Facebook Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {activeCap && !activeCap.connectionReady && (
              <div className="rounded-[12px] border border-[#B7791F]/30 bg-[#FFF4D6]/65 px-3.5 py-2.5 text-xs text-[#0B1A3E] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#B7791F] shrink-0 mt-0.5" />
                <span>
                  Draft your Lead Form questions now. A connected Facebook Page with Lead Ads access is required in{" "}
                  <Link
                    href="/settings/connections"
                    className="font-semibold text-[#0867E8] underline"
                  >
                    Account Connections
                  </Link>{" "}
                  before live campaign submission.
                </span>
              </div>
            )}

            {/* Form Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="lead-form-name-input"
                className="block text-sm font-semibold text-[#0B1A3E]"
              >
                Form name
              </label>
              <input
                id="lead-form-name-input"
                type="text"
                value={config.instantForm.formName}
                onChange={(e) =>
                  onUpdateInstantForm({ formName: e.target.value })
                }
                placeholder="e.g., Business Consultation Enquiry"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:ring-2 focus:ring-[#0867E8]/20 focus:border-[#0867E8]"
              />
              {fieldErrors.formName && (
                <p className="text-xs text-[#DC3545]">{fieldErrors.formName}</p>
              )}
            </div>

            {/* Form Questions */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#687184] uppercase tracking-wider">
                  Form questions ({config.instantForm.questions.length})
                </span>
              </div>

              <div className="space-y-2">
                {config.instantForm.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-[12px] border border-[#E3E8F2] bg-[#F5F6FC]/55 px-3 py-2"
                  >
                    <div className="flex items-center gap-1 shrink-0 text-[#687184]">
                      <GripVertical className="w-4 h-4" />
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${q.label} up`}
                        className="p-0.5 rounded hover:bg-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(idx, 1)}
                        disabled={idx === config.instantForm.questions.length - 1}
                        aria-label={`Move ${q.label} down`}
                        className="p-0.5 rounded hover:bg-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      aria-label={`Question ${idx + 1} label`}
                      value={q.label}
                      onChange={(e) =>
                        handleUpdateQuestionLabel(q.id, e.target.value)
                      }
                      className="flex-1 min-w-[140px] bg-white border border-[#D9E2EF] rounded-[8px] px-2.5 py-1.5 text-sm font-medium text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                    />

                    <select
                      aria-label={`${q.label} requirement`}
                      value={q.required ? "required" : "optional"}
                      onChange={(e) =>
                        handleToggleQuestionRequired(
                          q.id,
                          e.target.value === "required"
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-[8px] border text-xs font-semibold focus:outline-none ${
                        q.required
                          ? "bg-[#E9F2FF] border-[#5AA8FA]/50 text-[#0867E8]"
                          : "bg-white border-[#D9E2EF] text-[#687184]"
                      }`}
                    >
                      <option value="required">Required</option>
                      <option value="optional">Optional</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(q.id)}
                      aria-label={`Remove ${q.label}`}
                      className="p-1.5 rounded-[8px] text-[#687184] hover:text-[#DC3545] hover:bg-[#FDEBEC] transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {fieldErrors.questions && (
                <p className="text-xs text-[#DC3545]">{fieldErrors.questions}</p>
              )}

              {/* Add Question Drawer / Toggle */}
              {!showAddQuestion ? (
                <button
                  type="button"
                  onClick={() => setShowAddQuestion(true)}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline pt-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add question</span>
                </button>
              ) : (
                <div className="rounded-[12px] border border-[#D9E2EF] bg-[#F5F6FC] p-3 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_QUESTION_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          handleAddQuestion(preset.label, preset.fieldType)
                        }
                        className="px-2.5 py-1 rounded-full bg-white border border-[#D9E2EF] hover:border-[#0867E8] text-xs font-medium text-[#0B1A3E]"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={customQuestionText}
                      onChange={(e) => setCustomQuestionText(e.target.value)}
                      placeholder="Custom qualifying question (e.g., Project city or budget)"
                      className="flex-1 px-3 py-1.5 rounded-[9px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddQuestion(false)}
                        className="px-3 py-1.5 rounded-[9px] border border-[#D9E2EF] bg-white text-xs font-semibold text-[#687184]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddQuestion(customQuestionText, "custom")
                        }
                        className="px-3 py-1.5 rounded-[9px] bg-[#0867E8] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Privacy Policy URL & Notice */}
            <div className="space-y-2 pt-1">
              <label
                htmlFor="lead-form-privacy-url"
                className="block text-xs font-semibold text-[#0B1A3E]"
              >
                Privacy policy URL
              </label>
              <input
                id="lead-form-privacy-url"
                type="url"
                value={config.instantForm.privacyPolicyUrl}
                onChange={(e) =>
                  onUpdateInstantForm({ privacyPolicyUrl: e.target.value })
                }
                placeholder="https://yourbusiness.com/privacy-policy"
                className="w-full px-3.5 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
              />
              {fieldErrors.privacyPolicyUrl && (
                <p className="text-xs text-[#DC3545]">
                  {fieldErrors.privacyPolicyUrl}
                </p>
              )}

              <div className="rounded-[12px] bg-[#E9F2FF] border border-[#0867E8]/20 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#0B1A3E]">
                <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
                <span>
                  {config.instantForm.privacyPolicyUrl
                    ? "Privacy policy link attached for Meta Lead Form verification."
                    : "Form privacy policy link required before publishing."}
                </span>
              </div>
            </div>

            {/* Thank-You Message & Follow-up Action */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label
                  htmlFor="lead-form-thankyou"
                  className="block text-xs font-semibold text-[#0B1A3E]"
                >
                  Thank-you message
                </label>
                <input
                  id="lead-form-thankyou"
                  type="text"
                  value={config.instantForm.thankYouMessage}
                  onChange={(e) =>
                    onUpdateInstantForm({ thankYouMessage: e.target.value })
                  }
                  placeholder="Thanks! We will contact you shortly."
                  className="w-full px-3 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="lead-form-followup"
                  className="block text-xs font-semibold text-[#0B1A3E]"
                >
                  Follow-up action
                </label>
                <select
                  id="lead-form-followup"
                  value={config.instantForm.followUpAction}
                  onChange={(e) =>
                    onUpdateInstantForm({
                      followUpAction: e.target.value as
                        | "Call Us"
                        | "Visit Website"
                        | "None",
                    })
                  }
                  className="w-full px-3 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                >
                  <option value="Call Us">Call Us</option>
                  <option value="Visit Website">Visit Website</option>
                  <option value="None">Thank-You Screen Only</option>
                </select>
              </div>
            </div>
          </>
        )}

        {config.selectedDestination === "WhatsApp" && (
          <>
            <h2 className="font-display text-lg font-bold text-[#0B1A3E]">
              WhatsApp Business Setup
            </h2>

            {activeCap?.connectionReady ? (
              <div className="space-y-4">
                <div className="rounded-[14px] border border-[#16865C]/25 bg-[#E4F7EC]/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#16865C]/15 text-[#16865C] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0B1A3E]">
                        {activeCap.connectedAccountName || "WhatsApp Business"}
                      </p>
                      <p className="text-xs text-[#687184]">
                        Account ID: {activeCap.connectedAccountId} • Connected
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/settings/connections"
                    className="text-xs font-semibold text-[#0867E8] hover:underline"
                  >
                    Manage Connection
                  </Link>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="whatsapp-greeting-input"
                    className="block text-sm font-semibold text-[#0B1A3E]"
                  >
                    Pre-filled conversation message (optional)
                  </label>
                  <textarea
                    id="whatsapp-greeting-input"
                    rows={3}
                    value={config.whatsapp.greetingMessage}
                    onChange={(e) =>
                      onUpdateWhatsapp({ greetingMessage: e.target.value })
                    }
                    placeholder="Hi! I would like to learn more..."
                    className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-[14px] border border-[#DC3545]/25 bg-[#FDEBEC]/75 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-[#DC3545] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#0B1A3E]">
                      WhatsApp Business Not Connected
                    </p>
                    <p className="text-xs text-[#687184]">
                      Connect an approved WhatsApp Business API number in Account Connections before launching Click-to-WhatsApp ads. Manual phone numbers are not accepted as a WhatsApp Business integration.
                    </p>
                  </div>
                </div>
                <Link
                  href="/settings/connections"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold"
                >
                  <span>Connect WhatsApp Business</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                {fieldErrors.whatsapp && (
                  <p className="text-xs font-medium text-[#DC3545]">
                    {fieldErrors.whatsapp}
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {config.selectedDestination === "Messenger" && (
          <>
            <h2 className="font-display text-lg font-bold text-[#0B1A3E]">
              Messenger Setup
            </h2>

            {activeCap?.connectionReady ? (
              <div className="space-y-4">
                <div className="rounded-[14px] border border-[#16865C]/25 bg-[#E4F7EC]/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0B1A3E]">
                      {activeCap.connectedAccountName || "Facebook Page"}
                    </p>
                    <p className="text-xs text-[#687184]">
                      Page ID: {activeCap.connectedAccountId} • Messenger enabled
                    </p>
                  </div>
                  <Link
                    href="/settings/connections"
                    className="text-xs font-semibold text-[#0867E8] hover:underline"
                  >
                    Manage Page
                  </Link>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="messenger-welcome-input"
                    className="block text-sm font-semibold text-[#0B1A3E]"
                  >
                    Greeting message
                  </label>
                  <input
                    id="messenger-welcome-input"
                    type="text"
                    value={config.messenger.welcomeMessage}
                    onChange={(e) =>
                      onUpdateMessenger({ welcomeMessage: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="messenger-icebreaker-input"
                    className="block text-sm font-semibold text-[#0B1A3E]"
                  >
                    Suggested ice-breaker prompt
                  </label>
                  <input
                    id="messenger-icebreaker-input"
                    type="text"
                    value={config.messenger.iceBreakerPrompt}
                    onChange={(e) =>
                      onUpdateMessenger({ iceBreakerPrompt: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-[14px] border border-[#DC3545]/25 bg-[#FDEBEC]/75 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-[#DC3545] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#0B1A3E]">
                      Facebook Page Required for Messenger
                    </p>
                    <p className="text-xs text-[#687184]">
                      Connect your Facebook Business Page in Account Connections to route Meta Messenger conversations.
                    </p>
                  </div>
                </div>
                <Link
                  href="/settings/connections"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold"
                >
                  <span>Connect Facebook Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                {fieldErrors.messenger && (
                  <p className="text-xs font-medium text-[#DC3545]">
                    {fieldErrors.messenger}
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {config.selectedDestination === "Website" && (
          <>
            <h2 className="font-display text-lg font-bold text-[#0B1A3E]">
              Website Destination Setup
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="website-destination-url"
                className="block text-sm font-semibold text-[#0B1A3E]"
              >
                Landing page URL
              </label>
              <input
                id="website-destination-url"
                type="url"
                value={config.website.url}
                onChange={(e) => onUpdateWebsite({ url: e.target.value })}
                placeholder="https://yourbusiness.com/enquiry"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
              />
              {fieldErrors.websiteUrl && (
                <p className="text-xs text-[#DC3545]">{fieldErrors.websiteUrl}</p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="website-tracking-mode"
                className="block text-sm font-semibold text-[#0B1A3E]"
              >
                Conversion tracking & optimization
              </label>
              <select
                id="website-tracking-mode"
                value={config.website.trackingMode}
                onChange={(e) =>
                  onUpdateWebsite({
                    trackingMode: e.target.value as
                      | "link_clicks"
                      | "pixel_conversion",
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
              >
                <option value="link_clicks">
                  Link Clicks / Landing Page Views (No Pixel Required)
                </option>
                <option value="pixel_conversion">
                  Meta Pixel / Dataset Conversions
                </option>
              </select>
            </div>

            {config.website.trackingMode === "pixel_conversion" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[12px] border border-[#E3E8F2] bg-[#F5F6FC] p-3.5">
                <div className="space-y-1">
                  <label
                    htmlFor="website-pixel-id"
                    className="block text-xs font-semibold text-[#0B1A3E]"
                  >
                    Meta Pixel / Dataset ID
                  </label>
                  <input
                    id="website-pixel-id"
                    type="text"
                    value={config.website.pixelId}
                    onChange={(e) =>
                      onUpdateWebsite({ pixelId: e.target.value })
                    }
                    placeholder={
                      pixelTracking.pixelId || "Enter verified Dataset ID"
                    }
                    className="w-full px-3 py-2 rounded-[9px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="website-conversion-event"
                    className="block text-xs font-semibold text-[#0B1A3E]"
                  >
                    Conversion Event
                  </label>
                  <select
                    id="website-conversion-event"
                    value={config.website.conversionEvent}
                    onChange={(e) =>
                      onUpdateWebsite({
                        conversionEvent: e.target.value as
                          | "Lead"
                          | "CompleteRegistration"
                          | "Contact",
                      })
                    }
                    className="w-full px-3 py-2 rounded-[9px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E]"
                  >
                    <option value="Lead">Lead</option>
                    <option value="CompleteRegistration">
                      CompleteRegistration
                    </option>
                    <option value="Contact">Contact</option>
                  </select>
                </div>

                {!pixelTracking.configured && !config.website.pixelId.trim() && (
                  <p className="sm:col-span-2 text-xs text-[#B7791F] flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {pixelTracking.reason ||
                        "Conversion optimization requires a verified Meta Pixel ID. Choose Link Clicks optimization or enter a valid Dataset ID."}
                    </span>
                  </p>
                )}
              </div>
            )}

            {fieldErrors.websiteTracking && (
              <p className="text-xs text-[#DC3545]">
                {fieldErrors.websiteTracking}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
