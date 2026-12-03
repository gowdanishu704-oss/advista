"use client";

import React from "react";
import { X, Globe, ThumbsUp, MessageCircle, Share2 } from "lucide-react";
import type { CreativeAssetRecord, CreativeFormat } from "@/lib/strategiesStore";
import { formatToAspectRatio } from "@/lib/creativeStudioRules";

interface CreativePreviewModalProps {
  asset: CreativeAssetRecord | null;
  strategyTitle: string;
  format: CreativeFormat;
  placement: string;
  primaryText: string;
  headline: string;
  cta: string;
  onClose: () => void;
}

export function CreativePreviewModal({
  asset,
  strategyTitle,
  format,
  placement,
  primaryText,
  headline,
  cta,
  onClose,
}: CreativePreviewModalProps) {
  if (!asset) return null;

  const targetRatio = formatToAspectRatio(format);
  const ratioClass =
    targetRatio === "9:16"
      ? "aspect-[9/16] max-h-[420px]"
      : targetRatio === "4:5"
        ? "aspect-[4/5] max-h-[380px]"
        : "aspect-square max-h-[360px]";

  const isVertical = targetRatio === "9:16";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081A3B]/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="creative-preview-modal-title"
    >
      <div className="bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_24px_60px_rgba(8,26,59,0.22)] w-full max-w-lg overflow-y-auto flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3E8F2]">
          <div className="min-w-0">
            <h2
              id="creative-preview-modal-title"
              className="font-display text-base font-bold text-[#0B1A3E] truncate"
            >
              {asset.conceptNumberLabel} · {asset.conceptName}
            </h2>
            <p className="text-xs text-[#687184] mt-0.5 truncate">
              {placement} • {format}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creative preview"
            className="p-2 rounded-[10px] border border-[#E3E8F2] text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mock Meta Placement Frame */}
        <div className="p-5 overflow-y-auto bg-[#F5F6FC] space-y-4">
          {isVertical ? (
            <div className="mx-auto max-w-[270px] rounded-[14px] overflow-hidden border border-[#E3E8F2] bg-[#0D1B40] shadow-sm relative">
              <div className={`w-full mx-auto relative ${ratioClass}`}>
                {asset.imageUrl ? (
                  <img
                    src={asset.imageUrl}
                    alt={asset.conceptName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#B6C7E3]">
                    No image available
                  </div>
                )}
                <div className="absolute inset-x-0 top-0 p-3 bg-gradient-to-b from-[#081A3B]/75 to-transparent flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#0867E8] text-white text-xs font-bold flex items-center justify-center">
                    {strategyTitle.charAt(0).toUpperCase() || "A"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {strategyTitle}
                    </p>
                    <p className="text-[10px] text-white/80">Sponsored</p>
                  </div>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#081A3B]/90 via-[#081A3B]/60 to-transparent space-y-2">
                  <p className="text-[11px] text-white line-clamp-2">
                    {primaryText || "Your primary ad text appears here."}
                  </p>
                  <div className="w-full py-2 px-3 rounded-[10px] bg-white text-[#0B1A3E] text-xs font-semibold text-center">
                    {cta || "Learn More"}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E3E8F2] rounded-[16px] overflow-hidden shadow-sm">
              {/* Feed post header */}
              <div className="px-4 py-3 flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#E9F2FF] text-[#0867E8] font-bold text-sm flex items-center justify-center shrink-0">
                  {strategyTitle.charAt(0).toUpperCase() || "A"}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0B1A3E] truncate">
                    {strategyTitle}
                  </p>
                  <p className="text-[11px] text-[#687184] flex items-center gap-1">
                    <span>Sponsored</span>
                    <span>•</span>
                    <Globe className="w-3 h-3" />
                  </p>
                </div>
              </div>

              {/* Primary Text */}
              <div className="px-4 pb-3">
                <p className="text-[13px] leading-relaxed text-[#0B1A3E] whitespace-pre-line">
                  {primaryText || "Your primary ad text appears here."}
                </p>
              </div>

              {/* Creative Image */}
              <div className={`w-full bg-[#F5F6FC] mx-auto overflow-hidden ${ratioClass}`}>
                {asset.imageUrl ? (
                  <img
                    src={asset.imageUrl}
                    alt={asset.conceptName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#687184]">
                    No image available
                  </div>
                )}
              </div>

              {/* Headline + CTA Bar */}
              <div className="px-4 py-3 bg-[#F5F6FC] border-t border-[#E3E8F2] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-[#687184]">
                    Meta Ad
                  </p>
                  <p className="text-sm font-bold text-[#0B1A3E] truncate">
                    {headline || strategyTitle}
                  </p>
                </div>
                <span className="shrink-0 px-3.5 py-1.5 rounded-[8px] bg-[#0867E8] text-white text-xs font-semibold">
                  {cta || "Learn More"}
                </span>
              </div>

              {/* Social action row */}
              <div className="px-4 py-2.5 border-t border-[#E3E8F2] flex items-center justify-around text-xs text-[#687184]">
                <span className="inline-flex items-center gap-1.5">
                  <ThumbsUp className="w-3.5 h-3.5" /> Like
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5" /> Comment
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5" /> Share
                </span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-center text-[#687184]">
            Preview approximates {placement} framing ({format}) and may crop slightly across Meta devices.
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E3E8F2] flex items-center justify-end bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold transition-colors"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}
