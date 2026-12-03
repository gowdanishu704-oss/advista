import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";

interface CreateCampaignCardProps {
  href?: string;
}

export function CreateCampaignCard({
  href = "/campaign-builder",
}: CreateCampaignCardProps) {
  return (
    <section
      aria-labelledby="create-campaign-heading"
      className="min-w-0 bg-[#0867E8] text-white rounded-[14px] p-5 overflow-hidden relative shadow-[0_12px_28px_rgba(8,103,232,0.28)] flex flex-col"
    >
      {/* Decorative Sparkles Watermark */}
      <Sparkles
        className="w-[150px] h-[150px] text-white opacity-[0.16] pointer-events-none absolute -top-5 -right-5"
        strokeWidth={1.1}
        aria-hidden="true"
      />

      {/* Icon Chip */}
      <div
        className="w-9 h-9 rounded-[10px] bg-white/[0.18] flex items-center justify-center relative z-10 shrink-0"
        aria-hidden="true"
      >
        <Sparkles className="w-5 h-5 text-white" strokeWidth={1.8} />
      </div>

      {/* Text */}
      <div className="relative z-10 mt-3">
        <h2
          id="create-campaign-heading"
          className="font-display text-[20px] font-bold tracking-[-0.02em] text-white leading-tight"
        >
          Create Campaign
        </h2>
        <p className="text-[14px] text-[#E9F2FF] mt-1">
          Start a new AI-powered ad
        </p>
      </div>

      {/* CTA Link-Button */}
      <div className="mt-auto pt-4 relative z-10">
        <Link
          href={href}
          className="h-10 inline-flex items-center gap-2 bg-white text-[#081A3B] font-semibold text-[14px] px-5 rounded-[10px] hover:bg-[#E9F2FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0867E8]"
        >
          <span>Create campaign</span>
          <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
