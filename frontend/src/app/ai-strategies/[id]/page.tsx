"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  ImagePlus,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { SmartCampaignSteps } from "@/components/ai-strategies/SmartCampaignSteps";
import { AdPreviewCard } from "@/components/ai-strategies/AdPreviewCard";
import { CreativePreviewModal } from "@/components/ai-strategies/CreativePreviewModal";
import { LeadDestinationPanel } from "@/components/ai-strategies/LeadDestinationPanel";
import {
  AdCopyEditor,
  type AdCopyValue,
} from "@/components/ai-strategies/AdCopyEditor";
import {
  AudienceTargetingEditor,
  PlacementsEditor,
  type AudienceCapabilitiesResponse,
} from "@/components/ai-strategies/AudienceTargetingEditor";
import {
  CREATIVE_FORMAT_OPTIONS,
  CREATIVE_UPLOAD_RULES,
  getSupportedCtasForObjective,
  resolveValidPlacementForFormat,
} from "@/lib/creativeStudioRules";
import { isLaunchedSubmissionStatus } from "@/lib/smartCampaignRules";
import type {
  AiStrategyRecord,
  AudienceLeadDestination,
  CopyVariationOption,
  CreativeAssetRecord,
  CreativeFormat,
  StrategyAudienceLeadConfig,
  StrategyBudgetScheduleConfig,
  StrategyPrimaryGoal,
} from "@/lib/strategiesStore";

interface CreativeStudioCapabilities {
  imageAiConfigured: boolean;
  copyAiConfigured: boolean;
  provider: "gemini" | "openai" | null;
  imageModel: string | null;
  copyModel: string | null;
  missingEnvVars: string[];
}

interface CreativesPayload {
  strategy?: AiStrategyRecord;
  assets?: CreativeAssetRecord[];
  creativeStudio?: {
    format?: CreativeFormat;
    placement?: string;
    selectedAssetId?: string | null;
    copyVariations?: CopyVariationOption[];
  };
  supportedCtas?: string[];
  capabilities?: CreativeStudioCapabilities;
}

type Feedback = { type: "success" | "error" | "info" | "warning"; text: string } | null;

const GOAL_LABEL: Record<StrategyPrimaryGoal, string> = {
  "Lead generation": "Get more enquiries",
  Traffic: "Get website visits",
  Engagement: "Get more engagement",
  Awareness: "Get known locally",
};

const DESTINATION_LABEL: Record<AudienceLeadDestination, string> = {
  "Instant Form": "Facebook lead form",
  WhatsApp: "WhatsApp chat",
  Messenger: "Messenger chat",
  Website: "Your website",
};

function addDaysIso(startIso: string, days: number): string {
  const start = Date.parse(startIso);
  const base = Number.isNaN(start) ? Date.now() : start;
  return new Date(base + days * 86400000).toISOString().split("T")[0];
}

export default function AiCampaignPreviewRoutePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <main className="page-container">
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 flex items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
              <span className="text-sm text-[#687184]">Loading your campaign...</span>
            </div>
          </main>
        }
      >
        <AiCampaignPreviewInner />
      </Suspense>
    </AppShell>
  );
}

function AiCampaignPreviewInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const strategyId = params?.id || "";

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Core strategy
  const [strategy, setStrategy] = useState<AiStrategyRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRegeneratingPlan, setIsRegeneratingPlan] = useState(false);

  // Creatives
  const [assets, setAssets] = useState<CreativeAssetRecord[]>([]);
  const [format, setFormat] = useState<CreativeFormat>("Square 1:1");
  const [placement, setPlacement] = useState("Facebook & Instagram Feed");
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [creativeCaps, setCreativeCaps] = useState<CreativeStudioCapabilities | null>(null);
  const [isGeneratingCreatives, setIsGeneratingCreatives] = useState(false);
  const [regeneratingAssetId, setRegeneratingAssetId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewAsset, setPreviewAsset] = useState<CreativeAssetRecord | null>(null);
  const [customDesignPrompt, setCustomDesignPrompt] = useState("");

  // Copy
  const [supportedCtas, setSupportedCtas] = useState<string[]>(["Learn More"]);
  const [copy, setCopy] = useState<AdCopyValue>({ primaryText: "", headline: "", cta: "Learn More" });
  const [copyDirty, setCopyDirty] = useState(false);
  const [copyVariations, setCopyVariations] = useState<CopyVariationOption[]>([]);

  // Audience & lead destination
  const [audienceConfig, setAudienceConfig] = useState<StrategyAudienceLeadConfig | null>(null);
  const [audienceCaps, setAudienceCaps] = useState<AudienceCapabilitiesResponse | null>(null);
  const [audienceDirty, setAudienceDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Budget
  const [budget, setBudget] = useState<StrategyBudgetScheduleConfig | null>(null);
  const [budgetTotalInput, setBudgetTotalInput] = useState("");
  const [budgetDurationInput, setBudgetDurationInput] = useState("");
  const [budgetStartInput, setBudgetStartInput] = useState("");
  const [budgetDirty, setBudgetDirty] = useState(false);

  // Page UI
  const [advancedOpen, setAdvancedOpen] = useState(searchParams.get("advanced") === "1");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isContinuing, setIsContinuing] = useState(false);

  const applyCreativesPayload = useCallback(
    (json: CreativesPayload, options?: { preserveLocalCopy?: boolean }) => {
      if (json.strategy) setStrategy(json.strategy);
      if (Array.isArray(json.assets)) setAssets(json.assets);
      if (json.creativeStudio) {
        const nextFormat = json.creativeStudio.format || "Square 1:1";
        setFormat(nextFormat);
        setPlacement(resolveValidPlacementForFormat(nextFormat, json.creativeStudio.placement));
        if (json.creativeStudio.selectedAssetId !== undefined) {
          setSelectedAssetId(json.creativeStudio.selectedAssetId || null);
        }
        if (Array.isArray(json.creativeStudio.copyVariations)) {
          setCopyVariations(json.creativeStudio.copyVariations);
        }
      }
      if (Array.isArray(json.supportedCtas) && json.supportedCtas.length > 0) {
        setSupportedCtas(json.supportedCtas);
      }
      if (json.capabilities) setCreativeCaps(json.capabilities);

      if (!options?.preserveLocalCopy && json.strategy) {
        const struct = json.strategy.structuredStrategy;
        const ctas =
          json.supportedCtas && json.supportedCtas.length > 0
            ? json.supportedCtas
            : getSupportedCtasForObjective(
                json.strategy.goal,
                struct?.leadGenerationApproach?.recommendedChannel
              );
        const rawCta = struct?.selectedCta || struct?.ctaSuggestions?.[0] || ctas[0];
        setCopy({
          primaryText: struct?.primaryAdCopy || "",
          headline: struct?.selectedHeadline || struct?.headlineOptions?.[0] || "",
          cta: ctas.includes(rawCta) ? rawCta : ctas[0],
        });
        setCopyDirty(false);
      }
    },
    []
  );

  const applyBudget = useCallback((next: StrategyBudgetScheduleConfig) => {
    setBudget(next);
    setBudgetTotalInput(String(next.totalBudgetInr));
    setBudgetDurationInput(String(next.durationDays));
    setBudgetStartInput(next.startDate);
    setBudgetDirty(false);
  }, []);

  const loginRedirect = useCallback(() => {
    window.location.replace(`/login?redirect=/ai-strategies/${encodeURIComponent(strategyId)}`);
  }, [strategyId]);

  const generateInitialCreatives = useCallback(
    async (fmt: CreativeFormat, plc: string) => {
      setIsGeneratingCreatives(true);
      try {
        const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/creatives`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ format: fmt, placement: plc }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          if (json.capabilities) setCreativeCaps(json.capabilities);
          setFeedback({
            type: "error",
            text: json?.error?.message || "We couldn't create your ad designs. You can retry or upload your own.",
          });
          return;
        }
        applyCreativesPayload(json, { preserveLocalCopy: true });
      } catch {
        setFeedback({ type: "error", text: "Network error while creating your ad designs." });
      } finally {
        setIsGeneratingCreatives(false);
      }
    },
    [strategyId, applyCreativesPayload]
  );

  const loadCampaignPreview = useCallback(async () => {
    if (!strategyId) return;
    setLoadError(null);
    try {
      const base = `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}`;
      const strategyRes = await fetch(base, { cache: "no-store" });
      if (strategyRes.status === 401) return loginRedirect();
      if (strategyRes.status === 404) {
        setNotFound(true);
        return;
      }
      const strategyJson = await strategyRes.json().catch(() => ({}));
      if (!strategyRes.ok || !strategyJson.success || !strategyJson.strategy) {
        setLoadError(strategyJson?.error?.message || "Failed to load your campaign.");
        return;
      }
      const record: AiStrategyRecord = strategyJson.strategy;
      setStrategy(record);
      if (record.status !== "Generated" || !record.structuredStrategy) return;

      const [creativesRes, audienceRes, reviewRes] = await Promise.all([
        fetch(`${base}/creatives`, { cache: "no-store" }),
        fetch(`${base}/audience`, { cache: "no-store" }),
        fetch(`${base}/review`, { cache: "no-store" }),
      ]);
      const [creativesJson, audienceJson, reviewJson] = await Promise.all([
        creativesRes.json().catch(() => ({})),
        audienceRes.json().catch(() => ({})),
        reviewRes.json().catch(() => ({})),
      ]);

      if (!creativesRes.ok || !creativesJson.success) {
        setLoadError(creativesJson?.error?.message || "Unable to load your ad designs.");
        return;
      }
      applyCreativesPayload(creativesJson);

      if (audienceRes.ok && audienceJson.success) {
        setAudienceConfig(audienceJson.audienceConfig);
        setAudienceCaps(audienceJson.capabilities || null);
        setAudienceDirty(false);
      }
      if (reviewRes.ok && reviewJson.success && reviewJson.budgetSchedule) {
        applyBudget(reviewJson.budgetSchedule);
      }

      // Automatically prepare three creative options on first visit
      if (Array.isArray(creativesJson.assets) && creativesJson.assets.length === 0) {
        void generateInitialCreatives(
          creativesJson.creativeStudio?.format || "Square 1:1",
          creativesJson.creativeStudio?.placement || "Facebook & Instagram Feed"
        );
      }
    } catch {
      setLoadError("Network error while loading your campaign.");
    } finally {
      setIsLoading(false);
    }
  }, [strategyId, loginRedirect, applyCreativesPayload, applyBudget, generateInitialCreatives]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCampaignPreview();
  }, [loadCampaignPreview]);

  const patchCreatives = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      try {
        const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/creatives`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          loginRedirect();
          return false;
        }
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          setFeedback({ type: "error", text: json?.error?.message || "Unable to save your change." });
          return false;
        }
        applyCreativesPayload(json, { preserveLocalCopy: true });
        return true;
      } catch {
        setFeedback({ type: "error", text: "Network error while saving your change." });
        return false;
      }
    },
    [strategyId, loginRedirect, applyCreativesPayload]
  );

  const refreshAudienceCapabilities = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/audience`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setAudienceCaps(json.capabilities || null);
        if (!audienceDirty) setAudienceConfig(json.audienceConfig);
      }
    } catch {
      // Non-critical: placement eligibility refreshes on next load
    }
  }, [strategyId, audienceDirty]);

  // ---------------------------------------------------------------------------
  // Creative actions
  // ---------------------------------------------------------------------------
  const handleSelectAsset = async (assetId: string) => {
    setFeedback(null);
    setSelectedAssetId(assetId);
    await patchCreatives({ selectedAssetId: assetId });
  };

  const handleRegenerateAsset = async (assetId: string) => {
    if (regeneratingAssetId) return;
    setRegeneratingAssetId(assetId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/creatives/${encodeURIComponent(assetId)}/regenerate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ format, placement }),
        }
      );
      if (res.status === 401) return loginRedirect();
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json?.error?.message || "Unable to create a new version of this design." });
        return;
      }
      applyCreativesPayload(json, { preserveLocalCopy: true });
      setFeedback({ type: "success", text: "New design ready. Use Undo to bring back the previous one." });
    } catch {
      setFeedback({ type: "error", text: "Network error while regenerating this design." });
    } finally {
      setRegeneratingAssetId(null);
    }
  };

  const handleRollbackAsset = async (assetId: string) => {
    setFeedback(null);
    const ok = await patchCreatives({ rollbackAsset: { assetId, versionIndex: 0 } });
    if (ok) setFeedback({ type: "success", text: "Previous design restored." });
  };

  const handleGenerateMoreDesigns = async () => {
    if (isGeneratingCreatives) return;
    setIsGeneratingCreatives(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/creatives`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          placement,
          customPrompt: customDesignPrompt.trim() || undefined,
        }),
      });
      if (res.status === 401) return loginRedirect();
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json?.error?.message || "Unable to create more designs right now." });
        return;
      }
      applyCreativesPayload(json, { preserveLocalCopy: true });
      setCustomDesignPrompt("");
      setFeedback({ type: "success", text: "New designs added. Your earlier designs are still available." });
    } catch {
      setFeedback({ type: "error", text: "Network error while creating designs." });
    } finally {
      setIsGeneratingCreatives(false);
    }
  };

  const uploadCreativeFile = (file: File) => {
    setFeedback(null);
    if (file.type && !(CREATIVE_UPLOAD_RULES.acceptedMimeTypes as readonly string[]).includes(file.type)) {
      setFeedback({ type: "error", text: "Please upload a PNG, JPG or WebP image." });
      return;
    }
    if (file.size > CREATIVE_UPLOAD_RULES.maxBytes) {
      setFeedback({ type: "error", text: "This image is larger than 15 MB. Please upload a smaller file." });
      return;
    }

    setIsUploading(true);
    setUploadProgress(15);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("format", format);
    formData.append("placement", placement);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/creatives/upload`, true);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        setUploadProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 90) + 5));
      }
    };
    xhr.onload = () => {
      setIsUploading(false);
      setUploadProgress(100);
      if (xhr.status === 401) return loginRedirect();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(xhr.responseText || "{}");
      } catch {
        json = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && json.success) {
        applyCreativesPayload(json as CreativesPayload, { preserveLocalCopy: true });
        const warning = typeof json.aspectWarning === "string" ? json.aspectWarning : null;
        setFeedback(
          warning
            ? { type: "warning", text: `Your image was uploaded and selected. Note: ${warning}` }
            : { type: "success", text: "Your image was uploaded and selected for this ad." }
        );
      } else {
        const errObj = json.error as { message?: string } | undefined;
        setFeedback({ type: "error", text: errObj?.message || "Upload failed. Please check the image and try again." });
      }
    };
    xhr.onerror = () => {
      setIsUploading(false);
      setFeedback({ type: "error", text: "Network error during upload. Please try again." });
    };
    xhr.send(formData);
  };

  // ---------------------------------------------------------------------------
  // Advanced settings actions
  // ---------------------------------------------------------------------------
  const updateAudienceConfig = useCallback(
    (updater: (prev: StrategyAudienceLeadConfig) => StrategyAudienceLeadConfig) => {
      setAudienceConfig((prev) => (prev ? updater(prev) : prev));
      setAudienceDirty(true);
      setFieldErrors({});
    },
    []
  );

  const handleFormatChange = async (nextFormat: CreativeFormat) => {
    const nextPlacement = resolveValidPlacementForFormat(nextFormat, placement);
    setFormat(nextFormat);
    setPlacement(nextPlacement);
    const ok = await patchCreatives({ format: nextFormat, placement: nextPlacement });
    if (ok) await refreshAudienceCapabilities();
  };

  const handleRegeneratePlan = async () => {
    if (!strategy || isRegeneratingPlan) return;
    setIsRegeneratingPlan(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategy.id)}/generate`, {
        method: "POST",
      });
      if (res.status === 401) return loginRedirect();
      const json = await res.json().catch(() => ({}));
      if (json?.strategy) setStrategy(json.strategy);
      if (!res.ok || !json.success) {
        setFeedback({
          type: "error",
          text: json?.error?.message || "We couldn't refresh the plan. Your current plan is unchanged.",
        });
        return;
      }
      setIsLoading(true);
      await loadCampaignPreview();
      setFeedback({ type: "success", text: "AI refreshed your campaign plan. Changes you made yourself were kept." });
    } catch {
      setFeedback({ type: "error", text: "Network error while refreshing the plan." });
    } finally {
      setIsRegeneratingPlan(false);
    }
  };

  const handleRestorePreviousPlan = async (versionNum: number) => {
    if (!strategy || isRegeneratingPlan) return;
    setIsRegeneratingPlan(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategy.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restoreVersion", version: versionNum }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json?.error?.message || "Unable to restore the previous plan." });
        return;
      }
      setIsLoading(true);
      await loadCampaignPreview();
      setFeedback({ type: "success", text: `Restored plan version ${versionNum}.` });
    } catch {
      setFeedback({ type: "error", text: "Network error while restoring the previous plan." });
    } finally {
      setIsRegeneratingPlan(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Continue to Review
  // ---------------------------------------------------------------------------
  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) || null,
    [assets, selectedAssetId]
  );

  const handleContinue = async () => {
    if (!strategy || isContinuing) return;
    setFeedback(null);

    if (!selectedAsset || selectedAsset.status !== "ready" || !selectedAsset.imageUrl) {
      setFeedback({ type: "error", text: "Select one of the ad designs, or upload your own, to continue." });
      return;
    }
    if (!copy.primaryText.trim() || !copy.headline.trim() || !copy.cta.trim()) {
      setAdvancedOpen(true);
      setFeedback({ type: "error", text: "Your ad needs main text, a headline and a button. Fill them in under Advanced Settings → Ad text." });
      return;
    }

    setIsContinuing(true);
    try {
      const base = `/api/v1/ai-strategies/${encodeURIComponent(strategy.id)}`;

      if (copyDirty) {
        const ok = await patchCreatives({
          primaryAdCopy: copy.primaryText.trim(),
          selectedHeadline: copy.headline.trim(),
          selectedCta: copy.cta,
        });
        if (!ok) {
          setAdvancedOpen(true);
          return;
        }
        setCopyDirty(false);
      }

      if (audienceDirty && audienceConfig) {
        const res = await fetch(`${base}/audience`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...audienceConfig, enforceSubmissionRules: true }),
        });
        if (res.status === 401) return loginRedirect();
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          if (json?.error?.fieldErrors) setFieldErrors(json.error.fieldErrors);
          setAdvancedOpen(true);
          setFeedback({
            type: "error",
            text: json?.error?.message || "Please check the highlighted settings in Advanced Settings.",
          });
          return;
        }
        setAudienceConfig(json.audienceConfig);
        setAudienceDirty(false);
      }

      if (budgetDirty) {
        const total = Number(budgetTotalInput.replace(/[,\s]/g, ""));
        const days = Math.round(Number(budgetDurationInput));
        if (!Number.isFinite(days) || days < 1 || days > 365) {
          setAdvancedOpen(true);
          setFeedback({ type: "error", text: "Campaign length must be between 1 and 365 days." });
          return;
        }
        const res = await fetch(`${base}/review`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            section: "budget",
            data: {
              budgetType: "Lifetime",
              totalBudgetInr: total,
              startDate: budgetStartInput,
              endDate: addDaysIso(budgetStartInput, days),
            },
          }),
        });
        if (res.status === 401) return loginRedirect();
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          setAdvancedOpen(true);
          setFeedback({ type: "error", text: json?.error?.message || "Please check your budget settings." });
          return;
        }
        if (json.budgetSchedule) applyBudget(json.budgetSchedule);
      }

      router.push(`/ai-strategies/${encodeURIComponent(strategy.id)}/review`);
    } catch {
      setFeedback({ type: "error", text: "Network error while saving your campaign. Please try again." });
    } finally {
      setIsContinuing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Derived display values
  // ---------------------------------------------------------------------------
  const struct = strategy?.structuredStrategy;
  const formatMeta =
    CREATIVE_FORMAT_OPTIONS.find((opt) => opt.format === format) || CREATIVE_FORMAT_OPTIONS[0];
  const destinationCap = audienceCaps?.destinations.find(
    (d) => d.destination === audienceConfig?.selectedDestination
  );
  const launched = isLaunchedSubmissionStatus(strategy?.launchState?.submissionStatus);
  const latestPreviousVersion = strategy?.previousVersions?.[0];
  const isDemoAi = strategy?.aiProvider === "advista-demo";
  const pendingSaves = copyDirty || audienceDirty || budgetDirty;

  const setupRows: Array<{ label: string; value: React.ReactNode }> =
    strategy && struct && audienceConfig
      ? [
          { label: "Goal", value: GOAL_LABEL[strategy.goal] || strategy.goal },
          { label: "Platform", value: "Facebook & Instagram" },
          {
            label: "Location",
            value:
              audienceConfig.locations
                .map((l) => `${l.displayName}${l.radiusSupported ? ` + ${l.radiusKm} km` : ""}`)
                .join("; ") || "—",
          },
          {
            label: "Age",
            value: `${audienceConfig.ageRange.min}–${audienceConfig.ageRange.max}${
              audienceConfig.gender !== "All" ? ` · ${audienceConfig.gender}` : " · All genders"
            }`,
          },
          {
            label: "Audience",
            value: (
              <span className="flex flex-wrap gap-1.5">
                {(audienceConfig.audienceSuggestions.length > 0
                  ? audienceConfig.audienceSuggestions.map((s) => s.label)
                  : struct.targetAudienceSuggestions.audienceSegments
                )
                  .slice(0, 5)
                  .map((label) => (
                    <span
                      key={label}
                      className="px-2.5 py-0.5 rounded-full bg-[#E9F2FF] text-[11px] font-medium text-[#0B1A3E]"
                    >
                      {label}
                    </span>
                  ))}
              </span>
            ),
          },
          {
            label: "Keywords",
            value: struct.marketingKeywords.slice(0, 5).join(", ") || "—",
          },
          {
            label: "Shown on",
            value:
              audienceConfig.placementMode === "advantage_plus"
                ? "Automatic (best-performing spots)"
                : `${audienceConfig.manualPlacements.length} chosen placements`,
          },
          {
            label: "Enquiries go to",
            value: (
              <span>
                {DESTINATION_LABEL[audienceConfig.selectedDestination]}
                {destinationCap && (!destinationCap.connectionReady || !destinationCap.objectiveSupported) && (
                  <span className="block text-[11px] font-medium text-[#B7791F] mt-0.5">
                    {destinationCap.reason || "Needs an account connection before launch."}
                  </span>
                )}
              </span>
            ),
          },
          {
            label: "Budget",
            value: budget ? (
              <span>
                ₹{budget.totalBudgetInr.toLocaleString("en-IN")} over {budget.durationDays} days
                <span className="block text-[11px] text-[#687184]">
                  About ₹{budget.dailyBudgetInr.toLocaleString("en-IN")}/day · {budget.budgetAllocationApproach}
                </span>
              </span>
            ) : (
              "—"
            ),
          },
        ]
      : [];

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  if (isLoading) {
    return (
      <main className="page-container">
        <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
          <span className="text-sm text-[#687184]">Loading your campaign...</span>
        </div>
      </main>
    );
  }

  if (notFound || loadError || !strategy) {
    return (
      <main className="page-container">
        <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-10 shadow-[0_4px_16px_rgba(13,27,64,0.04)] text-center space-y-3">
          <h1 className="font-display text-xl font-bold text-[#0B1A3E]">
            {notFound ? "Campaign not found" : "Something went wrong"}
          </h1>
          <p className="text-sm text-[#687184] max-w-md mx-auto">
            {notFound
              ? "This campaign does not exist or belongs to another organization."
              : loadError}
          </p>
          <div className="flex items-center justify-center gap-3">
            {!notFound && (
              <button
                type="button"
                onClick={() => {
                  setIsLoading(true);
                  void loadCampaignPreview();
                }}
                className="px-4 py-2 rounded-[10px] border border-[#0867E8] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF]"
              >
                Retry
              </button>
            )}
            <Link
              href="/ai-strategies"
              className="px-4 py-2 rounded-[10px] bg-[#0867E8] text-white text-xs font-semibold"
            >
              Back to AI Smart Campaigns
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Brief saved but AI generation not completed / failed
  if (strategy.status !== "Generated" || !struct) {
    return (
      <main className="page-container space-y-5">
        <SmartCampaignSteps current={2} strategyId={strategy.id} />
        <section className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
          <div>
            <Link href="/ai-strategies" className="text-xs font-semibold text-[#0867E8] hover:underline">
              ← Back to AI Smart Campaigns
            </Link>
            <h1 className="font-display text-2xl font-bold text-[#0B1A3E] mt-1">{strategy.title}</h1>
            <p className="text-sm text-[#687184] mt-1">
              {strategy.status === "Generating"
                ? "AI is still preparing this campaign."
                : "This campaign hasn't been created yet."}
            </p>
          </div>
          <div className="rounded-[12px] bg-[#F5F6FC] border border-[#E3E8F2] p-4 text-sm text-[#0B1A3E]">
            {strategy.businessDescription}
          </div>
          {(strategy.aiError?.message || feedback?.type === "error") && (
            <div role="alert" className="rounded-[12px] border border-[#DC3545]/25 bg-[#FDEBEC] px-4 py-3 text-xs sm:text-sm text-[#DC3545] space-y-1">
              <p className="font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{feedback?.text || strategy.aiError?.message}</span>
              </p>
              {strategy.aiError?.missingEnvVars && strategy.aiError.missingEnvVars.length > 0 && (
                <p className="text-xs text-[#687184]">
                  Required server key:{" "}
                  <span className="font-mono font-semibold text-[#0B1A3E]">
                    {strategy.aiError.missingEnvVars.join(" or ")}
                  </span>
                </p>
              )}
            </div>
          )}
          <button
            type="button"
            disabled={isRegeneratingPlan}
            onClick={handleRegeneratePlan}
            className="h-11 px-5 rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {isRegeneratingPlan ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating your campaign...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate My Campaign</span>
              </>
            )}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="page-container space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) uploadCreativeFile(file);
        }}
      />

      {/* HEADER */}
      <header className="space-y-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#687184]">
          <Link href="/ai-strategies" className="text-[#0867E8] hover:underline">
            AI Smart Campaigns
          </Link>
          <span>/</span>
          <span className="truncate max-w-[240px] text-[#0B1A3E]">{strategy.title}</span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-[#0B1A3E] leading-tight">
                Your campaign is ready
              </h1>
              {isDemoAi && (
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF4D6] text-[#B7791F]"
                  title="Generated by the ADVISTA demo engine because no AI provider key is configured."
                >
                  Demo generation
                </span>
              )}
            </div>
            <p className="text-sm text-[#687184] mt-1">
              Pick the ad you like, check the summary, and continue. AI has filled in everything else.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {latestPreviousVersion && (
              <button
                type="button"
                disabled={isRegeneratingPlan}
                onClick={() => void handleRestorePreviousPlan(latestPreviousVersion.version)}
                className="h-9 px-3 rounded-[10px] text-xs font-semibold text-[#687184] hover:text-[#0B1A3E] hover:bg-white inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Undo plan refresh</span>
              </button>
            )}
            <button
              type="button"
              disabled={isRegeneratingPlan || launched}
              onClick={() => void handleRegeneratePlan()}
              className="h-9 px-3.5 rounded-[10px] border border-[#E3E8F2] bg-white hover:bg-[#F5F6FC] text-xs font-semibold text-[#0B1A3E] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingPlan ? "animate-spin text-[#0867E8]" : ""}`} />
              <span>{isRegeneratingPlan ? "Refreshing..." : "Refresh AI plan"}</span>
            </button>
          </div>
        </div>

        <SmartCampaignSteps current={2} strategyId={strategy.id} />
      </header>

      {launched && (
        <div className="rounded-[14px] border border-[#16865C]/25 bg-[#E4F7EC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#16865C]">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            This campaign has already been launched.
          </span>
          <Link
            href={`/ai-strategies/${encodeURIComponent(strategy.id)}/review`}
            className="text-xs font-semibold underline"
          >
            View launch status
          </Link>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-[14px] px-4 py-3 border flex items-center justify-between gap-3 text-sm ${
            feedback.type === "error"
              ? "bg-[#FDEBEC] border-[#DC3545]/25 text-[#DC3545]"
              : feedback.type === "warning"
                ? "bg-[#FFF4D6] border-[#B7791F]/30 text-[#B7791F]"
                : feedback.type === "success"
                  ? "bg-[#E4F7EC] border-[#16865C]/25 text-[#16865C]"
                  : "bg-[#E9F2FF] border-[#0867E8]/25 text-[#0B1A3E]"
          }`}
        >
          <span className="flex items-center gap-2.5 font-medium">
            {feedback.type === "error" || feedback.type === "warning" ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. CREATIVE OPTIONS */}
      <section
        aria-labelledby="creatives-heading"
        className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="creatives-heading" className="font-display text-lg font-bold text-[#0B1A3E]">
              1. Choose your ad design
            </h2>
            <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
              AI created these options from your description. Select one, ask for a new version, or use your own image.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white hover:bg-[#F5F6FC] text-sm font-semibold text-[#0B1A3E] disabled:opacity-60"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{isUploading ? `Uploading (${uploadProgress}%)` : "Upload Own Creative"}</span>
          </button>
        </div>

        {creativeCaps && !creativeCaps.imageAiConfigured && (
          <div className="rounded-[12px] bg-[#FFF4D6]/70 border border-[#B7791F]/25 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#0B1A3E]">
            <Info className="w-4 h-4 text-[#B7791F] shrink-0 mt-0.5" />
            <span>
              <strong className="font-semibold">Demo generation:</strong> these designs are sample visuals because no AI image
              service is configured. You can upload your own image at any time.
            </span>
          </div>
        )}

        {isUploading && (
          <div className="h-1.5 w-full rounded-full bg-[#E9F2FF] overflow-hidden">
            <div className="h-full bg-[#0867E8] transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
          </div>
        )}

        {assets.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(isGeneratingCreatives ? [0, 1, 2] : []).map((idx) => (
              <div
                key={idx}
                className="rounded-[16px] border border-dashed border-[#D9E2EF] bg-[#F5F6FC] aspect-square flex flex-col items-center justify-center gap-2"
              >
                <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
                <span className="text-xs text-[#687184]">Creating design {idx + 1}...</span>
              </div>
            ))}
            {!isGeneratingCreatives && (
              <div className="md:col-span-3 rounded-[16px] border border-dashed border-[#D9E2EF] bg-[#F5F6FC] p-8 text-center space-y-3">
                <p className="text-sm text-[#687184]">No ad designs yet.</p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void generateInitialCreatives(format, placement)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Create 3 AI designs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-sm font-semibold text-[#0B1A3E]"
                  >
                    <ImagePlus className="w-4 h-4 text-[#0867E8]" />
                    <span>Upload Own Creative</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 min-[1180px]:grid-cols-3 gap-4">
            {assets.map((asset) => {
              const isSelected = asset.id === selectedAssetId;
              const isBusy = regeneratingAssetId === asset.id;
              const isReady = asset.status === "ready" && Boolean(asset.imageUrl);
              return (
                <article
                  key={asset.id}
                  className={`rounded-[16px] p-3 flex flex-col gap-3 transition-all ${
                    isSelected
                      ? "border-2 border-[#0867E8] bg-[#E9F2FF]/35 shadow-[0_10px_28px_rgba(8,103,232,0.12)]"
                      : "border border-[#E3E8F2] bg-white hover:border-[#5AA8FA]"
                  }`}
                >
                  <div className={`relative w-full rounded-[12px] overflow-hidden bg-[#F5F6FC] ${formatMeta.aspectCssClass} max-h-[320px]`}>
                    {isReady ? (
                      <img
                        src={asset.imageUrl!}
                        alt={`${asset.conceptNumberLabel} - ${asset.conceptName}`}
                        className="w-full h-full object-cover"
                      />
                    ) : asset.status === "failed" ? (
                      <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center gap-2">
                        <AlertCircle className="w-6 h-6 text-[#DC3545]" />
                        <p className="text-xs font-medium text-[#DC3545]">
                          {asset.errorMessage || "This design couldn't be created."}
                        </p>
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-[#0867E8]" />
                        <span className="text-xs text-[#687184]">Creating design...</span>
                      </div>
                    )}
                    {isSelected && (
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0867E8] text-white text-[11px] font-semibold shadow">
                        <Check className="w-3 h-3" strokeWidth={3} />
                        Selected
                      </span>
                    )}
                    {asset.source === "upload" && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/95 text-[#0867E8] text-[10px] font-semibold border border-[#E3E8F2]">
                        Your image
                      </span>
                    )}
                    {isBusy && (
                      <div className="absolute inset-0 bg-[#081A3B]/55 flex flex-col items-center justify-center gap-2 text-white">
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <span className="text-xs font-semibold">Creating a new version...</span>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B1A3E] truncate">{asset.conceptName}</p>
                    <p className="text-xs text-[#687184] line-clamp-2 min-h-[2rem]">{asset.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-auto">
                    <button
                      type="button"
                      disabled={!isReady || isSelected}
                      onClick={() => void handleSelectAsset(asset.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors ${
                        isSelected
                          ? "bg-[#0867E8] text-white"
                          : "bg-white border border-[#0867E8] text-[#0867E8] hover:bg-[#E9F2FF]"
                      } disabled:cursor-default ${!isReady ? "opacity-50" : ""}`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span className="whitespace-nowrap">{isSelected ? "Selected" : "Select Creative"}</span>
                    </button>
                    {asset.source === "ai" && (
                      <button
                        type="button"
                        disabled={isBusy || Boolean(regeneratingAssetId) || isGeneratingCreatives}
                        onClick={() => void handleRegenerateAsset(asset.id)}
                        title="Regenerate Creative"
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[10px] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF] disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? "animate-spin" : ""}`} />
                        <span>Regenerate</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!isReady}
                      onClick={() => setPreviewAsset(asset)}
                      aria-label={`Preview ${asset.conceptName}`}
                      className="p-2 rounded-[10px] text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC] disabled:opacity-50"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {Array.isArray(asset.previousVersions) && asset.previousVersions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleRollbackAsset(asset.id)}
                        title="Bring back the previous version of this design"
                        className="inline-flex items-center gap-1 px-2 py-2 rounded-[10px] text-[11px] font-semibold text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Undo</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. AD PREVIEW + RECOMMENDED SETUP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="preview-heading"
          className="lg:col-span-5 bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
        >
          <div>
            <h2 id="preview-heading" className="font-display text-lg font-bold text-[#0B1A3E]">
              2. Your ad
            </h2>
            <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
              How it will look in the Facebook and Instagram feed. AI wrote the text for you.
            </p>
          </div>
          <AdPreviewCard
            pageName={strategy.title}
            imageUrl={selectedAsset?.status === "ready" ? selectedAsset.imageUrl : null}
            imageAlt={selectedAsset?.conceptName || "Selected ad design"}
            primaryText={copy.primaryText}
            headline={copy.headline}
            cta={copy.cta}
          />
          <button
            type="button"
            onClick={() => {
              setAdvancedOpen(true);
              setTimeout(() => document.getElementById("advanced-ad-text")?.scrollIntoView({ behavior: "smooth" }), 50);
            }}
            className="w-full text-center text-xs font-semibold text-[#0867E8] hover:underline"
          >
            Change the wording
          </button>
        </section>

        <section
          aria-labelledby="setup-heading"
          className="lg:col-span-7 bg-white border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]"
        >
          <div className="flex items-start gap-3 mb-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 id="setup-heading" className="font-display text-lg font-bold text-[#0B1A3E]">
                3. Recommended setup
              </h2>
              <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
                AI chose these settings for your goal. You don&apos;t need to change anything.
              </p>
            </div>
          </div>

          {audienceConfig ? (
            <dl className="divide-y divide-[#E3E8F2] text-sm">
              {setupRows.map((row) => (
                <div key={row.label} className="py-2.5 grid grid-cols-[120px_1fr] gap-3 items-baseline">
                  <dt className="text-xs text-[#687184]">{row.label}</dt>
                  <dd className="font-medium text-[#0B1A3E] min-w-0 break-words">{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-[#687184]">Loading recommended setup...</p>
          )}

          {struct.businessSummary && (
            <p className="mt-3 pt-3 border-t border-[#E3E8F2] text-xs text-[#687184] leading-relaxed">
              <span className="font-semibold text-[#0B1A3E]">Why this plan: </span>
              {struct.proposedCampaignObjective.rationale || struct.businessSummary}
            </p>
          )}
        </section>
      </div>

      {/* 3. ADVANCED SETTINGS (OPTIONAL) */}
      <section className="bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_4px_16px_rgba(13,27,64,0.04)] overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((p) => !p)}
          aria-expanded={advancedOpen}
          aria-controls="advanced-settings-panel"
          className="w-full flex items-center justify-between gap-3 px-5 sm:px-6 py-4 text-left hover:bg-[#F5F6FC]/60"
        >
          <span className="flex items-center gap-3">
            <Settings2 className="w-5 h-5 text-[#687184]" />
            <span>
              <span className="block text-sm font-bold text-[#0B1A3E]">Advanced Settings (optional)</span>
              <span className="block text-xs text-[#687184]">
                Change the wording, audience, placements, enquiry form or budget.
              </span>
            </span>
          </span>
          <ChevronDown className={`w-5 h-5 text-[#687184] transition-transform ${advancedOpen ? "rotate-180" : ""}`} />
        </button>

        {advancedOpen && (
          <div id="advanced-settings-panel" className="border-t border-[#E3E8F2] divide-y divide-[#E3E8F2]">
            {/* Ad text */}
            <div id="advanced-ad-text" className="p-5 sm:p-6 space-y-3">
              <h3 className="text-sm font-bold text-[#0B1A3E]">Ad text</h3>
              <AdCopyEditor
                strategyId={strategy.id}
                value={copy}
                supportedCtas={supportedCtas}
                variations={copyVariations}
                onChange={(next) => {
                  setCopy(next);
                  setCopyDirty(true);
                }}
                onVariationsGenerated={setCopyVariations}
                onApplyVariation={(next, angle) => {
                  setCopy(next);
                  void patchCreatives({
                    primaryAdCopy: next.primaryText,
                    selectedHeadline: next.headline,
                    selectedCta: next.cta,
                  }).then((ok) => {
                    if (ok) {
                      setCopyDirty(false);
                      setFeedback({ type: "success", text: `Applied the "${angle}" wording.` });
                    }
                  });
                }}
                onError={(message) => setFeedback({ type: "error", text: message })}
              />
            </div>

            {/* Audience */}
            {audienceConfig && (
              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-sm font-bold text-[#0B1A3E]">Who sees your ad</h3>
                <AudienceTargetingEditor
                  config={audienceConfig}
                  capabilities={audienceCaps}
                  fieldErrors={fieldErrors}
                  updateConfig={updateAudienceConfig}
                />
              </div>
            )}

            {/* Format & placements */}
            {audienceConfig && (
              <div className="p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-bold text-[#0B1A3E]">Ad shape &amp; where it appears</h3>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label htmlFor="advanced-format" className="text-sm font-medium text-[#687184]">
                    Ad shape
                  </label>
                  <select
                    id="advanced-format"
                    value={format}
                    onChange={(e) => void handleFormatChange(e.target.value as CreativeFormat)}
                    className="px-3.5 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-sm font-semibold text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                  >
                    {CREATIVE_FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.format} value={opt.format}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-[#687184]">Recommended image size {formatMeta.recommendedSize}</span>
                </div>
                <PlacementsEditor
                  config={audienceConfig}
                  capabilities={audienceCaps}
                  fieldErrors={fieldErrors}
                  updateConfig={updateAudienceConfig}
                />
              </div>
            )}

            {/* Lead destination */}
            {audienceConfig && (
              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-sm font-bold text-[#0B1A3E]">Where enquiries go</h3>
                <LeadDestinationPanel
                  config={audienceConfig}
                  destinations={audienceCaps?.destinations || []}
                  pixelTracking={audienceCaps?.pixelTracking || { configured: false, pixelId: null }}
                  fieldErrors={fieldErrors}
                  onSelectDestination={(dest: AudienceLeadDestination) =>
                    updateAudienceConfig((prev) => ({ ...prev, selectedDestination: dest }))
                  }
                  onUpdateInstantForm={(patch) =>
                    updateAudienceConfig((prev) => ({ ...prev, instantForm: { ...prev.instantForm, ...patch } }))
                  }
                  onUpdateWhatsapp={(patch) =>
                    updateAudienceConfig((prev) => ({ ...prev, whatsapp: { ...prev.whatsapp, ...patch } }))
                  }
                  onUpdateMessenger={(patch) =>
                    updateAudienceConfig((prev) => ({ ...prev, messenger: { ...prev.messenger, ...patch } }))
                  }
                  onUpdateWebsite={(patch) =>
                    updateAudienceConfig((prev) => ({ ...prev, website: { ...prev.website, ...patch } }))
                  }
                />
              </div>
            )}

            {/* Budget */}
            {budget && (
              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-sm font-bold text-[#0B1A3E]">Budget &amp; schedule</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="advanced-budget-total" className="block text-xs font-semibold text-[#0B1A3E] mb-1">
                      Total budget (₹)
                    </label>
                    <input
                      id="advanced-budget-total"
                      type="text"
                      inputMode="numeric"
                      value={budgetTotalInput}
                      onChange={(e) => {
                        setBudgetTotalInput(e.target.value.replace(/[^\d,]/g, ""));
                        setBudgetDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-[10px] border border-[#D9E2EF] text-sm text-[#0B1A3E]"
                    />
                  </div>
                  <div>
                    <label htmlFor="advanced-budget-start" className="block text-xs font-semibold text-[#0B1A3E] mb-1">
                      Start date
                    </label>
                    <input
                      id="advanced-budget-start"
                      type="date"
                      value={budgetStartInput}
                      onChange={(e) => {
                        setBudgetStartInput(e.target.value);
                        setBudgetDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-[10px] border border-[#D9E2EF] text-sm text-[#0B1A3E]"
                    />
                  </div>
                  <div>
                    <label htmlFor="advanced-budget-days" className="block text-xs font-semibold text-[#0B1A3E] mb-1">
                      Runs for (days)
                    </label>
                    <input
                      id="advanced-budget-days"
                      type="number"
                      min={1}
                      max={365}
                      value={budgetDurationInput}
                      onChange={(e) => {
                        setBudgetDurationInput(e.target.value);
                        setBudgetDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-[10px] border border-[#D9E2EF] text-sm text-[#0B1A3E]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#687184]">
                  Changing the budget doesn&apos;t charge anything. Funds are reserved only when you launch.
                </p>
              </div>
            )}

            {/* More designs with direction */}
            <div className="p-5 sm:p-6 space-y-3">
              <h3 className="text-sm font-bold text-[#0B1A3E]">More ad designs</h3>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={customDesignPrompt}
                  onChange={(e) => setCustomDesignPrompt(e.target.value)}
                  placeholder="Optional: describe what you'd like (e.g. warmer colours, show our team at work)"
                  className="flex-1 px-3.5 py-2.5 rounded-[10px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] placeholder:text-[#687184]/70 focus:outline-none focus:border-[#0867E8]"
                />
                <button
                  type="button"
                  disabled={isGeneratingCreatives}
                  onClick={() => void handleGenerateMoreDesigns()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] border border-[#0867E8] text-[#0867E8] hover:bg-[#E9F2FF] text-sm font-semibold disabled:opacity-60"
                >
                  {isGeneratingCreatives ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Create 3 more designs</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* FOOTER CTA */}
      <footer className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pb-4">
        <p className="text-xs sm:text-sm text-[#687184]">
          {pendingSaves
            ? "Your changes will be saved when you continue."
            : "Next: check the details and launch."}
        </p>
        <button
          type="button"
          onClick={() => void handleContinue()}
          disabled={isContinuing || isUploading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 h-[52px] rounded-[14px] bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] text-white text-[15px] font-semibold shadow-[0_8px_20px_rgba(8,103,232,0.22)] transition-colors"
        >
          {isContinuing && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Continue to Review</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </footer>

      <CreativePreviewModal
        asset={previewAsset}
        strategyTitle={strategy.title}
        format={format}
        placement={placement}
        primaryText={copy.primaryText}
        headline={copy.headline}
        cta={copy.cta}
        onClose={() => setPreviewAsset(null)}
      />
    </main>
  );
}
