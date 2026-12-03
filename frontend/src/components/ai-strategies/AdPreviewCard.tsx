"use client";

import React from "react";
import { Globe, Image as ImageIcon } from "lucide-react";

/**
 * Lightweight Facebook / Instagram feed-style preview of the selected ad,
 * used by AI Smart Campaigns Step 2 (preview) and Step 3 (review).
 */
export function AdPreviewCard({
  pageName,
  imageUrl,
  imageAlt,
  primaryText,
  headline,
  cta,
}: {
  pageName: string;
  imageUrl: string | null;
  imageAlt: string;
  primaryText: string;
  headline: string;
  cta: string;
}) {
  const initial = (pageName.trim().charAt(0) || "A").toUpperCase();

  return (
    <div className="bg-white border border-[#E3E8F2] rounded-[16px] overflow-hidden shadow-[0_6px_18px_rgba(8,26,59,0.05)] w-full max-w-[420px] mx-auto">
      <div className="flex items-center gap-2.5 px-3.5 pt-3.5">
        <div className="w-9 h-9 rounded-full bg-[#0867E8] text-white flex items-center justify-center text-sm font-bold shrink-0">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#0B1A3E] truncate">{pageName}</p>
          <p className="text-[11px] text-[#687184] flex items-center gap-1">
            Sponsored · <Globe className="w-3 h-3" />
          </p>
        </div>
      </div>

      <p className="px-3.5 py-2.5 text-[13px] text-[#0B1A3E] leading-relaxed whitespace-pre-line line-clamp-4">
        {primaryText || "Your ad text will appear here."}
      </p>

      <div className="aspect-square w-full bg-[#F5F6FC] border-y border-[#E3E8F2] flex items-center justify-center">
        {imageUrl ? (
          <img src={imageUrl} alt={imageAlt} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-2 text-[#687184]">
            <ImageIcon className="w-7 h-7" />
            <span className="text-xs">Choose an ad image</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-3.5 py-3 bg-[#F5F6FC]/70">
        <p className="text-sm font-semibold text-[#0B1A3E] leading-snug line-clamp-2 min-w-0">
          {headline || "Your headline"}
        </p>
        <span className="shrink-0 px-3 py-1.5 rounded-[8px] bg-[#E3E8F2] text-xs font-semibold text-[#0B1A3E]">
          {cta || "Learn More"}
        </span>
      </div>
    </div>
  );
}
