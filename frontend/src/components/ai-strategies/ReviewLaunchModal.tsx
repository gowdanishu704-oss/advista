"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Rocket,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import type {
  PreLaunchValidationItem,
  WalletCheckSummary,
} from "@/lib/strategyReviewService";

interface ReviewLaunchModalProps {
  isOpen: boolean;
  strategyId: string;
  campaignTitle: string;
  objective: string;
  destination: string;
  walletCheck: WalletCheckSummary;
  blockingErrors: PreLaunchValidationItem[];
  warnings: PreLaunchValidationItem[];
  isDemoAccount: boolean;
  canLaunchDraftToBuilder: boolean;
  isSubmittingMeta: boolean;
  isPreparingDraft: boolean;
  submitError: string | null;
  onClose: () => void;
  onFixAction: (action: "edit_copy" | "edit_budget" | "add_funds") => void;
  onPrepareCampaignBuilderDraft: () => Promise<void>;
  onConfirmMetaSubmit: () => Promise<void>;
  /** Show the secondary "Open Draft in Campaign Builder" action (default true). */
  showBuilderOption?: boolean;
  /** Title shown at the top of the dialog. */
  title?: string;
}

export function ReviewLaunchModal({
  isOpen,
  campaignTitle,
  objective,
  destination,
  walletCheck,
  blockingErrors,
  warnings,
  isDemoAccount,
  canLaunchDraftToBuilder,
  isSubmittingMeta,
  isPreparingDraft,
  submitError,
  onClose,
  onFixAction,
  onPrepareCampaignBuilderDraft,
  onConfirmMetaSubmit,
  showBuilderOption = true,
  title = "Final Review & Campaign Launch",
}: ReviewLaunchModalProps) {
  const [confirmedReservation, setConfirmedReservation] = useState(false);

  if (!isOpen) return null;

  const canSubmitLive =
    blockingErrors.length === 0 && confirmedReservation;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081A3B]/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-confirm-modal-title"
    >
      <div className="bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_24px_60px_rgba(8,26,59,0.22)] w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-[#E3E8F2] flex items-center justify-between gap-3">
          <div>
            <h2
              id="launch-confirm-modal-title"
              className="font-display text-lg font-bold text-[#0B1A3E]"
            >
              {title}
            </h2>
            <p className="text-xs text-[#687184] mt-0.5">
              {campaignTitle} • {objective} • {destination}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close launch modal"
            className="p-2 rounded-[10px] border border-[#E3E8F2] text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 bg-[#F5F6FC]/60">
          {isDemoAccount && (
            <div className="rounded-[12px] border border-[#0867E8]/25 bg-[#E9F2FF] p-3.5 text-xs text-[#0B1A3E] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#0867E8] shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold text-[#0867E8]">Demo Mode Launch Simulation:</strong>{" "}
                Confirming will reserve{" "}
                <strong>₹{walletCheck.totalToReserveInr.toLocaleString("en-IN")}</strong>{" "}
                from your Demo Wallet and launch a persistent Demo Campaign locally (no real Meta Ads API request or real money movement occurs).
              </span>
            </div>
          )}

          {/* Wallet Reservation Commitment Box */}
          <div className="bg-white border border-[#E3E8F2] rounded-[16px] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B1A3E]">
              <Wallet className="w-4 h-4 text-[#0867E8]" />
              <span>Wallet Commitment Summary</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm pt-1">
              <span className="text-[#687184]">Available Wallet Balance</span>
              <span className="text-right font-semibold text-[#0B1A3E]">
                ₹{walletCheck.availableInr.toLocaleString("en-IN")}
              </span>
              <span className="text-[#687184]">Amount to Reserve</span>
              <span className="text-right font-bold text-[#0867E8]">
                ₹{walletCheck.totalToReserveInr.toLocaleString("en-IN")}
              </span>
              <span className="text-[#687184]">Projected Remaining Balance</span>
              <span className="text-right font-semibold text-[#0B1A3E]">
                ₹{walletCheck.projectedRemainingInr.toLocaleString("en-IN")}
              </span>
            </div>
            <p className="text-[11px] text-[#687184] pt-1 border-t border-[#E3E8F2]">
              Funds are held in your wallet only after you explicitly confirm submission below. Meta reviews all ads before delivery begins.
            </p>
          </div>

          {/* Pre-launch Blocking Validations */}
          {blockingErrors.length > 0 ? (
            <div className="bg-white border border-[#DC3545]/25 rounded-[16px] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#DC3545]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Resolve {blockingErrors.length} required check
                  {blockingErrors.length > 1 ? "s" : ""} before live Meta launch
                </span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {blockingErrors.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-[10px] border border-[#E3E8F2] bg-[#FDEBEC]/45 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0B1A3E]">
                        {item.label}
                      </p>
                      <p className="text-[#687184]">{item.message}</p>
                    </div>
                    {item.fixAction ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onFixAction(item.fixAction!);
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-[8px] bg-white border border-[#D9E2EF] font-semibold text-[#0867E8] hover:bg-[#E9F2FF]"
                      >
                        {item.fixLabel || "Fix"}
                      </button>
                    ) : item.fixHref ? (
                      <Link
                        href={item.fixHref}
                        className="shrink-0 px-2.5 py-1 rounded-[8px] bg-white border border-[#D9E2EF] font-semibold text-[#0867E8] hover:bg-[#E9F2FF]"
                      >
                        {item.fixLabel || "Fix"}
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[#E4F7EC] border border-[#16865C]/25 rounded-[14px] p-3.5 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#16865C]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>All required pre-launch checks passed.</span>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="bg-[#FFF4D6]/60 border border-[#B7791F]/25 rounded-[12px] p-3 text-xs text-[#0B1A3E] space-y-1">
              {warnings.map((w) => (
                <p key={w.key}>• {w.message}</p>
              ))}
            </div>
          )}

          {blockingErrors.length === 0 && (
            <label className="flex items-start gap-2.5 bg-white border border-[#E3E8F2] rounded-[12px] p-3.5 cursor-pointer text-xs text-[#0B1A3E]">
              <input
                type="checkbox"
                data-testid="confirm-launch-checkbox"
                checked={confirmedReservation}
                onChange={(e) => setConfirmedReservation(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0867E8]"
              />
              <span>
                I confirm reserving{" "}
                <strong className="font-bold">
                  ₹{walletCheck.totalToReserveInr.toLocaleString("en-IN")}
                </strong>{" "}
                from my {isDemoAccount ? "ADVISTA Demo Wallet" : "ADVISTA wallet"} and launching{" "}
                <strong className="font-semibold">{campaignTitle}</strong>{" "}
                {isDemoAccount ? "in local Demo Simulation Mode." : "to Meta for platform review."}
              </span>
            </label>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#DC3545]/25 bg-[#FDEBEC] px-3.5 py-2.5 text-xs font-medium text-[#DC3545]"
            >
              {submitError}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E3E8F2] bg-white flex flex-wrap items-center justify-between gap-3">
          {showBuilderOption ? (
          <button
            type="button"
            disabled={!canLaunchDraftToBuilder || isPreparingDraft || isSubmittingMeta}
            onClick={() => void onPrepareCampaignBuilderDraft()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#D9E2EF] bg-white hover:bg-[#F5F6FC] text-xs sm:text-sm font-semibold text-[#0B1A3E] disabled:opacity-50"
          >
            {isPreparingDraft ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
            ) : (
              <ExternalLink className="w-4 h-4 text-[#0867E8]" />
            )}
            <span>Open Draft in Campaign Builder</span>
          </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmittingMeta}
              className="px-4 py-2 rounded-[10px] border border-[#D9E2EF] bg-white hover:bg-[#F5F6FC] text-xs sm:text-sm font-semibold text-[#0B1A3E] disabled:opacity-50"
            >
              Cancel
            </button>
          )}

          <button
            type="button"
            disabled={!canSubmitLive || isSubmittingMeta}
            onClick={() => void onConfirmMetaSubmit()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#0867E8] hover:bg-[#0655C4] disabled:bg-[#9DB5DA] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            {isSubmittingMeta ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Rocket className="w-4 h-4" />
            )}
            <span>
              {isSubmittingMeta
                ? isDemoAccount
                  ? "Launching Demo Campaign..."
                  : "Submitting to Meta..."
                : isDemoAccount
                ? "Confirm & Launch Demo Campaign"
                : "Confirm & Submit to Meta"}
            </span>
          </button>
        </div>

        <div className="px-6 pb-3 bg-white flex items-center gap-1.5 text-[11px] text-[#687184]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0867E8]" />
          <span>Protected by idempotent reservation & Meta reconciliation safeguards.</span>
        </div>
      </div>
    </div>
  );
}
