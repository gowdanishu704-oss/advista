"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import {
  AddFundsCheckoutModal,
  GatewayStatusInfo,
  PENDING_ORDER_STORAGE_KEY,
} from "@/components/wallet/AddFundsCheckoutModal";
import { useIsClientMounted, formatClientDate } from "@/lib/dateFormat";
import {
  Plus,
  ReceiptText,
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  Wallet as WalletIcon,
  X,
} from "lucide-react";

type WalletTransactionType =
  | "Credit"
  | "Ad Spend"
  | "Reserve"
  | "Reservation Release"
  | "Refund"
  | "Adjustment";

type WalletTransactionStatus =
  | "Completed"
  | "Active"
  | "Pending"
  | "Failed"
  | "Cancelled";

interface WalletTransactionItem {
  id: string;
  userId: string;
  campaignId?: string;
  campaignName?: string;
  date: string;
  description: string;
  type: WalletTransactionType;
  amountPaise: number;
  direction: "in" | "out" | "hold" | "release";
  status: WalletTransactionStatus;
}

interface WalletSummaryData {
  currency: "INR";
  availablePaise: number;
  reservedPaise: number;
  totalAdSpendPaise: number;
  totalAddedPaise: number;
  totalRefundsPaise: number;
  totalAdjustmentsNetPaise: number;
  otherLedgerNetPaise: number;
  totalPoolPaise: number;
  reconciled: boolean;
}

interface WalletOverviewResponse {
  success: boolean;
  isDemoMode?: boolean;
  summary: WalletSummaryData;
  recentTransactions: WalletTransactionItem[];
  totalTransactionsCount: number;
  limits: {
    currency: "INR";
    minTopUpPaise: number;
    maxTopUpPaise: number;
    quickAmountsPaise: number[];
  };
  paymentGateway: GatewayStatusInfo;
}

function formatPaiseINR(paise: number): string {
  const absPaise = Math.abs(paise);
  const rupees = absPaise / 100;
  const hasFraction = absPaise % 100 !== 0;
  const formatted = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });
  return `${paise < 0 ? "−" : ""}₹${formatted}`;
}

function formatSignedAmount(tx: WalletTransactionItem): string {
  const base = formatPaiseINR(tx.amountPaise);
  if (tx.direction === "in") return `+${base}`;
  if (tx.direction === "out") return `−${base}`;
  return base;
}

function computePercent(partPaise: number, totalPaise: number): string {
  if (totalPaise <= 0 || partPaise <= 0) return "0.00%";
  const pct = (partPaise / totalPaise) * 100;
  return `${pct.toFixed(2)}%`;
}

function computeWidthPercent(partPaise: number, totalPaise: number): number {
  if (totalPaise <= 0 || partPaise <= 0) return 0;
  return Math.max(0, Math.min(100, (partPaise / totalPaise) * 100));
}

const TYPE_BADGE_STYLES: Record<WalletTransactionType, string> = {
  Credit: "bg-[#E4F7EC] text-[#16865C]",
  "Ad Spend": "bg-[#FDEBEC] text-[#DC3545]",
  Reserve: "bg-[#E9F2FF] text-[#0867E8]",
  "Reservation Release": "bg-[#E0F2FE] text-[#0369A1]",
  Refund: "bg-[#E9F2FF] text-[#0867E8]",
  Adjustment: "bg-[#FEF3C7] text-[#92400E]",
};

const STATUS_BADGE_STYLES: Record<WalletTransactionStatus, string> = {
  Completed: "bg-[#E4F7EC] text-[#16865C]",
  Active: "bg-[#E9F2FF] text-[#0867E8]",
  Pending: "bg-[#FFF4D6] text-[#B7791F]",
  Failed: "bg-[#FDEBEC] text-[#DC3545]",
  Cancelled: "bg-[#EDEFF4] text-[#4B5565]",
};

export default function WalletOverviewPage() {
  const mounted = useIsClientMounted();
  const amountInputRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState<WalletOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Add Money to Wallet & Razorpay Checkout Modal state
  const [amountInput, setAmountInput] = useState("");
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [resumePendingOrder, setResumePendingOrder] = useState<{
    orderId: string;
    amountPaise: number;
  } | null>(null);
  const [paymentFeedback, setPaymentFeedback] = useState<{
    state: "success" | "pending" | "failed" | "cancelled" | "unavailable" | "error";
    title: string;
    message: string;
    missingIntegration?: string;
  } | null>(null);

  const fetchWallet = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await fetch("/api/v1/wallet", { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/login?redirect=/wallet");
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLoadError(json?.error?.message || "Failed to load wallet data.");
        return;
      }
      setData(json as WalletOverviewResponse);
    } catch {
      setLoadError("Network error while connecting to the wallet service.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const openAddFundsModal = useCallback((prefillAmount?: string) => {
    setPaymentFeedback(null);
    setResumePendingOrder(null);
    if (prefillAmount !== undefined) {
      setAmountInput(prefillAmount);
    }
    setIsCheckoutModalOpen(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchWallet();
      if (typeof window !== "undefined") {
        // Reconcile pending Razorpay top-up after browser refresh
        try {
          const pendingRaw = sessionStorage.getItem(PENDING_ORDER_STORAGE_KEY);
          if (pendingRaw) {
            const parsed = JSON.parse(pendingRaw);
            if (parsed?.orderId) {
              setResumePendingOrder({
                orderId: String(parsed.orderId),
                amountPaise: Number(parsed.amountPaise) || 0,
              });
              setIsCheckoutModalOpen(true);
              return;
            }
          }
        } catch {
          // Ignore storage errors
        }

        if (window.location.hash === "#add-funds") {
          openAddFundsModal();
        }
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchWallet, openAddFundsModal]);

  const handleQuickAmountSelect = (paise: number) => {
    const rupees = Math.round(paise / 100);
    setAmountInput(String(rupees));
    setPaymentFeedback(null);
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentFeedback(null);

    const limits = data?.limits;
    const minPaise = limits?.minTopUpPaise ?? 50000;
    const maxPaise = limits?.maxTopUpPaise ?? 50000000;

    const normalized = amountInput.replace(/,/g, "").trim();
    if (!normalized) {
      openAddFundsModal("");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
      setPaymentFeedback({
        state: "error",
        title: "Invalid amount",
        message: "Please enter a valid positive amount in INR (up to 2 decimal places).",
      });
      return;
    }

    const parsedRupees = Number(normalized);
    const amountPaise = Math.round(parsedRupees * 100);

    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      setPaymentFeedback({
        state: "error",
        title: "Invalid amount",
        message: "Amount must be greater than zero.",
      });
      return;
    }

    if (amountPaise < minPaise || amountPaise > maxPaise) {
      setPaymentFeedback({
        state: "error",
        title: "Amount outside allowed limits",
        message: `Top-up amount must be between ${formatPaiseINR(minPaise)} and ${formatPaiseINR(maxPaise)}.`,
      });
      return;
    }

    openAddFundsModal(normalized);
  };

  const summary = data?.summary;
  const recentTransactions = data?.recentTransactions || [];
  const limits = data?.limits;
  const gateway = data?.paymentGateway;

  const spentPctWidth = summary
    ? computeWidthPercent(summary.totalAdSpendPaise, summary.totalPoolPaise)
    : 0;
  const reservedPctWidth = summary
    ? computeWidthPercent(summary.reservedPaise, summary.totalPoolPaise)
    : 0;
  const availablePctWidth = summary
    ? computeWidthPercent(Math.max(0, summary.availablePaise), summary.totalPoolPaise)
    : 0;

  return (
    <AppShell>
      <main className="page-container flex-1 space-y-6">
        {/* ============================================================== */}
        {/* HEADER ROW                                                     */}
        {/* ============================================================== */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
              Wallet
            </h1>
            <p className="text-sm text-[#687184] mt-1">
              Manage advertising funds and campaign reservations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openAddFundsModal()}
              className="px-4 py-2.5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Funds</span>
            </button>

            <Link
              href="/wallet/transactions"
              className="px-4 py-2.5 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-sm font-semibold text-[#0B1A3E] inline-flex items-center gap-2 shadow-xs transition-colors"
            >
              <ReceiptText className="w-4 h-4 text-[#0B1A3E]" />
              <span>View Transactions</span>
            </Link>

            <NotificationBell />

            <div className="hidden lg:block">
              <UserProfileDropdown className="hidden lg:inline-block" />
            </div>
          </div>
        </header>

        {/* ============================================================== */}
        {/* NETWORK ERROR WITH RETRY                                       */}
        {/* ============================================================== */}
        {loadError && (
          <div
            role="alert"
            className="rounded-[14px] border border-red-200 bg-red-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-2.5 text-sm text-red-800">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchWallet()}
              className="px-4 py-2 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUMMARY CARDS (4 METRICS)                                      */}
        {/* ============================================================== */}
        {isLoading ? (
          <section
            aria-label="Loading wallet summary"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
          >
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] p-4 sm:p-5 animate-pulse space-y-3"
              >
                <div className="h-3.5 w-28 bg-[#E3E8F2] rounded" />
                <div className="h-8 w-36 bg-[#E3E8F2] rounded" />
              </div>
            ))}
          </section>
        ) : summary ? (
          <>
            {/* Empty / Insufficient Balance Notices */}
            {summary.totalAddedPaise === 0 && summary.availablePaise === 0 && (
              <div className="rounded-[14px] border border-[#E3E8F2] bg-[#E9F2FF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center shrink-0">
                    <WalletIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#0B1A3E]">
                      Your advertising wallet is currently empty
                    </p>
                    <p className="text-xs text-[#687184] mt-0.5">
                      Add funds to reserve budgets and launch campaigns in Campaign Builder.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openAddFundsModal()}
                  className="px-4 py-2 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  + Add Funds
                </button>
              </div>
            )}

            {summary.totalAddedPaise > 0 && summary.availablePaise <= 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>Insufficient available funds:</strong> All remaining funds are currently reserved for active campaigns. Top up your wallet before submitting new campaigns.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openAddFundsModal()}
                  className="font-semibold text-[#0867E8] hover:underline cursor-pointer shrink-0"
                >
                  Add Funds →
                </button>
              </div>
            )}

            <section
              aria-label="Wallet Summary Metrics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
            >
              {/* Card 1: Featured Navy Card (Available Balance) */}
              <div className="rounded-[14px] p-4 sm:p-5 text-white bg-[#0D1B40] shadow-[0_12px_28px_rgba(8,26,59,0.22)]">
                <p className="text-xs sm:text-sm font-medium text-[#B6C7E3]">
                  Available Balance
                </p>
                <p className="font-display text-[22px] sm:text-[28px] font-bold tracking-tight tabular-nums mt-1.5 text-white">
                  {formatPaiseINR(summary.availablePaise)}
                </p>
              </div>

              {/* Card 2: Reserved Funds */}
              <div className="rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
                <p className="text-xs sm:text-sm font-medium text-[#687184]">
                  Reserved Funds
                </p>
                <p className="font-display text-[22px] sm:text-[28px] font-bold text-[#0B1A3E] tracking-tight tabular-nums mt-1.5">
                  {formatPaiseINR(summary.reservedPaise)}
                </p>
              </div>

              {/* Card 3: Total Ad Spend */}
              <div className="rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
                <p className="text-xs sm:text-sm font-medium text-[#687184]">
                  Total Ad Spend
                </p>
                <p className="font-display text-[22px] sm:text-[28px] font-bold text-[#0B1A3E] tracking-tight tabular-nums mt-1.5">
                  {formatPaiseINR(summary.totalAdSpendPaise)}
                </p>
              </div>

              {/* Card 4: Total Added */}
              <div className="rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
                <p className="text-xs sm:text-sm font-medium text-[#687184]">
                  Total Added
                </p>
                <p className="font-display text-[22px] sm:text-[28px] font-bold text-[#0B1A3E] tracking-tight tabular-nums mt-1.5">
                  {formatPaiseINR(summary.totalAddedPaise)}
                </p>
              </div>
            </section>
          </>
        ) : null}

        {/* ============================================================== */}
        {/* MIDDLE ROW: WALLET ALLOCATION & ADD MONEY TO WALLET            */}
        {/* ============================================================== */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT: WALLET ALLOCATION (lg:col-span-7) */}
          <section
            aria-labelledby="wallet-allocation-heading"
            className="xl:col-span-7 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-5"
          >
            <div>
              <h2
                id="wallet-allocation-heading"
                className="text-lg font-bold text-[#0B1A3E]"
              >
                Wallet Allocation
              </h2>
              {isLoading ? (
                <div className="h-4 w-40 bg-[#E3E8F2] rounded mt-2 animate-pulse" />
              ) : summary ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-[#687184]">
                  <span>
                    Total Added:{" "}
                    <strong className="text-[#0B1A3E] font-bold">
                      {formatPaiseINR(summary.totalAddedPaise)}
                    </strong>
                  </span>
                  {summary.otherLedgerNetPaise !== 0 && (
                    <span className="text-xs">
                      (Net Refunds &amp; Adjustments:{" "}
                      {formatPaiseINR(summary.otherLedgerNetPaise)})
                    </span>
                  )}
                </div>
              ) : null}
            </div>

            {isLoading ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-14 w-full rounded-xl bg-[#E3E8F2]" />
                <div className="h-5 w-full rounded bg-[#E3E8F2]" />
                <div className="h-5 w-full rounded bg-[#E3E8F2]" />
                <div className="h-5 w-full rounded bg-[#E3E8F2]" />
              </div>
            ) : summary ? (
              <>
                {/* Proportional Segmented Bar */}
                {summary.totalPoolPaise > 0 ? (
                  <div
                    role="img"
                    aria-label={`Wallet allocation: Spent ${computePercent(
                      summary.totalAdSpendPaise,
                      summary.totalPoolPaise
                    )}, Reserved ${computePercent(
                      summary.reservedPaise,
                      summary.totalPoolPaise
                    )}, Available ${computePercent(
                      Math.max(0, summary.availablePaise),
                      summary.totalPoolPaise
                    )}`}
                    className="w-full h-14 rounded-xl overflow-hidden flex bg-[#E9F2FF] border border-[#E3E8F2]"
                  >
                    {spentPctWidth > 0 && (
                      <div
                        style={{ width: `${spentPctWidth}%` }}
                        className="bg-[#0867E8] text-white flex flex-col items-center justify-center px-2 overflow-hidden"
                      >
                        {spentPctWidth >= 14 && (
                          <>
                            <span className="text-xs sm:text-sm font-bold leading-tight truncate">
                              {formatPaiseINR(summary.totalAdSpendPaise)}
                            </span>
                            <span className="text-[11px] text-white/90 leading-tight">
                              ({computePercent(summary.totalAdSpendPaise, summary.totalPoolPaise)})
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {reservedPctWidth > 0 && (
                      <div
                        style={{ width: `${reservedPctWidth}%` }}
                        className="bg-[#60A5FA] text-white flex flex-col items-center justify-center px-2 overflow-hidden"
                      >
                        {reservedPctWidth >= 14 && (
                          <>
                            <span className="text-xs sm:text-sm font-bold leading-tight truncate">
                              {formatPaiseINR(summary.reservedPaise)}
                            </span>
                            <span className="text-[11px] text-white/95 leading-tight">
                              ({computePercent(summary.reservedPaise, summary.totalPoolPaise)})
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {availablePctWidth > 0 && (
                      <div
                        style={{ width: `${availablePctWidth}%` }}
                        className="bg-[#DBEAFE] text-[#0B1A3E] flex flex-col items-center justify-center px-2 overflow-hidden"
                      >
                        {availablePctWidth >= 14 && (
                          <>
                            <span className="text-xs sm:text-sm font-bold leading-tight truncate">
                              {formatPaiseINR(summary.availablePaise)}
                            </span>
                            <span className="text-[11px] text-[#687184] leading-tight">
                              ({computePercent(summary.availablePaise, summary.totalPoolPaise)})
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-14 rounded-xl border border-dashed border-[#E3E8F2] bg-[#E9F2FF] flex items-center justify-center text-xs text-[#687184]">
                    No wallet funds allocated yet
                  </div>
                )}

                {/* Legend */}
                <div className="divide-y divide-[#E3E8F2]/70 text-sm">
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-sm bg-[#0867E8] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#0B1A3E]">
                        Spent (Ad Spend)
                      </span>
                    </div>
                    <div className="tabular-nums text-right">
                      <strong className="font-bold text-[#0B1A3E]">
                        {formatPaiseINR(summary.totalAdSpendPaise)}
                      </strong>{" "}
                      <span className="text-xs text-[#687184]">
                        ({computePercent(summary.totalAdSpendPaise, summary.totalPoolPaise)})
                      </span>
                    </div>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-sm bg-[#60A5FA] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#0B1A3E]">
                        Reserved (Campaign Budget)
                      </span>
                    </div>
                    <div className="tabular-nums text-right">
                      <strong className="font-bold text-[#0B1A3E]">
                        {formatPaiseINR(summary.reservedPaise)}
                      </strong>{" "}
                      <span className="text-xs text-[#687184]">
                        ({computePercent(summary.reservedPaise, summary.totalPoolPaise)})
                      </span>
                    </div>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-sm bg-[#DBEAFE] border border-[#BFDBFE] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#0B1A3E]">
                        Available Balance
                      </span>
                    </div>
                    <div className="tabular-nums text-right">
                      <strong className="font-bold text-[#0B1A3E]">
                        {formatPaiseINR(summary.availablePaise)}
                      </strong>{" "}
                      <span className="text-xs text-[#687184]">
                        ({computePercent(Math.max(0, summary.availablePaise), summary.totalPoolPaise)})
                      </span>
                    </div>
                  </div>

                  {summary.otherLedgerNetPaise !== 0 && (
                    <div className="py-2.5 flex items-center justify-between gap-3 text-xs text-[#687184]">
                      <span>Refunds &amp; Ledger Adjustments</span>
                      <span className="font-semibold text-[#0B1A3E]">
                        {formatPaiseINR(summary.otherLedgerNetPaise)}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </section>

          {/* RIGHT: ADD MONEY TO WALLET (lg:col-span-5) */}
          <section
            aria-labelledby="add-money-heading"
            className="xl:col-span-5 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4"
          >
            <h2
              id="add-money-heading"
              className="text-lg font-bold text-[#0B1A3E]"
            >
              Add Money to Wallet
            </h2>

            {gateway && !gateway.gatewayConfigured && (
              <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] p-3 flex items-start gap-2.5 text-xs text-[#0B1A3E]">
                <Info className="w-4 h-4 text-[#0867E8] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Payment gateway unavailable in this environment
                  </p>
                  <p className="text-[#687184] mt-0.5">
                    Requires {gateway.missingIntegrations[0]} on the server before live top-ups can be confirmed.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleProceedToPayment} className="space-y-4">
              <div>
                <label
                  htmlFor="wallet-amount-input"
                  className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                >
                  Amount (₹)
                </label>
                <input
                  ref={amountInputRef}
                  id="wallet-amount-input"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    const sanitized = e.target.value.replace(/[^0-9.]/g, "");
                    setAmountInput(sanitized);
                    if (paymentFeedback) setPaymentFeedback(null);
                  }}
                  placeholder="Enter amount"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] placeholder-[#687184]/60 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                />
                {limits && (
                  <p className="text-[11px] text-[#687184] mt-1">
                    Min {formatPaiseINR(limits.minTopUpPaise)} &bull; Max{" "}
                    {formatPaiseINR(limits.maxTopUpPaise)}
                  </p>
                )}
              </div>

              {/* Quick Amount Buttons (₹1,000, ₹5,000, ₹10,000, ₹20,000) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(limits?.quickAmountsPaise || [100000, 500000, 1000000, 2000000]).map(
                  (paise) => {
                    const rupeesStr = String(Math.round(paise / 100));
                    const isSelected = amountInput === rupeesStr;
                    return (
                      <button
                        key={paise}
                        type="button"
                        onClick={() => handleQuickAmountSelect(paise)}
                        className={`h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#0867E8] bg-[#E9F2FF] text-[#0867E8]"
                            : "border-[#E3E8F2] bg-[#E9F2FF] hover:bg-[#E9F2FF] text-[#0867E8]"
                        }`}
                      >
                        +{formatPaiseINR(paise)}
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span>Proceed to Payment</span>
              </button>

              <p className="text-xs text-[#687184]">
                Funds are added only after payment confirmation.
              </p>

              {paymentFeedback && (
                <div
                  role={paymentFeedback.state === "success" ? "status" : "alert"}
                  className={`rounded-xl border p-3.5 text-xs space-y-1 relative ${
                    paymentFeedback.state === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : paymentFeedback.state === "pending"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : paymentFeedback.state === "unavailable"
                          ? "border-[#E3E8F2] bg-[#E9F2FF] text-[#0B1A3E]"
                          : "border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold">
                      {paymentFeedback.state === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : paymentFeedback.state === "pending" ? (
                        <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                      ) : paymentFeedback.state === "unavailable" ? (
                        <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      )}
                      <span>{paymentFeedback.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentFeedback(null)}
                      aria-label="Dismiss payment message"
                      className="opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p>{paymentFeedback.message}</p>
                  {paymentFeedback.missingIntegration && (
                    <p className="text-[11px] text-[#687184] pt-0.5">
                      Required integration: {paymentFeedback.missingIntegration}
                    </p>
                  )}
                </div>
              )}
            </form>
          </section>
        </div>

        {/* ============================================================== */}
        {/* RECENT WALLET ACTIVITY                                         */}
        {/* ============================================================== */}
        <section
          aria-labelledby="recent-wallet-activity-heading"
          className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] shadow-[0_4px_16px_rgba(13,27,64,0.04)] overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-[#E3E8F2] flex flex-wrap items-center justify-between gap-2">
            <h2
              id="recent-wallet-activity-heading"
              className="text-lg font-bold text-[#0B1A3E]"
            >
              Recent Wallet Activity
            </h2>

            <Link
              href="/wallet/transactions"
              className="text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline"
            >
              View all transactions
            </Link>
          </div>

          {isLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 bg-[#E9F2FF] rounded-lg" />
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#0B1A3E]">
                No wallet transactions yet
              </p>
              <p className="text-xs text-[#687184]">
                Top-ups, campaign budget reservations, and ad spend charges will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E3E8F2] bg-[#F5F6FC] text-[11px] font-bold uppercase tracking-wider text-[#687184]">
                    <th className="py-3.5 pl-6 pr-4">Date</th>
                    <th className="py-3.5 px-4">Description</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Amount</th>
                    <th className="py-3.5 pl-4 pr-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E8F2]/70 text-sm">
                  {recentTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#E9F2FF]/40 transition-colors"
                    >
                      <td className="py-4 pl-6 pr-4 text-[#687184] whitespace-nowrap">
                        {formatClientDate(tx.date, mounted)}
                      </td>

                      <td className="py-4 px-4 font-medium text-[#0B1A3E]">
                        {tx.description}
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            TYPE_BADGE_STYLES[tx.type]
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>

                      <td className="py-4 px-4 font-bold text-[#0B1A3E] tabular-nums whitespace-nowrap">
                        {formatSignedAmount(tx)}
                      </td>

                      <td className="py-4 pl-4 pr-6">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            STATUS_BADGE_STYLES[tx.status]
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <AddFundsCheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => {
          setIsCheckoutModalOpen(false);
          setResumePendingOrder(null);
        }}
        initialAmountInput={amountInput}
        minTopUpPaise={limits?.minTopUpPaise ?? 50000}
        maxTopUpPaise={limits?.maxTopUpPaise ?? 50000000}
        gateway={gateway || null}
        isDemoMode={Boolean(data?.isDemoMode)}
        onWalletUpdated={fetchWallet}
        resumePendingOrder={resumePendingOrder}
      />
    </AppShell>
  );
}
