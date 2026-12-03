"use client";

import React, { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { AD_COPY_LIMITS } from "@/lib/creativeStudioRules";
import type { CopyVariationOption } from "@/lib/strategiesStore";

export interface AdCopyValue {
  primaryText: string;
  headline: string;
  cta: string;
}

/**
 * Primary text, headline and CTA editor with AI copy variations.
 * Extracted from the former AI Creative Studio screen.
 */
export function AdCopyEditor({
  strategyId,
  value,
  supportedCtas,
  variations,
  onChange,
  onVariationsGenerated,
  onApplyVariation,
  onError,
}: {
  strategyId: string;
  value: AdCopyValue;
  supportedCtas: string[];
  variations: CopyVariationOption[];
  onChange: (next: AdCopyValue) => void;
  onVariationsGenerated: (next: CopyVariationOption[]) => void;
  onApplyVariation: (next: AdCopyValue, angle: string) => void;
  onError: (message: string) => void;
}) {
  const [isGeneratingCopy, setIsGeneratingCopy] = useState(false);
  const [userEditedCopy, setUserEditedCopy] = useState(false);
  const [pendingApplyVariation, setPendingApplyVariation] =
    useState<CopyVariationOption | null>(null);

  const handleGenerateCopyVariations = async () => {
    if (!strategyId || isGeneratingCopy) return;
    setIsGeneratingCopy(true);
    try {
      const res = await fetch(
        `/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/creatives/copy-variations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        onError(json?.error?.message || "Unable to generate AI copy variations.");
        return;
      }
      onVariationsGenerated(Array.isArray(json.variations) ? json.variations : []);
    } catch {
      onError("Network error while generating ad copy variations.");
    } finally {
      setIsGeneratingCopy(false);
    }
  };

  const applyVariation = (variation: CopyVariationOption) => {
    setPendingApplyVariation(null);
    setUserEditedCopy(false);
    const resolvedCta = supportedCtas.includes(variation.cta)
      ? variation.cta
      : supportedCtas[0];
    onApplyVariation(
      {
        primaryText: variation.primaryText,
        headline: variation.headline,
        cta: resolvedCta,
      },
      variation.angle
    );
  };

  const handleRequestUseVariation = (variation: CopyVariationOption) => {
    if (userEditedCopy) {
      setPendingApplyVariation(variation);
      return;
    }
    applyVariation(variation);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleGenerateCopyVariations()}
          disabled={isGeneratingCopy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#D9E2EF] bg-white hover:bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] transition-colors disabled:opacity-60"
        >
          {isGeneratingCopy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{isGeneratingCopy ? "Writing options..." : "Suggest other wording"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="adcopy-primary-text" className="text-sm font-semibold text-[#0B1A3E]">
              Main text
            </label>
            <span
              className={`text-[11px] font-medium ${
                value.primaryText.length > AD_COPY_LIMITS.primaryTextRecommendedMax
                  ? "text-[#B7791F]"
                  : "text-[#687184]"
              }`}
            >
              {value.primaryText.length} / {AD_COPY_LIMITS.primaryTextRecommendedMax} recommended
            </span>
          </div>
          <textarea
            id="adcopy-primary-text"
            rows={4}
            maxLength={AD_COPY_LIMITS.primaryTextHardMax}
            value={value.primaryText}
            onChange={(e) => {
              setUserEditedCopy(true);
              onChange({ ...value, primaryText: e.target.value });
            }}
            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:ring-2 focus:ring-[#0867E8]/20 focus:border-[#0867E8]"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="adcopy-headline" className="text-sm font-semibold text-[#0B1A3E]">
                Headline
              </label>
              <span
                className={`text-[11px] font-medium ${
                  value.headline.length > AD_COPY_LIMITS.headlineRecommendedMax
                    ? "text-[#B7791F]"
                    : "text-[#687184]"
                }`}
              >
                {value.headline.length} / {AD_COPY_LIMITS.headlineRecommendedMax}
              </span>
            </div>
            <input
              id="adcopy-headline"
              type="text"
              maxLength={AD_COPY_LIMITS.headlineHardMax}
              value={value.headline}
              onChange={(e) => {
                setUserEditedCopy(true);
                onChange({ ...value, headline: e.target.value });
              }}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm text-[#0B1A3E] focus:outline-none focus:ring-2 focus:ring-[#0867E8]/20 focus:border-[#0867E8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adcopy-cta" className="block text-sm font-semibold text-[#0B1A3E]">
              Button
            </label>
            <select
              id="adcopy-cta"
              value={value.cta}
              onChange={(e) => onChange({ ...value, cta: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm font-medium text-[#0B1A3E] focus:outline-none focus:ring-2 focus:ring-[#0867E8]/20 focus:border-[#0867E8]"
            >
              {supportedCtas.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {pendingApplyVariation && (
        <div className="rounded-[12px] border border-[#B7791F]/35 bg-[#FFF4D6] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-medium text-[#0B1A3E]">
            You changed the text yourself. Replace it with &ldquo;{pendingApplyVariation.angle}&rdquo;?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingApplyVariation(null)}
              className="px-3 py-1.5 rounded-[8px] border border-[#D9E2EF] bg-white text-xs font-semibold text-[#0B1A3E]"
            >
              Keep My Text
            </button>
            <button
              type="button"
              onClick={() => applyVariation(pendingApplyVariation)}
              className="px-3 py-1.5 rounded-[8px] bg-[#0867E8] text-white text-xs font-semibold"
            >
              Replace
            </button>
          </div>
        </div>
      )}

      {variations.length > 0 && (
        <div className="pt-4 border-t border-[#E3E8F2] space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#687184]">
            Other wording options
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {variations.map((variation) => (
              <div
                key={variation.id}
                className="rounded-[14px] border border-[#E3E8F2] bg-[#F5F6FC] p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#E9F2FF] text-[#0867E8] text-[11px] font-semibold">
                    {variation.angle}
                  </span>
                  <p className="text-xs font-bold text-[#0B1A3E]">{variation.headline}</p>
                  <p className="text-xs text-[#687184] leading-relaxed">{variation.primaryText}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E3E8F2]">
                  <span className="text-[11px] font-semibold text-[#0B1A3E]">
                    Button: {variation.cta}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRequestUseVariation(variation)}
                    className="text-xs font-semibold text-[#0867E8] hover:underline"
                  >
                    Use This
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
