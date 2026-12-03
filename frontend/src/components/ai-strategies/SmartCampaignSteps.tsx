"use client";

import React from "react";
import Link from "next/link";
import { Check } from "lucide-react";

export type SmartCampaignStepNumber = 1 | 2 | 3;

const STEPS: Array<{ number: SmartCampaignStepNumber; label: string }> = [
  { number: 1, label: "Describe Your Campaign" },
  { number: 2, label: "AI Campaign Preview" },
  { number: 3, label: "Review & Launch" },
];

/**
 * Simple three-step progress indicator for the AI Smart Campaigns workflow.
 * Completed steps link back when a strategy id is available.
 */
export function SmartCampaignSteps({
  current,
  strategyId,
}: {
  current: SmartCampaignStepNumber;
  strategyId?: string;
}) {
  const hrefFor = (step: SmartCampaignStepNumber): string | null => {
    if (step === 1) return "/ai-strategies";
    if (!strategyId) return null;
    const base = `/ai-strategies/${encodeURIComponent(strategyId)}`;
    return step === 2 ? base : `${base}/review`;
  };

  return (
    <nav aria-label="Campaign creation progress">
      <ol className="flex items-center gap-2 sm:gap-3">
        {STEPS.map((step, idx) => {
          const isDone = step.number < current;
          const isCurrent = step.number === current;
          const href = isDone ? hrefFor(step.number) : null;

          const content = (
            <>
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  isDone
                    ? "bg-[#0867E8] text-white"
                    : isCurrent
                      ? "bg-[#0867E8] text-white ring-4 ring-[#0867E8]/15"
                      : "bg-white border border-[#D9E2EF] text-[#687184]"
                }`}
              >
                {isDone ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : step.number}
              </span>
              <span
                className={`text-xs sm:text-sm whitespace-nowrap ${
                  isCurrent
                    ? "font-bold text-[#0B1A3E]"
                    : isDone
                      ? "font-semibold text-[#0B1A3E]"
                      : "font-medium text-[#687184]"
                } ${isCurrent ? "" : "hidden sm:inline"}`}
              >
                {step.label}
              </span>
            </>
          );

          return (
            <li
              key={step.number}
              className="flex items-center gap-2 sm:gap-3 min-w-0"
              aria-current={isCurrent ? "step" : undefined}
            >
              {href ? (
                <Link
                  href={href}
                  className="flex items-center gap-2 rounded-full hover:opacity-80 transition-opacity"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex items-center gap-2">{content}</div>
              )}
              {idx < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-[2px] w-6 sm:w-12 rounded-full ${
                    isDone ? "bg-[#0867E8]" : "bg-[#D9E2EF]"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
