"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Wallet,
  X,
} from "lucide-react";
import type { AiAdvisorRecommendation } from "@/lib/performanceAdvisorService";

interface RecommendationReviewModalProps {
  recommendation: AiAdvisorRecommendation | null;
  availableWalletInr: number;
  isDemoAccount: boolean;
  isApplying: boolean;
  applyError: string | null;
  onClose: () => void;
  onOpenAddFunds: (shortfallInr: number) => void;
  onConfirmApply: (options: { simulatedOnly: boolean }) => Promise<void>;
}

export function RecommendationReviewModal({
  recommendation,
  availableWalletInr,
  isDemoAccount,
  isApplying,
  applyError,
  onClose,
  onOpenAddFunds,
  onConfirmApply,
}: RecommendationReviewModalProps) {
  const [confirmed, setConfirmed] = useState(false);

  if (!recommendation) return null;

  const additionalInr = recommendation.estimatedAdditionalCommitmentInr || 0;
  const needsWalletFunds = additionalInr > 0;
  const insufficientBalance =
    needsWalletFunds && availableWalletInr < additionalInr;
  const shortfallInr = insufficientBalance
    ? Math.max(1, additionalInr - availableWalletInr)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081A3B]/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rec-review-modal-title"
    >
      <div className="bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_24px_60px_rgba(8,26,59,0.22)] w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-[#E3E8F2] flex items-center justify-between gap-3">
          <div>
            <h2
              id="rec-review-modal-title"
              className="font-display text-lg font-bold text-[#0B1A3E]"
            >
              Review AI Recommendation
            </h2>
            <p className="text-xs text-[#687184] mt-0.5">
              {recommendation.title} • Confidence: {recommendation.confidence}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recommendation modal"
            className="p-2 rounded-[10px] border border-[#E3E8F2] text-[#687184] hover:text-[#0B1A3E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 bg-[#F5F6FC]/60 text-xs sm:text-sm">
          {isDemoAccount && (
            <div className="rounded-[12px] border border-[#B7791F]/30 bg-[#FFF4D6] p-3 text-xs text-[#0B1A3E] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#B7791F] shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold">Demo Account:</strong> Live Meta modifications and wallet reservations are blocked. You can safely run a simulated preview below.
              </span>
            </div>
          )}

          {/* Current vs Proposed */}
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 space-y-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#687184]">
                Current Configuration
              </p>
              <p className="text-[#0B1A3E] font-medium mt-0.5">
                {recommendation.currentConfigSummary}
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#E3E8F2]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0867E8]">
                Proposed Change
              </p>
              <p className="text-[#0B1A3E] font-semibold mt-0.5">
                {recommendation.proposedConfigSummary}
              </p>
            </div>
          </div>

          {/* Evidence, Benefit, Risk */}
          <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 space-y-2">
            <p className="text-xs text-[#0B1A3E]">
              <strong className="font-semibold">Supporting Metrics:</strong>{" "}
              {recommendation.supportingEvidence}
            </p>
            <p className="text-xs text-[#687184]">
              <strong className="text-[#0B1A3E]">Reason:</strong>{" "}
              {recommendation.explanation}
            </p>
            <p className="text-xs text-[#16865C]">
              <strong className="font-semibold">Potential Impact:</strong>{" "}
              {recommendation.expectedBenefit}
            </p>
            <p className="text-xs text-[#B7791F]">
              <strong className="font-semibold">Considerations & Risks:</strong>{" "}
              {recommendation.potentialRisks}
            </p>
          </div>

          {/* Wallet Impact if budget increase */}
          {needsWalletFunds && (
            <div className="bg-white border border-[#E3E8F2] rounded-[14px] p-4 space-y-2">
              <div className="flex items-center gap-2 font-bold text-[#0B1A3E]">
                <Wallet className="w-4 h-4 text-[#0867E8]" />
                <span>Additional Wallet Commitment Required</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <span className="text-[#687184]">Available Wallet Balance</span>
                <span className="text-right font-semibold text-[#0B1A3E]">
                  ₹{availableWalletInr.toLocaleString("en-IN")}
                </span>
                <span className="text-[#687184]">Additional Reserve Needed</span>
                <span className="text-right font-bold text-[#0867E8]">
                  ₹{additionalInr.toLocaleString("en-IN")}
                </span>
              </div>

              {insufficientBalance && !isDemoAccount && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#DC3545]">
                  <span>
                    Shortfall: ₹{shortfallInr.toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenAddFunds(shortfallInr)}
                    className="px-3 py-1 rounded-[8px] bg-[#0867E8] text-white font-semibold"
                  >
                    Add Funds
                  </button>
                </div>
              )}
            </div>
          )}

          {!isDemoAccount && (
            <label className="flex items-start gap-2.5 bg-white border border-[#E3E8F2] rounded-[12px] p-3 cursor-pointer text-xs text-[#0B1A3E]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0867E8]"
              />
              <span>
                I confirm applying this change to the strategy
                {needsWalletFunds
                  ? ` and reserving an additional ₹${additionalInr.toLocaleString("en-IN")} from my wallet.`
                  : "."}
              </span>
            </label>
          )}

          {applyError && (
            <div className="rounded-[12px] border border-[#DC3545]/25 bg-[#FDEBEC] px-3 py-2 text-xs font-medium text-[#DC3545] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{applyError}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E3E8F2] bg-white flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] border border-[#D9E2EF] bg-white text-xs sm:text-sm font-semibold text-[#687184]"
          >
            Cancel
          </button>

          {isDemoAccount ? (
            <button
              type="button"
              disabled={isApplying}
              onClick={() => void onConfirmApply({ simulatedOnly: true })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
            >
              {isApplying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Run Simulated Preview</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!confirmed || insufficientBalance || isApplying}
              onClick={() => void onConfirmApply({ simulatedOnly: false })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] text-white text-xs sm:text-sm font-semibold"
            >
              {isApplying && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Confirm & Apply Change</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
