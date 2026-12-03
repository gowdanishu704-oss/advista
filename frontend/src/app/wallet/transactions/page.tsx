"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import {
  useIsClientMounted,
  formatClientDate,
  formatClientDateTime,
} from "@/lib/dateFormat";
import {
  Download,
  Plus,
  Search,
  ChevronDown,
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  RefreshCw,
  Info,
  X,
  FileText,
  RotateCcw,
  Loader2,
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
  | "Reversed"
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
  providerOrderId?: string;
  providerPaymentId?: string;
  paymentMethod?: string;
  receiptNumber?: string;
  hasReceipt?: boolean;
  paymentReference?: string;
}

interface WalletSummaryData {
  currency: "INR";
  availablePaise: number;
  reservedPaise: number;
  totalAdSpendPaise: number;
  totalAddedPaise: number;
  reconciled: boolean;
}

interface TransactionsResponse {
  success: boolean;
  summary: WalletSummaryData;
  transactions: WalletTransactionItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalFiltered: number;
    totalPages: number;
  };
}

interface AuthorizedReceiptData {
  receiptNumber: string;
  transactionId: string;
  issuedAt: string;
  amountPaise: number;
  amountFormatted: string;
  currency: "INR";
  status: WalletTransactionStatus;
  description: string;
  paymentReference: string;
  providerOrderId: string;
  paymentMethod: string;
  accountHolderName: string;
  accountHolderEmail: string;
}

interface ActiveFilters {
  search: string;
  type: string;
  status: string;
  dateRange: string;
  startDate: string;
  endDate: string;
}

const DEFAULT_FILTERS: ActiveFilters = {
  search: "",
  type: "all",
  status: "all",
  dateRange: "30d",
  startDate: "",
  endDate: "",
};

function formatPaiseINR(paise: number): string {
  const absPaise = Math.abs(paise);
  const rupees = absPaise / 100;
  const hasFraction = absPaise % 100 !== 0;
  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`;
}

function formatSignedAmount(tx: WalletTransactionItem): string {
  const base = formatPaiseINR(tx.amountPaise);
  if (tx.direction === "in" || tx.direction === "release") return `+${base}`;
  if (tx.direction === "out") return `−${base}`;
  return base;
}

function displayTypeLabel(type: WalletTransactionType): string {
  if (type === "Reservation Release") return "Release";
  return type;
}

const TYPE_BADGE_STYLES: Record<WalletTransactionType, string> = {
  Credit: "bg-[#F1F5F9] text-[#0B1A3E] border border-[#E3E8F2]",
  "Ad Spend": "bg-[#FDEBEC]/80 text-[#991B1B] border border-red-200/70",
  Reserve: "bg-[#E9F2FF] text-[#0867E8] border border-[#C9DCF9]",
  "Reservation Release": "bg-[#E0F2FE] text-[#0369A1] border border-sky-200",
  Refund: "bg-[#E9F2FF] text-[#0867E8] border border-violet-200",
  Adjustment: "bg-[#FEF3C7] text-[#92400E] border border-amber-200",
};

const STATUS_BADGE_STYLES: Record<WalletTransactionStatus, string> = {
  Completed: "bg-[#E4F7EC] text-[#16865C]",
  Active: "bg-[#E9F2FF] text-[#0867E8]",
  Pending: "bg-[#FFF4D6] text-[#B7791F]",
  Failed: "bg-[#FDEBEC] text-[#DC3545]",
  Reversed: "bg-[#EDEFF4] text-[#4B5565]",
  Cancelled: "bg-[#EDEFF4] text-[#4B5565]",
};

function StatusIcon({ status }: { status: WalletTransactionStatus }) {
  if (status === "Completed") return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
  if (status === "Active" || status === "Pending") return <Clock className="w-3.5 h-3.5 shrink-0" />;
  if (status === "Failed") return <XCircle className="w-3.5 h-3.5 shrink-0" />;
  return <RotateCcw className="w-3.5 h-3.5 shrink-0" />;
}

export default function WalletTransactionsPage() {
  const mounted = useIsClientMounted();

  // Draft controls vs applied filters (Apply Filters submits and resets page to 1)
  const [draftFilters, setDraftFilters] = useState<ActiveFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<ActiveFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<TransactionsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<{
    type: "error" | "info";
    message: string;
  } | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [selectedTx, setSelectedTx] = useState<WalletTransactionItem | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<AuthorizedReceiptData | null>(null);

  const buildFilterParams = useCallback((f: ActiveFilters, targetPage?: number) => {
    const params = new URLSearchParams({
      type: f.type,
      status: f.status,
      search: f.search.trim(),
      dateRange: f.dateRange,
    });
    if (f.dateRange === "custom") {
      if (f.startDate) params.set("startDate", f.startDate);
      if (f.endDate) params.set("endDate", f.endDate);
    }
    if (typeof targetPage === "number") {
      params.set("page", String(targetPage));
      params.set("pageSize", "5");
    }
    return params;
  }, []);

  const fetchTransactions = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const params = buildFilterParams(appliedFilters, page);
      const res = await fetch(`/api/v1/wallet/transactions?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.replace("/login?redirect=/wallet/transactions");
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setErrorMessage(json?.error?.message || "Failed to load transaction history.");
        return;
      }
      setData(json as TransactionsResponse);
    } catch {
      setErrorMessage("Network error while connecting to the wallet ledger.");
    } finally {
      setIsLoading(false);
    }
  }, [appliedFilters, page, buildFilterParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchTransactions();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchTransactions]);

  // Escape closes details or receipt modal cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedTx(null);
        setActiveReceipt(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setActionAlert(null);

    if (
      draftFilters.dateRange === "custom" &&
      draftFilters.startDate &&
      draftFilters.endDate &&
      draftFilters.startDate > draftFilters.endDate
    ) {
      setActionAlert({
        type: "error",
        message: "Custom start date cannot be later than end date.",
      });
      return;
    }

    setPage(1);
    setAppliedFilters({ ...draftFilters });
  };

  const handleClearFilters = () => {
    setActionAlert(null);
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const handleExportCsv = async () => {
    setActionAlert(null);
    setIsExporting(true);
    try {
      const params = buildFilterParams(appliedFilters);
      const res = await fetch(`/api/v1/wallet/transactions/export?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.replace("/login?redirect=/wallet/transactions");
        return;
      }
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setActionAlert({
          type: "error",
          message:
            json?.error?.message || "Failed to export CSV. Please retry in a moment.",
        });
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      const disposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/);
      anchor.download =
        filenameMatch?.[1] || `advista-wallet-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setActionAlert({
        type: "error",
        message: "Unable to download CSV export due to a network error.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenReceipt = async (txId: string) => {
    setActionAlert(null);
    setLoadingReceiptId(txId);
    try {
      const res = await fetch(
        `/api/v1/wallet/transactions/${encodeURIComponent(txId)}/receipt`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        window.location.replace("/login?redirect=/wallet/transactions");
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.receipt) {
        setActionAlert({
          type: "error",
          message:
            json?.error?.message ||
            "Receipt is unavailable for this transaction.",
        });
        return;
      }
      setActiveReceipt(json.receipt as AuthorizedReceiptData);
    } catch {
      setActionAlert({
        type: "error",
        message: "Failed to retrieve authorized receipt from server.",
      });
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const summary = data?.summary;
  const transactions = data?.transactions || [];
  const pagination = data?.pagination || {
    page: 1,
    pageSize: 5,
    totalFiltered: 0,
    totalPages: 1,
  };

  const hasNonDefaultFilters =
    appliedFilters.search.trim() !== "" ||
    appliedFilters.type !== "all" ||
    appliedFilters.status !== "all" ||
    appliedFilters.dateRange !== "30d" ||
    draftFilters.search.trim() !== "" ||
    draftFilters.type !== "all" ||
    draftFilters.status !== "all" ||
    draftFilters.dateRange !== "30d";

  const startIndex =
    pagination.totalFiltered === 0
      ? 0
      : (pagination.page - 1) * pagination.pageSize + 1;
  const endIndex = Math.min(
    pagination.page * pagination.pageSize,
    pagination.totalFiltered
  );

  const pageNumbers = Array.from(
    { length: pagination.totalPages },
    (_, idx) => idx + 1
  );

  return (
    <AppShell>
      <main className="page-container flex-1 space-y-6">
        {/* ============================================================== */}
        {/* BREADCRUMB & HEADER                                            */}
        {/* ============================================================== */}
        <header className="space-y-2">
          <nav aria-label="Breadcrumb" className="text-xs sm:text-sm font-medium flex items-center gap-1.5">
            <Link
              href="/wallet"
              className="text-[#0867E8] hover:underline font-semibold"
            >
              Wallet
            </Link>
            <span className="text-[#687184]">/</span>
            <span className="text-[#0B1A3E] font-semibold">Transactions</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
                Transaction History
              </h1>
              <p className="text-sm text-[#687184] mt-1">
                Track every wallet credit, campaign reservation, and advertising charge
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={isExporting || isLoading}
                className="px-4 py-2.5 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] disabled:opacity-50 text-sm font-semibold text-[#0B1A3E] inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                {isExporting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
                ) : (
                  <Download className="w-4 h-4 text-[#0B1A3E]" />
                )}
                <span>Export CSV</span>
              </button>

              <Link
                href="/wallet#add-funds"
                className="px-4 py-2.5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Funds</span>
              </Link>

              <NotificationBell />

              <div className="hidden lg:block">
                <UserProfileDropdown className="hidden lg:inline-block" />
              </div>
            </div>
          </div>
        </header>

        {/* ============================================================== */}
        {/* ACTION / NETWORK ERROR ALERTS                                  */}
        {/* ============================================================== */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-[14px] border border-red-200 bg-red-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-2.5 text-sm text-red-800">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchTransactions()}
              className="px-4 py-2 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {actionAlert && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{actionAlert.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionAlert(null)}
              aria-label="Dismiss alert"
              className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUMMARY CARDS (Total Credits / Total Ad Spend / Reserved)      */}
        {/* ============================================================== */}
        {isLoading && !summary ? (
          <section
            aria-label="Loading transaction summary"
            className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4"
          >
            {[0, 1, 2].map((idx) => (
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
          <section
            aria-label="Wallet Ledger Summary"
            className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4"
          >
            <div className="col-span-2 lg:col-span-1 rounded-[14px] bg-[#0D1B40] text-white p-4 sm:p-5 shadow-[0_12px_28px_rgba(8,26,59,0.22)]">
              <p className="text-xs sm:text-sm font-medium text-[#B6C7E3]">
                Total Credits
              </p>
              <p className="font-display text-[22px] sm:text-[28px] font-bold text-white tracking-tight tabular-nums mt-1.5">
                {formatPaiseINR(summary.totalAddedPaise)}
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <p className="text-xs sm:text-sm font-medium text-[#687184]">
                Total Ad Spend
              </p>
              <p className="font-display text-[22px] sm:text-[28px] font-bold text-[#0B1A3E] tracking-tight tabular-nums mt-1.5">
                {formatPaiseINR(summary.totalAdSpendPaise)}
              </p>
            </div>

            <div className="sm:col-span-2 lg:col-span-1 rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <p className="text-xs sm:text-sm font-medium text-[#687184]">
                Currently Reserved
              </p>
              <p className="font-display text-[22px] sm:text-[28px] font-bold text-[#0B1A3E] tracking-tight tabular-nums mt-1.5">
                {formatPaiseINR(summary.reservedPaise)}
              </p>
            </div>
          </section>
        ) : null}

        {/* ============================================================== */}
        {/* MAIN CARD: FILTERS + TABLE + MOBILE CARDS + PAGINATION         */}
        {/* ============================================================== */}
        <section className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] shadow-[0_4px_16px_rgba(13,27,64,0.04)] overflow-hidden">
          {/* FILTER BAR */}
          <form
            onSubmit={handleApplyFilters}
            className="p-4 sm:p-5 border-b border-[#E3E8F2] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex xl:items-center gap-3">
              {/* Search */}
              <div className="relative sm:col-span-2 xl:flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#687184] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={draftFilters.search}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({ ...prev, search: e.target.value }))
                  }
                  placeholder="Search transactions"
                  aria-label="Search transactions by ID, description, or campaign"
                  className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] placeholder-[#687184]/70 focus:outline-none focus:border-[#0867E8]"
                />
                {draftFilters.search && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({ ...prev, search: "" }))
                    }
                    aria-label="Clear search input"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687184] hover:text-[#0B1A3E] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Type */}
              <div className="relative xl:w-44">
                <select
                  value={draftFilters.type}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({ ...prev, type: e.target.value }))
                  }
                  aria-label="Filter by transaction type"
                  className="w-full h-11 appearance-none pl-3.5 pr-9 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] cursor-pointer"
                >
                  <option value="all">All types</option>
                  <option value="Credit">Credit</option>
                  <option value="Ad Spend">Ad Spend</option>
                  <option value="Reserve">Reserve</option>
                  <option value="Release">Release</option>
                  <option value="Refund">Refund</option>
                  <option value="Adjustment">Adjustment</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Status */}
              <div className="relative xl:w-40">
                <select
                  value={draftFilters.status}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({ ...prev, status: e.target.value }))
                  }
                  aria-label="Filter by transaction status"
                  className="w-full h-11 appearance-none pl-3.5 pr-9 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] cursor-pointer"
                >
                  <option value="all">All statuses</option>
                  <option value="Completed">Completed</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                  <option value="Active">Active</option>
                  <option value="Reversed">Reversed</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Date range */}
              <div className="relative xl:w-44">
                <Calendar className="w-4 h-4 text-[#687184] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={draftFilters.dateRange}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({ ...prev, dateRange: e.target.value }))
                  }
                  aria-label="Filter by date range"
                  className="w-full h-11 appearance-none pl-9 pr-9 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] cursor-pointer"
                >
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="custom">Custom</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Apply & Clear buttons */}
              <div className="flex items-center gap-2 sm:col-span-2 xl:col-span-1">
                <button
                  type="submit"
                  className="flex-1 xl:flex-initial h-11 px-5 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Apply Filters
                </button>

                {hasNonDefaultFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="h-11 px-3.5 rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] hover:bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] cursor-pointer whitespace-nowrap"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {draftFilters.dateRange === "custom" && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="custom-start-date"
                    className="text-xs font-semibold text-[#687184] whitespace-nowrap"
                  >
                    From:
                  </label>
                  <input
                    id="custom-start-date"
                    type="date"
                    value={draftFilters.startDate}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                    className="h-10 px-3 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="custom-end-date"
                    className="text-xs font-semibold text-[#687184] whitespace-nowrap"
                  >
                    To:
                  </label>
                  <input
                    id="custom-end-date"
                    type="date"
                    value={draftFilters.endDate}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        endDate: e.target.value,
                      }))
                    }
                    className="h-10 px-3 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                  />
                </div>
              </div>
            )}
          </form>

          {/* LOADING SKELETON */}
          {isLoading ? (
            <div className="p-6 space-y-3 animate-pulse" aria-label="Loading transactions table">
              {[0, 1, 2, 3, 4].map((rowIdx) => (
                <div
                  key={rowIdx}
                  className="h-14 rounded-xl bg-[#E9F2FF] border border-[#E3E8F2]/60"
                />
              ))}
            </div>
          ) : errorMessage ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#0B1A3E]">
                Unable to display ledger entries
              </p>
              <p className="text-xs text-[#687184]">
                Use Retry above to reconnect to the wallet ledger service.
              </p>
            </div>
          ) : transactions.length === 0 ? (
            /* EMPTY / NO MATCHING RESULTS */
            <div className="p-10 sm:p-14 text-center space-y-3">
              <p className="text-base font-bold text-[#0B1A3E]">
                {hasNonDefaultFilters ||
                (summary &&
                  (summary.totalAddedPaise > 0 ||
                    summary.totalAdSpendPaise > 0 ||
                    summary.reservedPaise > 0))
                  ? "No matching transactions found"
                  : "No wallet transactions yet"}
              </p>
              <p className="text-sm text-[#687184] max-w-md mx-auto">
                {hasNonDefaultFilters
                  ? "Try adjusting your search query, transaction type, status, or date range filters."
                  : "Your ledger history will record verified top-ups, campaign budget reservations, releases, and ad spend charges here."}
              </p>
              <div className="pt-1 flex justify-center gap-3">
                {hasNonDefaultFilters ? (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="px-4 py-2 rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] hover:bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] cursor-pointer"
                  >
                    Clear Filters
                  </button>
                ) : (
                  <Link
                    href="/wallet#add-funds"
                    className="px-4 py-2 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Funds</span>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* DESKTOP / TABLET TABLE VIEW */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[760px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E3E8F2] bg-[#F5F6FC] text-[11px] font-bold uppercase tracking-wider text-[#687184]">
                      <th className="py-3.5 pl-6 pr-4">Date</th>
                      <th className="py-3.5 px-4">Transaction</th>
                      <th className="py-3.5 px-4">Type</th>
                      <th className="py-3.5 px-4">Amount</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 pl-4 pr-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8F2]/70 text-sm">
                    {transactions.map((tx) => (
                      <tr
                        key={tx.id}
                        className="hover:bg-[#E9F2FF]/50 transition-colors"
                      >
                        <td className="py-4 pl-6 pr-4 text-[#0B1A3E] whitespace-nowrap text-xs sm:text-sm">
                          {formatClientDate(tx.date, mounted)}
                        </td>
                        <td className="py-4 px-4">
                          <div className="font-semibold text-[#0B1A3E]">
                            {tx.description}
                          </div>
                          <div className="text-xs font-mono text-[#0867E8] mt-0.5">
                            {tx.id}
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                              TYPE_BADGE_STYLES[tx.type]
                            }`}
                          >
                            {displayTypeLabel(tx.type)}
                          </span>
                        </td>
                        <td className="py-4 px-4 font-bold text-[#0B1A3E] tabular-nums whitespace-nowrap">
                          {formatSignedAmount(tx)}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                              STATUS_BADGE_STYLES[tx.status]
                            }`}
                          >
                            <StatusIcon status={tx.status} />
                            <span>{tx.status}</span>
                          </span>
                        </td>
                        <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-3">
                            {tx.hasReceipt && (
                              <button
                                type="button"
                                onClick={() => void handleOpenReceipt(tx.id)}
                                disabled={loadingReceiptId === tx.id}
                                className="text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {loadingReceiptId === tx.id && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                <span>Receipt</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedTx(tx)}
                              className="text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline cursor-pointer"
                            >
                              View
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARD LIST VIEW (< md) */}
              <div className="md:hidden divide-y divide-[#E3E8F2]">
                {transactions.map((tx) => (
                  <div key={tx.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#687184]">
                          {formatClientDate(tx.date, mounted)}
                        </p>
                        <p className="text-sm font-semibold text-[#0B1A3E] mt-0.5">
                          {tx.description}
                        </p>
                        <p className="text-xs font-mono text-[#0867E8] mt-0.5 break-all">
                          {tx.id}
                        </p>
                      </div>
                      <span className="text-base font-bold text-[#0B1A3E] tabular-nums shrink-0">
                        {formatSignedAmount(tx)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            TYPE_BADGE_STYLES[tx.type]
                          }`}
                        >
                          {displayTypeLabel(tx.type)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            STATUS_BADGE_STYLES[tx.status]
                          }`}
                        >
                          <StatusIcon status={tx.status} />
                          <span>{tx.status}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {tx.hasReceipt && (
                          <button
                            type="button"
                            onClick={() => void handleOpenReceipt(tx.id)}
                            disabled={loadingReceiptId === tx.id}
                            className="px-3 py-1.5 rounded-lg border border-[#E3E8F2] bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] cursor-pointer"
                          >
                            {loadingReceiptId === tx.id ? "Loading..." : "Receipt"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedTx(tx)}
                          className="px-3 py-1.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-xs font-semibold text-[#0867E8] cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* PAGINATION */}
              <div className="px-4 sm:px-6 py-4 border-t border-[#E3E8F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#687184]">
                <span>
                  Showing {startIndex}–{endIndex} of {pagination.totalFiltered}{" "}
                  {pagination.totalFiltered === 1 ? "transaction" : "transactions"}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0B1A3E] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Previous
                  </button>

                  {pageNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      aria-current={num === pagination.page ? "page" : undefined}
                      className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        num === pagination.page
                          ? "bg-[#0867E8] text-white"
                          : "border border-[#E3E8F2] bg-[#FFFFFF] text-[#0B1A3E] hover:bg-[#E9F2FF]"
                      }`}
                    >
                      {num}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0B1A3E] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ============================================================== */}
        {/* RECONCILIATION INFO FOOTER                                     */}
        {/* ============================================================== */}
        <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#0B1A3E]">
          <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
          <span>
            Wallet balances are updated after verified payment and platform spend reconciliation.
          </span>
        </div>

        {/* ============================================================== */}
        {/* TRANSACTION DETAILS MODAL                                      */}
        {/* ============================================================== */}
        {selectedTx && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-details-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1B40]/50 backdrop-blur-[1px]"
            onClick={() => setSelectedTx(null)}
          >
            <div
              className="w-full max-w-lg rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] shadow-xl overflow-hidden max-h-[calc(100dvh-2rem)] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-[#E3E8F2] flex items-center justify-between gap-3">
                <div>
                  <h2
                    id="tx-details-title"
                    className="text-lg font-bold text-[#0B1A3E]"
                  >
                    Transaction Details
                  </h2>
                  <p className="text-xs font-mono text-[#0867E8] mt-0.5">
                    {selectedTx.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  aria-label="Close transaction details"
                  className="p-2 rounded-lg text-[#687184] hover:bg-[#E9F2FF] hover:text-[#0B1A3E] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#687184]">Amount (INR)</p>
                    <p className="text-2xl font-bold text-[#0B1A3E] tabular-nums mt-0.5">
                      {formatSignedAmount(selectedTx)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      STATUS_BADGE_STYLES[selectedTx.status]
                    }`}
                  >
                    <StatusIcon status={selectedTx.status} />
                    <span>{selectedTx.status}</span>
                  </span>
                </div>

                <dl className="divide-y divide-[#E3E8F2]/70 text-sm">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#687184]">Transaction ID</dt>
                    <dd className="font-mono text-xs text-[#0B1A3E] font-semibold text-right break-all">
                      {selectedTx.id}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#687184]">Date &amp; Time</dt>
                    <dd className="text-[#0B1A3E] font-medium text-right">
                      {formatClientDateTime(selectedTx.date, mounted)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#687184]">Type</dt>
                    <dd>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                          TYPE_BADGE_STYLES[selectedTx.type]
                        }`}
                      >
                        {displayTypeLabel(selectedTx.type)}
                      </span>
                    </dd>
                  </div>
                  {selectedTx.campaignName && (
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-[#687184]">Related Campaign</dt>
                      <dd className="text-[#0B1A3E] font-semibold text-right">
                        {selectedTx.campaignName}
                        {selectedTx.campaignId ? ` (${selectedTx.campaignId})` : ""}
                      </dd>
                    </div>
                  )}
                  {(selectedTx.paymentReference || selectedTx.providerOrderId) && (
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-[#687184]">Payment Reference</dt>
                      <dd className="font-mono text-xs text-[#0B1A3E] font-semibold text-right break-all">
                        {selectedTx.paymentReference || selectedTx.providerOrderId}
                      </dd>
                    </div>
                  )}
                  <div className="py-2.5 flex flex-col gap-1">
                    <dt className="text-[#687184]">Description</dt>
                    <dd className="text-[#0B1A3E] font-medium">
                      {selectedTx.description}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-6 py-4 bg-[#E9F2FF]/60 border-t border-[#E3E8F2] flex items-center justify-end gap-3">
                {selectedTx.hasReceipt && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = selectedTx.id;
                      setSelectedTx(null);
                      void handleOpenReceipt(id);
                    }}
                    className="px-4 py-2 rounded-xl border border-[#0867E8] text-xs font-semibold text-[#0867E8] hover:bg-[#E9F2FF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Receipt</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="px-4 py-2 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* AUTHORIZED RECEIPT PREVIEW MODAL                               */}
        {/* ============================================================== */}
        {activeReceipt && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1B40]/50 backdrop-blur-[1px]"
            onClick={() => setActiveReceipt(null)}
          >
            <div
              className="w-full max-w-lg rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] shadow-xl overflow-hidden max-h-[calc(100dvh-2rem)] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-[#E3E8F2] flex items-center justify-between gap-3">
                <div>
                  <h2
                    id="receipt-modal-title"
                    className="text-lg font-bold text-[#0B1A3E]"
                  >
                    Payment Receipt
                  </h2>
                  <p className="text-xs font-mono text-[#687184] mt-0.5">
                    {activeReceipt.receiptNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReceipt(null)}
                  aria-label="Close receipt modal"
                  className="p-2 rounded-lg text-[#687184] hover:bg-[#E9F2FF] hover:text-[#0B1A3E] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF] p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#687184]">
                      Verified Credit ({activeReceipt.currency})
                    </p>
                    <p className="text-2xl font-bold text-[#0B1A3E] tabular-nums mt-0.5">
                      {activeReceipt.amountFormatted}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E4F7EC] text-[#16865C]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{activeReceipt.status}</span>
                  </span>
                </div>

                <dl className="divide-y divide-[#E3E8F2]/70 text-sm">
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#687184]">Transaction ID</dt>
                    <dd className="font-mono text-xs text-[#0B1A3E] font-semibold">
                      {activeReceipt.transactionId}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#687184]">Issued At</dt>
                    <dd className="text-[#0B1A3E] font-medium">
                      {formatClientDateTime(activeReceipt.issuedAt, mounted)}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#687184]">Payment Method</dt>
                    <dd className="text-[#0B1A3E] font-medium">
                      {activeReceipt.paymentMethod}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#687184]">Payment Reference</dt>
                    <dd className="font-mono text-xs text-[#0B1A3E] font-semibold">
                      {activeReceipt.paymentReference}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#687184]">Account</dt>
                    <dd className="text-[#0B1A3E] font-medium text-right">
                      {activeReceipt.accountHolderName} ({activeReceipt.accountHolderEmail})
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-6 py-4 bg-[#E9F2FF]/60 border-t border-[#E3E8F2] flex items-center justify-end gap-3">
                <a
                  href={`/api/v1/wallet/transactions/${encodeURIComponent(
                    activeReceipt.transactionId
                  )}/receipt?download=1`}
                  className="px-4 py-2 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Receipt</span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveReceipt(null)}
                  className="px-4 py-2 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-[#0B1A3E] text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
