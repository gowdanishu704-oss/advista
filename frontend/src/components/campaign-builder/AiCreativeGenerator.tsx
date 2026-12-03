"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type {
  BuilderCreativeAsset,
  BuilderCreativeGenerationInput,
  BuilderDraftRecord,
} from "@/lib/builderDraftsStore";

const DRAFT_ID_STORAGE_KEY = "advista_campaign_builder_creative_draft_id";

export interface BuilderCreativeCapabilities {
  imageAiConfigured: boolean;
  copyAiConfigured: boolean;
  provider: "gemini" | "openai" | null;
  imageModel: string | null;
  mode: "ai" | "demo";
}

type ApiResult = { ok: true } | { ok: false; message: string };

/**
 * Server-backed Campaign Builder creative draft: AI-generated and uploaded
 * creatives plus the persisted selection (survives refresh and step navigation).
 */
export function useBuilderCreativeDraft() {
  const [draft, setDraft] = useState<BuilderDraftRecord | null>(null);
  const [capabilities, setCapabilities] = useState<BuilderCreativeCapabilities | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const draftIdRef = useRef<string | null>(null);

  const applyPayload = useCallback((json: { draft?: BuilderDraftRecord; capabilities?: BuilderCreativeCapabilities }) => {
    if (json.draft) {
      setDraft(json.draft);
      draftIdRef.current = json.draft.id;
      try {
        localStorage.setItem(DRAFT_ID_STORAGE_KEY, json.draft.id);
      } catch {
        // storage unavailable
      }
    }
    if (json.capabilities) setCapabilities(json.capabilities);
  }, []);

  // Restore the saved draft after refresh
  useEffect(() => {
    let active = true;
    let storedId: string | null = null;
    try {
      storedId = localStorage.getItem(DRAFT_ID_STORAGE_KEY);
    } catch {
      storedId = null;
    }
    if (!storedId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoaded(true);
      return;
    }
    fetch(`/api/v1/campaign-builder/drafts/${encodeURIComponent(storedId)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        // Ignore if a newer draft was started meanwhile (e.g. strategy import)
        if (res.ok && json.success && !draftIdRef.current) {
          applyPayload(json);
        } else if (res.status === 404) {
          try {
            localStorage.removeItem(DRAFT_ID_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [applyPayload]);

  const ensureDraftId = useCallback(async (): Promise<string | null> => {
    if (draftIdRef.current) return draftIdRef.current;
    const res = await fetch("/api/v1/campaign-builder/drafts", { method: "POST" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) return null;
    applyPayload(json);
    return json.draft.id as string;
  }, [applyPayload]);

  const call = useCallback(
    async (path: (id: string) => string, init: RequestInit, fallback: string): Promise<ApiResult> => {
      try {
        const id = await ensureDraftId();
        if (!id) return { ok: false, message: "Unable to start a campaign draft. Please retry." };
        const res = await fetch(path(id), init);
        if (res.status === 401) {
          window.location.replace("/login?redirect=/campaign-builder");
          return { ok: false, message: "Session expired." };
        }
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          return { ok: false, message: json?.error?.message || fallback };
        }
        applyPayload(json);
        return { ok: true };
      } catch {
        return { ok: false, message: "Network error. Please check your connection and retry." };
      }
    },
    [ensureDraftId, applyPayload]
  );

  const base = (id: string) => `/api/v1/campaign-builder/drafts/${encodeURIComponent(id)}`;

  const generate = useCallback(
    (input: BuilderCreativeGenerationInput) =>
      call(
        (id) => `${base(id)}/creatives`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) },
        "Creative generation failed. Please retry."
      ),
    [call]
  );

  const regenerate = useCallback(
    (assetId: string) =>
      call(
        (id) => `${base(id)}/creatives/${encodeURIComponent(assetId)}/regenerate`,
        { method: "POST" },
        "Could not regenerate this creative."
      ),
    [call]
  );

  const select = useCallback(
    (assetId: string) => {
      // Optimistic selection; server is the source of truth
      setDraft((prev) => (prev ? { ...prev, selectedAssetId: assetId } : prev));
      return call(
        (id) => base(id),
        { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selectedAssetId: assetId }) },
        "Could not save your selection."
      );
    },
    [call]
  );

  const upload = useCallback(
    (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return call((id) => `${base(id)}/creatives/upload`, { method: "POST", body: formData }, "Upload failed. Please retry.");
    },
    [call]
  );

  const importFromStrategy = useCallback(
    (strategyId: string) =>
      call(
        (id) => `${base(id)}/creatives/import`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ strategyId }) },
        "Could not import the strategy creative."
      ),
    [call]
  );

  /** Starts a fresh draft for the next campaign. */
  const reset = useCallback(() => {
    draftIdRef.current = null;
    setDraft(null);
    try {
      localStorage.removeItem(DRAFT_ID_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const selectedCreative = useMemo<BuilderCreativeAsset | null>(
    () =>
      draft?.creatives.find((c) => c.id === draft.selectedAssetId && c.status === "ready" && c.imageUrl) || null,
    [draft]
  );

  return {
    draft,
    capabilities,
    isLoaded,
    selectedCreative,
    generate,
    regenerate,
    select,
    upload,
    importFromStrategy,
    reset,
  };
}

export type BuilderCreativeDraftApi = ReturnType<typeof useBuilderCreativeDraft>;

export function isVideoCreative(asset: Pick<BuilderCreativeAsset, "mimeType"> | null | undefined): boolean {
  return Boolean(asset?.mimeType?.startsWith("video/"));
}

/** Renders a creative's media (image or video) filling its box. */
export function CreativeMedia({
  asset,
  className = "",
  controls = false,
}: {
  asset: BuilderCreativeAsset;
  className?: string;
  controls?: boolean;
}) {
  if (!asset.imageUrl) return null;
  if (isVideoCreative(asset)) {
    return <video src={asset.imageUrl} controls={controls} muted className={`w-full h-full object-contain bg-black ${className}`} />;
  }
  return (
    <img
      src={asset.imageUrl}
      alt={asset.title}
      className={`w-full h-full ${asset.source === "upload" ? "object-contain" : "object-cover"} ${className}`}
    />
  );
}

const STYLE_OPTIONS = ["", "Clean & modern", "Bold & colourful", "Premium & elegant", "Friendly & warm", "Minimal"];

type GeneratorFields = Omit<BuilderCreativeGenerationInput, "audienceSummary" | "budgetSummary" | "callToAction">;

const EMPTY_FIELDS: GeneratorFields = {
  description: "",
  businessName: "",
  industry: "",
  keywords: "",
  campaignGoal: "",
  targetLocation: "",
  preferredStyle: "",
};

/**
 * "Generate with AI" panel + selectable creative gallery for the Campaign Builder
 * creative step.
 */
export function AiCreativeGenerator({
  api,
  context,
  isOpen,
  onOpenChange,
  onUploadClick,
  uploadState,
}: {
  api: BuilderCreativeDraftApi;
  /** Data already entered in earlier Campaign Builder steps. */
  context: Partial<BuilderCreativeGenerationInput>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onUploadClick: () => void;
  uploadState: { isUploading: boolean; name: string; error?: string } | null;
}) {
  const { draft, capabilities, generate, regenerate, select } = api;
  const [fields, setFields] = useState<GeneratorFields>(EMPTY_FIELDS);
  const [showMoreFields, setShowMoreFields] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<BuilderCreativeAsset | null>(null);
  const prefilledRef = useRef(false);

  // Prefill from the saved generation input, otherwise from earlier steps — never overwrite typed values.
  useEffect(() => {
    if (!isOpen || prefilledRef.current) return;
    prefilledRef.current = true;
    const saved = draft?.generationInput;
    setFields((prev) => {
      const pick = (k: keyof GeneratorFields) => prev[k] || saved?.[k] || (context[k] as string | undefined) || "";
      return {
        description: pick("description"),
        businessName: pick("businessName"),
        industry: pick("industry"),
        keywords: pick("keywords"),
        campaignGoal: pick("campaignGoal"),
        targetLocation: pick("targetLocation"),
        preferredStyle: pick("preferredStyle"),
      };
    });
  }, [isOpen, draft?.generationInput, context]);

  const creatives = draft?.creatives || [];
  const hasCreatives = creatives.length > 0;
  const canGenerateMore = Boolean(draft?.generationInput) || fields.description.trim().length >= 20;

  const runGenerate = async (useSaved: boolean) => {
    if (isGenerating) return;
    setError(null);
    setSuccess(null);
    setFieldError(null);

    const source: GeneratorFields = useSaved && draft?.generationInput ? { ...EMPTY_FIELDS, ...draft.generationInput } : fields;
    const desc = source.description.trim();
    if (desc.length < 20 || desc.split(/\s+/).filter(Boolean).length < 4) {
      onOpenChange(true);
      setFieldError("Describe your business and what you want to advertise (at least 20 characters).");
      return;
    }

    setIsGenerating(true);
    const result = await generate({
      ...source,
      audienceSummary: context.audienceSummary || "",
      budgetSummary: context.budgetSummary || "",
      callToAction: context.callToAction || "",
    });
    setIsGenerating(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setSuccess("New creatives are ready. Select the one you like.");
  };

  const handleRegenerate = async (assetId: string) => {
    if (regeneratingId) return;
    setRegeneratingId(assetId);
    setError(null);
    setSuccess(null);
    const result = await regenerate(assetId);
    setRegeneratingId(null);
    if (!result.ok) setError(result.message);
  };

  const handleSelect = async (assetId: string) => {
    setError(null);
    const result = await select(assetId);
    if (!result.ok) setError(result.message);
  };

  const setField = (key: keyof GeneratorFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (key === "description") setFieldError(null);
  };

  const inputCls =
    "w-full h-10 px-3 rounded-lg border border-[#E3E8F2] bg-white text-sm text-[#0B1A3E] focus:border-[#0867E8] focus:outline-none";

  return (
    <div className="space-y-5">
      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onOpenChange(!isOpen)}
          aria-expanded={isOpen}
          aria-controls="ai-creative-panel"
          className="px-5 py-2.5 rounded-lg bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Generate with AI
        </button>
        <button
          type="button"
          onClick={onUploadClick}
          disabled={uploadState?.isUploading}
          className="px-5 py-2.5 rounded-lg bg-white border border-[#E3E8F2] hover:border-[#0867E8] hover:bg-[#E9F2FF] text-xs font-semibold text-[#0B1A3E] transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-60"
        >
          {uploadState?.isUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0867E8]" />
          ) : (
            <Upload className="w-3.5 h-3.5 text-[#0867E8]" />
          )}
          {uploadState?.isUploading ? "Uploading..." : "Upload Own Creative"}
        </button>
      </div>

      {uploadState?.error && (
        <p role="alert" className="text-xs font-medium text-[#DC3545]">
          {uploadState.error}
        </p>
      )}

      {/* Generation panel */}
      {isOpen && (
        <section
          id="ai-creative-panel"
          aria-label="AI creative generation"
          className="rounded-[16px] border border-[#0867E8]/25 bg-[#F5F6FC] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B1A3E]">Create ad creatives with AI</h3>
              <p className="text-xs text-[#687184] mt-0.5">
                We&apos;ve filled in what you entered in earlier steps. Describe your business and click Generate Creatives.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close AI creative panel"
              className="p-1 text-[#687184] hover:text-[#0B1A3E]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {capabilities && !capabilities.imageAiConfigured && (
            <div className="rounded-lg border border-[#B7791F]/30 bg-[#FFF4D6]/70 px-3 py-2 flex items-start gap-2 text-xs text-[#0B1A3E]">
              <Info className="w-4 h-4 text-[#B7791F] shrink-0 mt-px" />
              <span>
                <strong className="font-semibold">Demo creative generator:</strong> no AI image provider is configured, so
                creatives are demo templates built from your business details — not live AI images.
              </span>
            </div>
          )}

          <div>
            <label htmlFor="ai-creative-description" className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
              Describe your business and ad requirement
            </label>
            <textarea
              id="ai-creative-description"
              rows={5}
              value={fields.description}
              onChange={(e) => setField("description", e.target.value)}
              disabled={isGenerating}
              placeholder="Describe your business, product or service, who you want to target, and what type of ad you want to create. Example: We provide elevator installation and maintenance services in Hubballi and want to generate more customer enquiries from builders and apartment owners."
              className={`w-full min-h-[130px] p-3 rounded-lg border ${fieldError ? "border-[#DC3545]" : "border-[#E3E8F2]"} bg-white text-sm text-[#0B1A3E] leading-relaxed focus:border-[#0867E8] focus:outline-none resize-y disabled:bg-[#F5F6FC]`}
            />
            {fieldError && <p role="alert" className="text-xs text-[#DC3545] mt-1">{fieldError}</p>}
          </div>

          <button
            type="button"
            onClick={() => setShowMoreFields((p) => !p)}
            aria-expanded={showMoreFields}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0867E8]"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMoreFields ? "rotate-180" : ""}`} />
            Optional details
          </button>

          {showMoreFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ["businessName", "Business Name", "e.g. Sri Lifts"],
                  ["industry", "Industry / Category", "e.g. Elevator installation"],
                  ["keywords", "Keywords", "e.g. lift installation, AMC"],
                  ["campaignGoal", "Campaign Goal", "e.g. Generate Leads"],
                  ["targetLocation", "Target Location", "e.g. Hubballi, Karnataka"],
                ] as Array<[keyof GeneratorFields, string, string]>
              ).map(([key, label, placeholder]) => (
                <div key={key}>
                  <label htmlFor={`ai-field-${key}`} className="block text-[11px] font-semibold text-[#0B1A3E] mb-1">
                    {label}
                  </label>
                  <input
                    id={`ai-field-${key}`}
                    type="text"
                    value={fields[key]}
                    onChange={(e) => setField(key, e.target.value)}
                    disabled={isGenerating}
                    placeholder={placeholder}
                    className={inputCls}
                  />
                </div>
              ))}
              <div>
                <label htmlFor="ai-field-style" className="block text-[11px] font-semibold text-[#0B1A3E] mb-1">
                  Preferred Style (optional)
                </label>
                <select
                  id="ai-field-style"
                  value={fields.preferredStyle}
                  onChange={(e) => setField("preferredStyle", e.target.value)}
                  disabled={isGenerating}
                  className={inputCls}
                >
                  {STYLE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s || "Let AI decide"}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void runGenerate(false)}
            disabled={isGenerating}
            className="w-full sm:w-auto px-6 h-11 rounded-lg bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isGenerating ? "Generating creatives..." : "Generate Creatives"}
          </button>
        </section>
      )}

      {/* Feedback */}
      {error && (
        <div role="alert" className="rounded-lg border border-[#DC3545]/25 bg-[#FDEBEC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#DC3545]">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void runGenerate(Boolean(draft?.generationInput) && !isOpen)}
            disabled={isGenerating}
            className="px-3 py-1 rounded-md bg-white border border-[#DC3545]/30 font-semibold"
          >
            Retry
          </button>
        </div>
      )}
      {success && !error && (
        <div role="status" className="rounded-lg border border-[#16865C]/25 bg-[#E4F7EC] px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#16865C]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}

      {/* Gallery */}
      <section aria-label="Your creatives" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#0B1A3E]">Your Creatives</h3>
          {hasCreatives && (
            <button
              type="button"
              onClick={() => void runGenerate(true)}
              disabled={isGenerating || !canGenerateMore}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0867E8] hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? "animate-spin" : ""}`} />
              Generate More Variations
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {creatives.map((asset) => {
            const isSelected = asset.id === draft?.selectedAssetId;
            const isBusy = regeneratingId === asset.id;
            return (
              <article
                key={asset.id}
                className={`min-w-0 rounded-[14px] p-3 flex flex-col gap-2.5 bg-white transition-all ${
                  isSelected ? "border-2 border-[#0867E8] shadow-[0_8px_22px_rgba(8,103,232,0.14)]" : "border border-[#E3E8F2] hover:border-[#5AA8FA]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleSelect(asset.id)}
                  className="relative w-full aspect-square rounded-[10px] overflow-hidden bg-[#E9F2FF] border border-[#E3E8F2]"
                  aria-label={`Select ${asset.title}`}
                >
                  <CreativeMedia asset={asset} />
                  {isSelected && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0867E8] text-white text-[10px] font-semibold">
                      <Check className="w-3 h-3" strokeWidth={3} /> Selected
                    </span>
                  )}
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/95 border border-[#E3E8F2] text-[10px] font-semibold text-[#0B1A3E]">
                    {asset.generationMode === "upload" ? "Upload" : asset.generationMode === "demo" ? "Demo" : "AI"}
                  </span>
                  {isBusy && (
                    <span className="absolute inset-0 bg-[#081A3B]/55 flex flex-col items-center justify-center gap-1.5 text-white text-xs font-semibold">
                      <Loader2 className="w-5 h-5 animate-spin" /> Regenerating...
                    </span>
                  )}
                </button>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B1A3E] truncate">{asset.source === "upload" ? asset.title : asset.headline || asset.title}</p>
                  <p className="text-[11px] font-semibold text-[#0867E8] truncate">{asset.source === "upload" ? asset.fileName : asset.title}</p>
                  <p className="text-xs text-[#687184] line-clamp-2 mt-0.5">{asset.source === "upload" ? "Your own creative" : asset.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-auto pt-1">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0B1A3E] cursor-pointer mr-auto">
                    <input
                      type="radio"
                      name="builder-creative"
                      checked={isSelected}
                      onChange={() => void handleSelect(asset.id)}
                      className="accent-[#0867E8]"
                    />
                    {isSelected ? "Selected" : "Select"}
                  </label>
                  {asset.source === "ai" && (
                    <button
                      type="button"
                      onClick={() => void handleRegenerate(asset.id)}
                      disabled={Boolean(regeneratingId) || isGenerating}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#0867E8] hover:bg-[#E9F2FF] disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isBusy ? "animate-spin" : ""}`} /> Regenerate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#0B1A3E] hover:bg-[#F5F6FC]"
                  >
                    <Eye className="w-3 h-3" /> Preview
                  </button>
                </div>
              </article>
            );
          })}

          {isGenerating &&
            [0, 1, 2].map((i) => (
              <div
                key={`skeleton-${i}`}
                className="rounded-[14px] border border-dashed border-[#D9E2EF] bg-[#F5F6FC] aspect-square flex flex-col items-center justify-center gap-2"
              >
                <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
                <span className="text-xs text-[#687184]">Generating creative {i + 1}...</span>
              </div>
            ))}
        </div>

        {!hasCreatives && !isGenerating && (
          <div className="rounded-[14px] border border-dashed border-[#D9E2EF] bg-[#F5F6FC] p-6 text-center">
            <Sparkles className="w-6 h-6 text-[#0867E8] mx-auto" />
            <p className="text-sm font-semibold text-[#0B1A3E] mt-2">No creatives yet</p>
            <p className="text-xs text-[#687184] mt-1">
              Click <strong>Generate with AI</strong> to create image ads from your business description, or upload your own.
            </p>
          </div>
        )}

        {hasCreatives && (
          <p className="text-xs text-[#687184]">The selected creative will appear in Creative Preview and Final Review.</p>
        )}
      </section>

      {/* Preview modal */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewAsset.title}`}
          className="fixed inset-0 z-50 bg-[#081A3B]/60 flex items-center justify-center p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div className="bg-white rounded-[14px] w-full max-w-md overflow-hidden shadow-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E3E8F2]">
              <p className="text-sm font-bold text-[#0B1A3E] truncate">{previewAsset.title}</p>
              <button type="button" onClick={() => setPreviewAsset(null)} aria-label="Close preview" className="p-1 text-[#687184]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-square bg-[#E9F2FF]">
              {isVideoCreative(previewAsset) ? (
                <CreativeMedia asset={previewAsset} controls />
              ) : (
                <CreativeMedia asset={previewAsset} />
              )}
            </div>
            <div className="p-4 space-y-1.5">
              {previewAsset.headline && <p className="text-sm font-bold text-[#0B1A3E]">{previewAsset.headline}</p>}
              <p className="text-xs text-[#687184]">{previewAsset.primaryText || previewAsset.description}</p>
              <button
                type="button"
                onClick={() => {
                  void handleSelect(previewAsset.id);
                  setPreviewAsset(null);
                }}
                className="mt-2 w-full h-10 rounded-lg bg-[#0867E8] text-white text-sm font-semibold"
              >
                {previewAsset.id === draft?.selectedAssetId ? "Selected" : "Use This Creative"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

