import crypto from "crypto";
import fs from "fs";
import path from "path";
import Razorpay from "razorpay";

export type WalletTransactionType =
  | "Credit"
  | "Ad Spend"
  | "Reserve"
  | "Reservation Release"
  | "Refund"
  | "Adjustment";

export type WalletTransactionStatus =
  | "Completed"
  | "Active"
  | "Pending"
  | "Failed"
  | "Reversed"
  | "Cancelled";

export interface WalletTransaction {
  id: string;
  userId: string;
  idempotencyKey?: string;
  campaignId?: string;
  campaignName?: string;
  date: string; // ISO UTC timestamp
  description: string;
  type: WalletTransactionType;
  amountPaise: number; // Always positive integer paise
  direction: "in" | "out" | "hold" | "release";
  status: WalletTransactionStatus;
  consumesReserve?: boolean;
  providerOrderId?: string;
  providerPaymentId?: string;
  paymentMethod?: string;
  receiptNumber?: string;
}

export interface PaymentOrderRecord {
  orderId: string;
  userId: string;
  amountPaise: number;
  currency: "INR";
  status: "created" | "pending" | "paid" | "failed" | "cancelled";
  provider: string;
  transactionId: string;
  idempotencyKey?: string;
  providerPaymentId?: string;
  paymentMethod?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
}

interface PersistedWalletState {
  transactions: WalletTransaction[];
  orders: PaymentOrderRecord[];
  processedWebhookEvents: string[];
}

export const WALLET_LIMITS = {
  currency: "INR" as const,
  minTopUpPaise: 50000, // ₹500
  maxTopUpPaise: 50000000, // ₹5,00,000
  quickAmountsPaise: [100000, 500000, 1000000, 2000000], // ₹1,000, ₹5,000, ₹10,000, ₹20,000
};

const SEED_TRANSACTIONS: WalletTransaction[] = [
  // =========================================================================
  // Default / Demo Client Ledger (Exact Paise Reconciliation:
  // Total Added ₹80,000 = Ad Spend ₹45,000 + Reserved ₹20,000 + Available ₹15,000)
  // =========================================================================
  {
    id: "txn_demo_dev_6",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_6",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    date: "2026-11-30T10:15:00Z",
    description: "Summer Sale ad spend",
    type: "Ad Spend",
    amountPaise: 500000, // ₹5,000
    direction: "out",
    status: "Completed",
  },
  {
    id: "txn_demo_dev_5",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_5",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    date: "2026-11-29T14:20:00Z",
    description: "Campaign budget reserved — New Arrivals",
    type: "Reserve",
    amountPaise: 1000000, // ₹10,000
    direction: "hold",
    status: "Active",
  },
  {
    id: "txn_demo_dev_4",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_4",
    date: "2026-11-28T09:30:00Z",
    description: "Wallet top-up",
    type: "Credit",
    amountPaise: 2000000, // ₹20,000
    direction: "in",
    status: "Completed",
    providerOrderId: "order_rzp_dev_002",
    providerPaymentId: "pay_rzp_dev_99284",
    paymentMethod: "UPI",
    receiptNumber: "RCPT-2026-09284",
  },
  {
    id: "txn_demo_dev_3",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_3",
    campaignId: "cmp_3",
    campaignName: "Festive Offer",
    date: "2026-11-24T11:00:00Z",
    description: "Campaign budget reserved — Festive Offer",
    type: "Reserve",
    amountPaise: 1000000, // ₹10,000
    direction: "hold",
    status: "Active",
  },
  {
    id: "txn_demo_dev_2",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_2",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    date: "2026-11-20T16:45:00Z",
    description: "Verified campaign delivery spend",
    type: "Ad Spend",
    amountPaise: 4000000, // ₹40,000
    direction: "out",
    status: "Completed",
  },
  {
    id: "txn_demo_dev_failed_1",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_failed_1",
    date: "2026-11-15T12:10:00Z",
    description: "UPI wallet top-up attempt failed",
    type: "Credit",
    amountPaise: 500000, // ₹5,000 (not credited)
    direction: "in",
    status: "Failed",
    providerOrderId: "order_rzp_dev_001f",
    paymentMethod: "UPI",
  },
  {
    id: "txn_demo_dev_1",
    userId: "usr_demo_client_dev",
    idempotencyKey: "seed_demo_dev_1",
    date: "2026-11-10T10:00:00Z",
    description: "Initial wallet top-up",
    type: "Credit",
    amountPaise: 6000000, // ₹60,000
    direction: "in",
    status: "Completed",
    providerOrderId: "order_rzp_dev_001",
    providerPaymentId: "pay_rzp_dev_81012",
    paymentMethod: "NetBanking",
    receiptNumber: "RCPT-2026-08101",
  },

  // Primary Admin Alex Smith (usr_alex_101)
  {
    id: "txn_alex_6",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_6",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    date: "2026-11-30T10:15:00Z",
    description: "Summer Sale ad spend",
    type: "Ad Spend",
    amountPaise: 500000,
    direction: "out",
    status: "Completed",
  },
  {
    id: "txn_alex_5",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_5",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    date: "2026-11-29T14:20:00Z",
    description: "Campaign budget reserved — New Arrivals",
    type: "Reserve",
    amountPaise: 1000000,
    direction: "hold",
    status: "Active",
  },
  {
    id: "txn_alex_4",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_4",
    date: "2026-11-28T09:30:00Z",
    description: "Wallet top-up",
    type: "Credit",
    amountPaise: 2000000,
    direction: "in",
    status: "Completed",
    providerOrderId: "order_rzp_alex_002",
    providerPaymentId: "pay_rzp_alex_99260",
    paymentMethod: "UPI",
    receiptNumber: "RCPT-2026-09926",
  },
  {
    id: "txn_alex_3",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_3",
    campaignId: "cmp_3",
    campaignName: "Festive Offer",
    date: "2026-11-24T11:00:00Z",
    description: "Campaign budget reserved — Festive Offer",
    type: "Reserve",
    amountPaise: 1000000,
    direction: "hold",
    status: "Active",
  },
  {
    id: "txn_alex_2",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_2",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    date: "2026-11-20T16:45:00Z",
    description: "Verified campaign delivery spend",
    type: "Ad Spend",
    amountPaise: 4000000,
    direction: "out",
    status: "Completed",
  },
  {
    id: "txn_alex_failed_1",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_failed_1",
    date: "2026-11-15T12:10:00Z",
    description: "UPI wallet top-up attempt failed",
    type: "Credit",
    amountPaise: 500000, // ₹5,000 (not credited)
    direction: "in",
    status: "Failed",
    providerOrderId: "order_rzp_alex_001f",
    paymentMethod: "UPI",
  },
  {
    id: "txn_alex_1",
    userId: "usr_alex_101",
    idempotencyKey: "seed_alex_1",
    date: "2026-11-10T10:00:00Z",
    description: "Initial wallet top-up",
    type: "Credit",
    amountPaise: 6000000,
    direction: "in",
    status: "Completed",
    providerOrderId: "order_rzp_alex_001",
    providerPaymentId: "pay_rzp_alex_81001",
    paymentMethod: "Corporate Card",
    receiptNumber: "RCPT-2026-08100",
  },

  // Secondary Client (usr_demo_102) — isolated ledger
  {
    id: "txn_c102_3",
    userId: "usr_demo_102",
    idempotencyKey: "seed_c102_3",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    date: "2026-11-29T11:00:00Z",
    description: "Summer Sale ad spend",
    type: "Ad Spend",
    amountPaise: 500000, // ₹5,000
    direction: "out",
    status: "Completed",
  },
  {
    id: "txn_c102_2",
    userId: "usr_demo_102",
    idempotencyKey: "seed_c102_2",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    date: "2026-11-27T13:15:00Z",
    description: "Campaign budget reserved — New Arrivals",
    type: "Reserve",
    amountPaise: 1000000, // ₹10,000
    direction: "hold",
    status: "Active",
  },
  {
    id: "txn_c102_1",
    userId: "usr_demo_102",
    idempotencyKey: "seed_c102_1",
    date: "2026-11-22T09:00:00Z",
    description: "Wallet top-up",
    type: "Credit",
    amountPaise: 2500000, // ₹25,000
    direction: "in",
    status: "Completed",
    providerOrderId: "order_rzp_c102_001",
    providerPaymentId: "pay_rzp_c102_74521",
    paymentMethod: "UPI",
    receiptNumber: "RCPT-2026-07452",
  },
];

function resolveStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-wallet.json")
    : path.join(cwd, "frontend", ".advista-wallet.json");
}

const globalForWallet = globalThis as typeof globalThis & {
  __advistaWalletState?: PersistedWalletState;
};

function loadState(): PersistedWalletState {
  const storePath = resolveStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as PersistedWalletState;
      if (parsed && Array.isArray(parsed.transactions)) {
        globalForWallet.__advistaWalletState = {
          transactions: parsed.transactions,
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          processedWebhookEvents: Array.isArray(parsed.processedWebhookEvents)
            ? parsed.processedWebhookEvents
            : [],
        };
        return globalForWallet.__advistaWalletState;
      }
    }
  } catch {
    // Fall back to in-memory / seed state
  }

  if (globalForWallet.__advistaWalletState) {
    return globalForWallet.__advistaWalletState;
  }

  const seeded: PersistedWalletState = {
    transactions: SEED_TRANSACTIONS.map((t) => ({ ...t })),
    orders: [],
    processedWebhookEvents: [],
  };
  saveState(seeded);
  return seeded;
}

function saveState(state: PersistedWalletState): void {
  globalForWallet.__advistaWalletState = state;
  try {
    const storePath = resolveStorePath();
    fs.writeFileSync(storePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Read-only fallback
  }
}

export function getPaymentGatewayStatus() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";

  const missingEnvVars: string[] = [];
  if (!keyId) missingEnvVars.push("RAZORPAY_KEY_ID");
  if (!keySecret) missingEnvVars.push("RAZORPAY_KEY_SECRET");
  if (!webhookSecret) missingEnvVars.push("RAZORPAY_WEBHOOK_SECRET");

  const checkoutReady = Boolean(keyId && keySecret);
  const mode: "test" | "live" | null = keyId
    ? keyId.startsWith("rzp_live_")
      ? "live"
      : "test"
    : null;

  if (checkoutReady) {
    return {
      gatewayConfigured: true,
      webhookConfigured: Boolean(webhookSecret),
      provider: "razorpay" as const,
      mode,
      publicKey: keyId,
      supportedMethods: ["UPI", "Debit Cards", "Credit Cards", "Net Banking", "Payment Wallets"],
      missingEnvVars,
      missingIntegrations:
        missingEnvVars.length > 0
          ? [`Razorpay webhook secret (${missingEnvVars.join(", ")})`]
          : ([] as string[]),
    };
  }

  return {
    gatewayConfigured: false,
    webhookConfigured: Boolean(webhookSecret),
    provider: null,
    mode: null,
    publicKey: null,
    supportedMethods: ["UPI", "Debit Cards", "Credit Cards", "Net Banking", "Payment Wallets"],
    missingEnvVars,
    missingIntegrations: [
      `Razorpay credentials missing on server: ${missingEnvVars.join(", ")}`,
    ],
  };
}

export interface ReconciledWalletSummary {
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

export function computeWalletSummaryForUser(userId: string): ReconciledWalletSummary {
  const state = loadState();
  const userTx = state.transactions.filter((t) => t.userId === userId);

  let totalAddedPaise = 0;
  let totalAdSpendPaise = 0;
  let totalActiveReservedPaise = 0;
  let totalReleasedPaise = 0;
  let totalConsumedFromReservePaise = 0;
  let totalRefundsPaise = 0;
  let totalAdjustmentsNetPaise = 0;

  for (const tx of userTx) {
    if (tx.type === "Credit" && tx.status === "Completed") {
      totalAddedPaise += tx.amountPaise;
    } else if (tx.type === "Ad Spend" && tx.status === "Completed") {
      totalAdSpendPaise += tx.amountPaise;
      if (tx.consumesReserve) {
        totalConsumedFromReservePaise += tx.amountPaise;
      }
    } else if (tx.type === "Reserve" && (tx.status === "Active" || tx.status === "Completed")) {
      totalActiveReservedPaise += tx.amountPaise;
    } else if (tx.type === "Reservation Release" && tx.status === "Completed") {
      totalReleasedPaise += tx.amountPaise;
    } else if (tx.type === "Refund" && tx.status === "Completed") {
      totalRefundsPaise += tx.amountPaise;
    } else if (tx.type === "Adjustment" && tx.status === "Completed") {
      totalAdjustmentsNetPaise +=
        tx.direction === "in" ? tx.amountPaise : -tx.amountPaise;
    }
  }

  const reservedPaise = Math.max(
    0,
    totalActiveReservedPaise - totalReleasedPaise - totalConsumedFromReservePaise
  );
  const otherLedgerNetPaise = totalRefundsPaise + totalAdjustmentsNetPaise;
  const totalPoolPaise = totalAddedPaise + otherLedgerNetPaise;
  const availablePaise = totalPoolPaise - totalAdSpendPaise - reservedPaise;

  const reconciled =
    availablePaise + reservedPaise + totalAdSpendPaise === totalPoolPaise;

  return {
    currency: "INR",
    availablePaise,
    reservedPaise,
    totalAdSpendPaise,
    totalAddedPaise,
    totalRefundsPaise,
    totalAdjustmentsNetPaise,
    otherLedgerNetPaise,
    totalPoolPaise,
    reconciled,
  };
}

export function getWalletOverviewForUser(userId: string) {
  const state = loadState();
  const summary = computeWalletSummaryForUser(userId);
  const allTransactions = state.transactions
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    summary,
    recentTransactions: allTransactions.slice(0, 5),
    totalTransactionsCount: allTransactions.length,
    limits: WALLET_LIMITS,
    paymentGateway: getPaymentGatewayStatus(),
  };
}

export interface WalletTransactionFilterOptions {
  type?: string;
  status?: string;
  search?: string;
  dateRange?: string; // "7d" | "30d" | "90d" | "custom" | "all"
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  page?: number;
  pageSize?: number;
}

export function hasAuthorizedReceipt(tx: WalletTransaction): boolean {
  return (
    tx.type === "Credit" &&
    tx.status === "Completed" &&
    Boolean(tx.receiptNumber && tx.providerPaymentId)
  );
}

export interface WalletTransactionView extends WalletTransaction {
  hasReceipt: boolean;
  paymentReference?: string;
}

function serializeTransactionView(tx: WalletTransaction): WalletTransactionView {
  return {
    ...tx,
    hasReceipt: hasAuthorizedReceipt(tx),
    paymentReference: tx.providerPaymentId || tx.providerOrderId,
  };
}

function filterWalletTransactionsForUser(
  transactions: WalletTransaction[],
  userId: string,
  options: WalletTransactionFilterOptions = {}
): WalletTransaction[] {
  let list = transactions
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (options.type && options.type !== "all") {
    const normalizedType = options.type.trim().toLowerCase();
    list = list.filter((t) => {
      const txType = t.type.toLowerCase();
      if (normalizedType === "release") {
        return txType === "reservation release" || txType === "release";
      }
      if (normalizedType === "debit") {
        return txType === "ad spend";
      }
      return txType === normalizedType;
    });
  }

  if (options.status && options.status !== "all") {
    const normalizedStatus = options.status.trim().toLowerCase();
    list = list.filter((t) => t.status.toLowerCase() === normalizedStatus);
  }

  if (options.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    list = list.filter(
      (t) =>
        t.description.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.campaignName && t.campaignName.toLowerCase().includes(q)) ||
        (t.campaignId && t.campaignId.toLowerCase().includes(q)) ||
        (t.providerPaymentId && t.providerPaymentId.toLowerCase().includes(q)) ||
        (t.receiptNumber && t.receiptNumber.toLowerCase().includes(q))
    );
  }

  const range = (options.dateRange || "all").toLowerCase();
  const nowMs = Date.now();
  if (range === "7d" || range === "30d" || range === "90d") {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
    const cutoffMs = nowMs - days * 24 * 60 * 60 * 1000;
    list = list.filter((t) => new Date(t.date).getTime() >= cutoffMs);
  } else if (range === "custom") {
    if (options.startDate) {
      const startMs = new Date(`${options.startDate}T00:00:00.000Z`).getTime();
      if (!Number.isNaN(startMs)) {
        list = list.filter((t) => new Date(t.date).getTime() >= startMs);
      }
    }
    if (options.endDate) {
      const endMs = new Date(`${options.endDate}T23:59:59.999Z`).getTime();
      if (!Number.isNaN(endMs)) {
        list = list.filter((t) => new Date(t.date).getTime() <= endMs);
      }
    }
  }

  return list;
}

export function getWalletTransactionsForUser(
  userId: string,
  options: WalletTransactionFilterOptions = {}
) {
  const state = loadState();
  const list = filterWalletTransactionsForUser(state.transactions, userId, options);

  const pageSize = Math.max(1, Math.min(100, options.pageSize || 5));
  const totalFiltered = list.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const page = Math.max(1, Math.min(totalPages, options.page || 1));
  const start = (page - 1) * pageSize;

  return {
    summary: computeWalletSummaryForUser(userId),
    transactions: list.slice(start, start + pageSize).map(serializeTransactionView),
    pagination: {
      page,
      pageSize,
      totalFiltered,
      totalPages,
    },
  };
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportWalletTransactionsCsvForUser(
  userId: string,
  options: WalletTransactionFilterOptions = {}
): { csv: string; count: number } {
  const state = loadState();
  const list = filterWalletTransactionsForUser(state.transactions, userId, options);

  const header = [
    "Transaction ID",
    "Timestamp",
    "Description",
    "Type",
    "Amount",
    "Currency",
    "Status",
    "Related campaign ID",
  ]
    .map(escapeCsvCell)
    .join(",");

  const rows = list.map((tx) => {
    const sign = tx.direction === "out" ? "-" : tx.direction === "in" ? "+" : "";
    const amountDecimal = `${sign}${(tx.amountPaise / 100).toFixed(2)}`;
    return [
      tx.id,
      tx.date,
      tx.description,
      tx.type,
      amountDecimal,
      "INR",
      tx.status,
      tx.campaignId || "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return {
    csv: [header, ...rows].join("\r\n"),
    count: list.length,
  };
}

export function getAuthorizedTransactionReceiptForUser(
  userId: string,
  transactionId: string,
  accountHolder?: { name: string; email: string }
):
  | {
      success: true;
      receipt: {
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
      };
    }
  | { success: false; statusCode: number; code: string; message: string } {
  const state = loadState();
  const tx = state.transactions.find(
    (t) => t.id === transactionId && t.userId === userId
  );

  if (!tx) {
    return {
      success: false,
      statusCode: 404,
      code: "TRANSACTION_NOT_FOUND",
      message: "Transaction was not found for your account.",
    };
  }

  if (!hasAuthorizedReceipt(tx) || !tx.receiptNumber || !tx.providerPaymentId) {
    return {
      success: false,
      statusCode: 404,
      code: "RECEIPT_UNAVAILABLE",
      message:
        "No payment receipt is available for this ledger movement. Receipts are only issued for confirmed payment credits.",
    };
  }

  const amountRupees = tx.amountPaise / 100;
  const hasFraction = tx.amountPaise % 100 !== 0;
  const amountFormatted = `₹${amountRupees.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`;

  return {
    success: true,
    receipt: {
      receiptNumber: tx.receiptNumber,
      transactionId: tx.id,
      issuedAt: tx.date,
      amountPaise: tx.amountPaise,
      amountFormatted,
      currency: "INR",
      status: tx.status,
      description: tx.description,
      paymentReference: tx.providerPaymentId,
      providerOrderId: tx.providerOrderId || "—",
      paymentMethod: tx.paymentMethod || "Online Payment",
      accountHolderName: accountHolder?.name || "ADVISTA Client",
      accountHolderEmail: accountHolder?.email || "—",
    },
  };
}

export function reserveCampaignFunds(
  userId: string,
  params: {
    campaignId: string;
    campaignName: string;
    amountPaise: number;
    idempotencyKey?: string;
  }
):
  | { success: true; transaction: WalletTransaction; duplicate: boolean; summary: ReconciledWalletSummary }
  | { success: false; code: "INVALID_AMOUNT" | "INSUFFICIENT_FUNDS"; message: string; summary: ReconciledWalletSummary } {
  const state = loadState();
  const amountPaise = Math.trunc(params.amountPaise);
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return {
      success: false,
      code: "INVALID_AMOUNT",
      message: "Reservation amount must be a positive integer in paise.",
      summary: computeWalletSummaryForUser(userId),
    };
  }

  const dedupeKey = params.idempotencyKey || `resv_${params.campaignId}`;
  const existing = state.transactions.find(
    (t) => t.userId === userId && t.idempotencyKey === dedupeKey
  );
  if (existing) {
    return {
      success: true,
      transaction: existing,
      duplicate: true,
      summary: computeWalletSummaryForUser(userId),
    };
  }

  const currentSummary = computeWalletSummaryForUser(userId);
  if (currentSummary.availablePaise < amountPaise) {
    return {
      success: false,
      code: "INSUFFICIENT_FUNDS",
      message: "Insufficient available wallet balance to reserve this campaign budget.",
      summary: currentSummary,
    };
  }

  const tx: WalletTransaction = {
    id: `txn_resv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    idempotencyKey: dedupeKey,
    campaignId: params.campaignId,
    campaignName: params.campaignName,
    date: new Date().toISOString(),
    description: `Campaign budget reserved — ${params.campaignName}`,
    type: "Reserve",
    amountPaise,
    direction: "hold",
    status: "Active",
  };

  saveState({
    ...state,
    transactions: [tx, ...state.transactions],
  });

  return {
    success: true,
    transaction: tx,
    duplicate: false,
    summary: computeWalletSummaryForUser(userId),
  };
}

export function releaseCampaignFunds(
  userId: string,
  params: {
    campaignId: string;
    campaignName: string;
    amountPaise: number;
    idempotencyKey?: string;
  }
):
  | { success: true; transaction: WalletTransaction; duplicate: boolean; summary: ReconciledWalletSummary }
  | { success: false; code: "INVALID_AMOUNT" | "EXCEEDS_RESERVED"; message: string; summary: ReconciledWalletSummary } {
  const state = loadState();
  const amountPaise = Math.trunc(params.amountPaise);
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return {
      success: false,
      code: "INVALID_AMOUNT",
      message: "Release amount must be a positive integer in paise.",
      summary: computeWalletSummaryForUser(userId),
    };
  }

  const dedupeKey = params.idempotencyKey || `rel_${params.campaignId}_${amountPaise}`;
  const existing = state.transactions.find(
    (t) => t.userId === userId && t.idempotencyKey === dedupeKey
  );
  if (existing) {
    return {
      success: true,
      transaction: existing,
      duplicate: true,
      summary: computeWalletSummaryForUser(userId),
    };
  }

  const currentSummary = computeWalletSummaryForUser(userId);
  if (currentSummary.reservedPaise < amountPaise) {
    return {
      success: false,
      code: "EXCEEDS_RESERVED",
      message: "Release amount exceeds currently reserved funds.",
      summary: currentSummary,
    };
  }

  const tx: WalletTransaction = {
    id: `txn_rel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    idempotencyKey: dedupeKey,
    campaignId: params.campaignId,
    campaignName: params.campaignName,
    date: new Date().toISOString(),
    description: `Unused budget released — ${params.campaignName}`,
    type: "Reservation Release",
    amountPaise,
    direction: "release",
    status: "Completed",
  };

  saveState({
    ...state,
    transactions: [tx, ...state.transactions],
  });

  return {
    success: true,
    transaction: tx,
    duplicate: false,
    summary: computeWalletSummaryForUser(userId),
  };
}

export function getCampaignReservedBalancePaise(userId: string, campaignId: string): number {
  const state = loadState();
  const txs = state.transactions.filter(
    (t) => t.userId === userId && t.campaignId === campaignId
  );

  let reserved = 0;
  let released = 0;
  let consumed = 0;

  for (const tx of txs) {
    if (tx.type === "Reserve" && (tx.status === "Active" || tx.status === "Completed")) {
      reserved += tx.amountPaise;
    } else if (tx.type === "Reservation Release" && tx.status === "Completed") {
      released += tx.amountPaise;
    } else if (tx.type === "Ad Spend" && tx.status === "Completed" && tx.consumesReserve) {
      consumed += tx.amountPaise;
    }
  }

  return Math.max(0, reserved - released - consumed);
}

export function recordCampaignAdSpendFromReserve(
  userId: string,
  params: {
    campaignId: string;
    campaignName: string;
    amountPaise: number;
    description?: string;
    idempotencyKey?: string;
  }
) {
  const state = loadState();
  const amountPaise = Math.round(Number(params.amountPaise));
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    return {
      success: false as const,
      code: "INVALID_AMOUNT",
      message: "Spend amount must be positive.",
      summary: computeWalletSummaryForUser(userId),
    };
  }

  if (params.idempotencyKey) {
    const existing = state.transactions.find(
      (t) => t.userId === userId && t.idempotencyKey === params.idempotencyKey
    );
    if (existing) {
      return {
        success: true as const,
        transaction: existing,
        duplicate: true,
        summary: computeWalletSummaryForUser(userId),
      };
    }
  }

  const remainingReserve = getCampaignReservedBalancePaise(userId, params.campaignId);
  if (amountPaise > remainingReserve) {
    return {
      success: false as const,
      code: "EXCEEDS_CAMPAIGN_RESERVE",
      message: "Simulated spend cannot exceed remaining reserved funds for this campaign.",
      summary: computeWalletSummaryForUser(userId),
    };
  }

  const tx: WalletTransaction = {
    id: `txn_spend_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    idempotencyKey: params.idempotencyKey,
    campaignId: params.campaignId,
    campaignName: params.campaignName,
    date: new Date().toISOString(),
    description: params.description || `Simulated ad spend — ${params.campaignName}`,
    type: "Ad Spend",
    amountPaise,
    direction: "out",
    status: "Completed",
    consumesReserve: true,
  };

  saveState({
    ...state,
    transactions: [tx, ...state.transactions],
  });

  return {
    success: true as const,
    transaction: tx,
    duplicate: false,
    summary: computeWalletSummaryForUser(userId),
  };
}

export function releaseUnusedCampaignReservation(
  userId: string,
  params: {
    campaignId: string;
    campaignName: string;
    idempotencyKey?: string;
  }
) {
  const remainingPaise = getCampaignReservedBalancePaise(userId, params.campaignId);
  if (remainingPaise <= 0) {
    return {
      success: true as const,
      releasedPaise: 0,
      summary: computeWalletSummaryForUser(userId),
    };
  }

  const res = releaseCampaignFunds(userId, {
    campaignId: params.campaignId,
    campaignName: params.campaignName,
    amountPaise: remainingPaise,
    idempotencyKey: params.idempotencyKey || `rel_unused_${params.campaignId}`,
  });

  if (!res.success) {
    return {
      success: false as const,
      releasedPaise: 0,
      code: res.code,
      message: res.message,
      summary: res.summary,
    };
  }

  return {
    success: true as const,
    releasedPaise: res.duplicate ? 0 : remainingPaise,
    transaction: res.transaction,
    summary: res.summary,
  };
}

export function simulateDemoWalletPayment(
  userId: string,
  params: {
    amountPaise: number;
    method: "UPI" | "Card" | "Net Banking";
    outcome: "Successful" | "Pending" | "Failed" | "Cancelled";
    idempotencyKey?: string;
  }
) {
  const amountPaise = Math.round(Number(params.amountPaise));
  if (
    !Number.isFinite(amountPaise) ||
    amountPaise < WALLET_LIMITS.minTopUpPaise ||
    amountPaise > WALLET_LIMITS.maxTopUpPaise
  ) {
    return {
      success: false as const,
      statusCode: 400,
      code: "INVALID_AMOUNT",
      message: `Top-up amount must be between ₹${(WALLET_LIMITS.minTopUpPaise / 100).toLocaleString("en-IN")} and ₹${(WALLET_LIMITS.maxTopUpPaise / 100).toLocaleString("en-IN")}.`,
    };
  }

  const state = loadState();
  if (params.idempotencyKey) {
    const existing = state.transactions.find(
      (t) => t.userId === userId && t.idempotencyKey === params.idempotencyKey
    );
    if (existing) {
      return {
        success: true as const,
        duplicate: true,
        outcome: params.outcome,
        transaction: serializeTransactionView(existing),
        summary: computeWalletSummaryForUser(userId),
      };
    }
  }

  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  const orderId = `demo_order_${Date.now()}_${suffix}`;
  const isSuccess = params.outcome === "Successful";
  const txStatus: WalletTransactionStatus =
    params.outcome === "Successful"
      ? "Completed"
      : params.outcome === "Pending"
      ? "Pending"
      : params.outcome === "Failed"
      ? "Failed"
      : "Cancelled";

  const paymentId = isSuccess ? `demo_pay_${suffix}` : undefined;
  const receiptNumber = isSuccess ? `DEMO-RCPT-${suffix}` : undefined;

  const tx: WalletTransaction = {
    id: `txn_demo_sim_${Date.now()}_${suffix.toLowerCase()}`,
    userId,
    idempotencyKey: params.idempotencyKey || `demo_sim_${orderId}`,
    date: now,
    description: isSuccess
      ? `[DEMO] Simulated wallet top-up (${params.method})`
      : `[DEMO] Simulated wallet top-up ${params.outcome.toLowerCase()} (${params.method})`,
    type: "Credit",
    amountPaise,
    direction: "in",
    status: txStatus,
    providerOrderId: orderId,
    providerPaymentId: paymentId,
    paymentMethod: `Demo ${params.method}`,
    receiptNumber,
  };

  saveState({
    ...state,
    transactions: [tx, ...state.transactions],
  });

  return {
    success: true as const,
    duplicate: false,
    outcome: params.outcome,
    transaction: serializeTransactionView(tx),
    summary: computeWalletSummaryForUser(userId),
  };
}

export function resetWalletForUser(userId: string): ReconciledWalletSummary {
  const state = loadState();
  const otherTransactions = state.transactions.filter((t) => t.userId !== userId);
  const seededForUser = SEED_TRANSACTIONS.filter((t) => t.userId === userId).map((t) => ({
    ...t,
  }));
  const otherOrders = state.orders.filter((o) => o.userId !== userId);

  saveState({
    ...state,
    transactions: [...seededForUser, ...otherTransactions],
    orders: otherOrders,
  });
  return computeWalletSummaryForUser(userId);
}

function getRazorpayClient(): { client: Razorpay; keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  if (!keyId || !keySecret) return null;
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
}

function normalizeRazorpayMethod(method?: string | null): string {
  const m = (method || "").trim().toLowerCase();
  if (m === "upi") return "UPI";
  if (m === "card") return "Card";
  if (m === "netbanking") return "Net Banking";
  if (m === "wallet") return "Wallet";
  if (m === "emi") return "EMI";
  return "Razorpay Online";
}

function applyCapturedPaymentCredit(params: {
  orderId: string;
  paymentId: string;
  amountPaise: number;
  currency: string;
  method?: string | null;
  status: string;
  expectedUserId?: string;
}):
  | {
      success: true;
      duplicate: boolean;
      pending?: boolean;
      paymentStatus: string;
      summary: ReconciledWalletSummary;
      transaction: WalletTransactionView;
      order: PaymentOrderRecord;
    }
  | {
      success: false;
      statusCode: number;
      code: string;
      message: string;
    } {
  const state = loadState();
  const orderIndex = state.orders.findIndex((o) =>
    params.expectedUserId
      ? o.orderId === params.orderId && o.userId === params.expectedUserId
      : o.orderId === params.orderId
  );

  if (orderIndex === -1) {
    return {
      success: false,
      statusCode: 404,
      code: "ORDER_NOT_FOUND",
      message: "Payment order was not found for this organization.",
    };
  }

  const order = state.orders[orderIndex];
  const txIndex = state.transactions.findIndex(
    (t) => t.id === order.transactionId && t.userId === order.userId
  );
  if (txIndex === -1) {
    return {
      success: false,
      statusCode: 404,
      code: "TRANSACTION_NOT_FOUND",
      message: "Associated ledger transaction not found.",
    };
  }

  // Unique payment credit check: prevent duplicate credit across orders/webhooks
  const existingPaidByPaymentId = state.transactions.find(
    (t) => t.providerPaymentId === params.paymentId && t.status === "Completed"
  );
  if (
    (order.status === "paid" && state.transactions[txIndex].status === "Completed") ||
    existingPaidByPaymentId
  ) {
    const existingTx = existingPaidByPaymentId || state.transactions[txIndex];
    return {
      success: true,
      duplicate: true,
      paymentStatus: "captured",
      summary: computeWalletSummaryForUser(order.userId),
      transaction: serializeTransactionView(existingTx),
      order,
    };
  }

  // Strictly enforce exact integer paise amount and INR currency
  if (
    !Number.isInteger(params.amountPaise) ||
    params.amountPaise !== order.amountPaise ||
    String(params.currency || "").toUpperCase() !== order.currency
  ) {
    console.error("Razorpay payment amount/currency mismatch", {
      orderId: order.orderId,
      expectedPaise: order.amountPaise,
      receivedPaise: params.amountPaise,
      receivedCurrency: params.currency,
    });
    return {
      success: false,
      statusCode: 400,
      code: "AMOUNT_MISMATCH",
      message: "Payment amount or currency does not match the created order. Wallet was not credited.",
    };
  }

  const normalizedStatus = String(params.status || "").toLowerCase();
  const now = new Date().toISOString();

  // Authorized/created awaits capture — never increase balance while pending
  if (normalizedStatus === "created" || normalizedStatus === "authorized") {
    const nextOrders = [...state.orders];
    nextOrders[orderIndex] = {
      ...order,
      status: "pending",
      providerPaymentId: params.paymentId,
      paymentMethod: normalizeRazorpayMethod(params.method),
      updatedAt: now,
    };
    saveState({ ...state, orders: nextOrders });
    return {
      success: true,
      duplicate: false,
      pending: true,
      paymentStatus: normalizedStatus,
      summary: computeWalletSummaryForUser(order.userId),
      transaction: serializeTransactionView(state.transactions[txIndex]),
      order: nextOrders[orderIndex],
    };
  }

  if (normalizedStatus !== "captured") {
    const nextOrders = [...state.orders];
    nextOrders[orderIndex] = {
      ...order,
      status: "failed",
      providerPaymentId: params.paymentId,
      failureReason: `Payment status is ${normalizedStatus}`,
      updatedAt: now,
    };
    const nextTransactions = [...state.transactions];
    nextTransactions[txIndex] = {
      ...nextTransactions[txIndex],
      status: "Failed",
      description: "Wallet top-up failed",
      providerPaymentId: params.paymentId,
      date: now,
    };
    saveState({ ...state, orders: nextOrders, transactions: nextTransactions });
    return {
      success: false,
      statusCode: 400,
      code: "PAYMENT_NOT_CAPTURED",
      message: `Payment could not be completed (status: ${normalizedStatus}).`,
    };
  }

  // Verified captured payment -> atomically mark completed & credit wallet ledger
  const methodLabel = normalizeRazorpayMethod(params.method);
  const nextOrders = [...state.orders];
  nextOrders[orderIndex] = {
    ...order,
    status: "paid",
    providerPaymentId: params.paymentId,
    paymentMethod: methodLabel,
    updatedAt: now,
  };

  const nextTransactions = [...state.transactions];
  nextTransactions[txIndex] = {
    ...nextTransactions[txIndex],
    description: "Wallet top-up",
    status: "Completed",
    providerPaymentId: params.paymentId,
    paymentMethod: methodLabel,
    receiptNumber: `RCPT-${now.slice(0, 4)}-${params.paymentId.slice(-6).toUpperCase()}`,
    date: now,
  };

  saveState({
    ...state,
    orders: nextOrders,
    transactions: nextTransactions,
  });

  return {
    success: true,
    duplicate: false,
    pending: false,
    paymentStatus: "captured",
    summary: computeWalletSummaryForUser(order.userId),
    transaction: serializeTransactionView(nextTransactions[txIndex]),
    order: nextOrders[orderIndex],
  };
}

function markOrderFailedOrCancelledInternal(
  orderId: string,
  outcome: "failed" | "cancelled",
  options?: { expectedUserId?: string; paymentId?: string; reason?: string }
): { updated: boolean; order?: PaymentOrderRecord; transaction?: WalletTransactionView } {
  const state = loadState();
  const orderIndex = state.orders.findIndex((o) =>
    options?.expectedUserId
      ? o.orderId === orderId && o.userId === options.expectedUserId
      : o.orderId === orderId
  );
  if (orderIndex === -1) return { updated: false };

  const order = state.orders[orderIndex];
  // Never downgrade a captured/paid order from out-of-order events
  if (order.status === "paid") {
    const existingTx = state.transactions.find((t) => t.id === order.transactionId);
    return {
      updated: false,
      order,
      transaction: existingTx ? serializeTransactionView(existingTx) : undefined,
    };
  }

  const txIndex = state.transactions.findIndex(
    (t) => t.id === order.transactionId && t.userId === order.userId
  );
  if (txIndex === -1) return { updated: false };

  const now = new Date().toISOString();
  const nextOrders = [...state.orders];
  nextOrders[orderIndex] = {
    ...order,
    status: outcome,
    providerPaymentId: options?.paymentId || order.providerPaymentId,
    failureReason: options?.reason || order.failureReason,
    updatedAt: now,
  };

  const nextTransactions = [...state.transactions];
  nextTransactions[txIndex] = {
    ...nextTransactions[txIndex],
    status: outcome === "cancelled" ? "Cancelled" : "Failed",
    description:
      outcome === "cancelled" ? "Wallet top-up cancelled" : "Wallet top-up failed",
    providerPaymentId: options?.paymentId || nextTransactions[txIndex].providerPaymentId,
    date: now,
  };

  saveState({ ...state, orders: nextOrders, transactions: nextTransactions });

  return {
    updated: true,
    order: nextOrders[orderIndex],
    transaction: serializeTransactionView(nextTransactions[txIndex]),
  };
}

export async function createPaymentOrderForUser(
  userId: string,
  amountPaise: number,
  idempotencyKey?: string
): Promise<
  | {
      success: true;
      order: PaymentOrderRecord;
      publicKey: string | null;
      mode: "test" | "live" | null;
      supportedMethods: string[];
    }
  | {
      success: false;
      statusCode: number;
      code: string;
      message: string;
      missingIntegration?: string;
    }
> {
  if (
    !Number.isInteger(amountPaise) ||
    amountPaise < WALLET_LIMITS.minTopUpPaise ||
    amountPaise > WALLET_LIMITS.maxTopUpPaise
  ) {
    return {
      success: false,
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: `Amount must be between ₹${(WALLET_LIMITS.minTopUpPaise / 100).toLocaleString("en-IN")} and ₹${(WALLET_LIMITS.maxTopUpPaise / 100).toLocaleString("en-IN")}.`,
    };
  }

  const gateway = getPaymentGatewayStatus();
  const rzp = getRazorpayClient();
  if (!gateway.gatewayConfigured || !rzp) {
    return {
      success: false,
      statusCode: 503,
      code: "PAYMENT_GATEWAY_UNAVAILABLE",
      message:
        "Razorpay payment gateway is not configured on the server. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET to enable checkout.",
      missingIntegration: gateway.missingIntegrations[0],
    };
  }

  const state = loadState();
  const dedupeKey = idempotencyKey || `order_${userId}_${Date.now()}`;

  // Deduplicate simultaneous/repeated order creations sharing idempotencyKey
  if (idempotencyKey) {
    const existingOrder = state.orders.find(
      (o) =>
        o.userId === userId &&
        o.idempotencyKey === idempotencyKey &&
        (o.status === "created" || o.status === "pending")
    );
    if (existingOrder) {
      return {
        success: true,
        order: existingOrder,
        publicKey: gateway.publicKey,
        mode: gateway.mode,
        supportedMethods: gateway.supportedMethods,
      };
    }
  }

  const now = new Date().toISOString();
  const txId = `txn_topup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  let rzpOrder: { id: string; amount?: number | string; currency?: string };
  try {
    rzpOrder = await rzp.client.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: dedupeKey.slice(0, 40),
      notes: {
        userId,
        transactionId: txId,
      },
    });
  } catch (err: unknown) {
    const safeMsg = err instanceof Error ? err.message : "Razorpay order initialization error";
    console.error("Razorpay order creation failed:", safeMsg);
    return {
      success: false,
      statusCode: 502,
      code: "GATEWAY_ORDER_FAILED",
      message: "Failed to initialize Razorpay order. Please retry.",
    };
  }

  if (!rzpOrder?.id) {
    return {
      success: false,
      statusCode: 502,
      code: "GATEWAY_ORDER_FAILED",
      message: "Razorpay did not return a valid order ID.",
    };
  }

  const pendingTx: WalletTransaction = {
    id: txId,
    userId,
    idempotencyKey: dedupeKey,
    date: now,
    description: "Wallet top-up (awaiting payment confirmation)",
    type: "Credit",
    amountPaise,
    direction: "in",
    status: "Pending",
    providerOrderId: rzpOrder.id,
  };

  const orderRecord: PaymentOrderRecord = {
    orderId: rzpOrder.id,
    userId,
    amountPaise,
    currency: "INR",
    status: "created",
    provider: "razorpay",
    transactionId: txId,
    idempotencyKey: dedupeKey,
    createdAt: now,
    updatedAt: now,
  };

  const latestState = loadState();
  saveState({
    ...latestState,
    transactions: [pendingTx, ...latestState.transactions],
    orders: [orderRecord, ...latestState.orders],
  });

  return {
    success: true,
    order: orderRecord,
    publicKey: gateway.publicKey,
    mode: gateway.mode,
    supportedMethods: gateway.supportedMethods,
  };
}

export async function verifyRazorpayPaymentAndCredit(
  userId: string,
  params: {
    orderId: string;
    paymentId: string;
    signature: string;
  }
): Promise<
  | {
      success: true;
      duplicate: boolean;
      pending?: boolean;
      paymentStatus: string;
      summary: ReconciledWalletSummary;
      transaction: WalletTransactionView;
    }
  | { success: false; statusCode: number; code: string; message: string }
> {
  const rzp = getRazorpayClient();
  if (!rzp) {
    return {
      success: false,
      statusCode: 503,
      code: "PAYMENT_GATEWAY_UNAVAILABLE",
      message: "Payment verification secret is not configured.",
    };
  }

  const state = loadState();
  const order = state.orders.find(
    (o) => o.orderId === params.orderId && o.userId === userId
  );
  if (!order) {
    return {
      success: false,
      statusCode: 404,
      code: "ORDER_NOT_FOUND",
      message: "Payment order not found for your account.",
    };
  }

  const expectedSignature = crypto
    .createHmac("sha256", rzp.keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  const sigBuf = Buffer.from(params.signature, "utf8");
  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const validSignature =
    sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

  if (!validSignature) {
    console.warn("Razorpay payment signature mismatch", { orderId: params.orderId });
    return {
      success: false,
      statusCode: 400,
      code: "INVALID_SIGNATURE",
      message: "Payment signature verification failed. Wallet was not credited.",
    };
  }

  // Verify real payment status, order_id, currency & integer paise amount from Razorpay API
  let paymentEntity: {
    id: string;
    order_id?: string | null;
    amount?: number | string;
    currency?: string;
    status?: string;
    method?: string | null;
  };
  try {
    paymentEntity = await rzp.client.payments.fetch(params.paymentId);
  } catch (err: unknown) {
    console.error("Razorpay payment fetch failed:", err instanceof Error ? err.message : "unknown");
    return {
      success: false,
      statusCode: 502,
      code: "GATEWAY_VERIFICATION_FAILED",
      message: "Could not confirm payment status with Razorpay. Please retry reconciliation.",
    };
  }

  if (paymentEntity.order_id && paymentEntity.order_id !== params.orderId) {
    return {
      success: false,
      statusCode: 400,
      code: "ORDER_MISMATCH",
      message: "Payment reference does not belong to this order.",
    };
  }

  const result = applyCapturedPaymentCredit({
    orderId: params.orderId,
    paymentId: paymentEntity.id || params.paymentId,
    amountPaise: Number(paymentEntity.amount),
    currency: String(paymentEntity.currency || ""),
    method: paymentEntity.method,
    status: String(paymentEntity.status || ""),
    expectedUserId: userId,
  });

  if (!result.success) return result;
  return {
    success: true,
    duplicate: result.duplicate,
    pending: result.pending,
    paymentStatus: result.paymentStatus,
    summary: result.summary,
    transaction: result.transaction,
  };
}

export async function reconcileRazorpayOrderStatusForUser(
  userId: string,
  orderId: string
): Promise<
  | {
      success: true;
      orderStatus: PaymentOrderRecord["status"];
      summary: ReconciledWalletSummary;
      transaction: WalletTransactionView;
      order: PaymentOrderRecord;
    }
  | { success: false; statusCode: number; code: string; message: string }
> {
  const state = loadState();
  const order = state.orders.find((o) => o.orderId === orderId && o.userId === userId);
  if (!order) {
    return {
      success: false,
      statusCode: 404,
      code: "ORDER_NOT_FOUND",
      message: "Payment order not found for your account.",
    };
  }

  const tx = state.transactions.find(
    (t) => t.id === order.transactionId && t.userId === userId
  );
  if (!tx) {
    return {
      success: false,
      statusCode: 404,
      code: "TRANSACTION_NOT_FOUND",
      message: "Associated ledger transaction not found.",
    };
  }

  if (order.status === "paid" || order.status === "failed" || order.status === "cancelled") {
    return {
      success: true,
      orderStatus: order.status,
      summary: computeWalletSummaryForUser(userId),
      transaction: serializeTransactionView(tx),
      order,
    };
  }

  const rzp = getRazorpayClient();
  if (!rzp) {
    return {
      success: true,
      orderStatus: order.status,
      summary: computeWalletSummaryForUser(userId),
      transaction: serializeTransactionView(tx),
      order,
    };
  }

  try {
    const paymentsResp = await rzp.client.orders.fetchPayments(orderId);
    const items = Array.isArray(paymentsResp?.items) ? paymentsResp.items : [];

    const captured = items.find((p) => String(p.status).toLowerCase() === "captured");
    if (captured) {
      const res = applyCapturedPaymentCredit({
        orderId,
        paymentId: captured.id,
        amountPaise: Number(captured.amount),
        currency: String(captured.currency || ""),
        method: captured.method,
        status: "captured",
        expectedUserId: userId,
      });
      if (!res.success) return res;
      return {
        success: true,
        orderStatus: "paid",
        summary: res.summary,
        transaction: res.transaction,
        order: res.order,
      };
    }

    const pendingItem = items.find(
      (p) =>
        String(p.status).toLowerCase() === "authorized" ||
        String(p.status).toLowerCase() === "created"
    );
    if (pendingItem) {
      return {
        success: true,
        orderStatus: "pending",
        summary: computeWalletSummaryForUser(userId),
        transaction: serializeTransactionView(tx),
        order,
      };
    }

    const failedItem = items.find((p) => String(p.status).toLowerCase() === "failed");
    if (failedItem) {
      const updated = markOrderFailedOrCancelledInternal(orderId, "failed", {
        expectedUserId: userId,
        paymentId: failedItem.id,
        reason: failedItem.error_description || "Payment failed at gateway",
      });
      return {
        success: true,
        orderStatus: "failed",
        summary: computeWalletSummaryForUser(userId),
        transaction: updated.transaction || serializeTransactionView(tx),
        order: updated.order || order,
      };
    }
  } catch (err: unknown) {
    console.warn("Razorpay order reconciliation check error:", err instanceof Error ? err.message : "unknown");
  }

  return {
    success: true,
    orderStatus: order.status,
    summary: computeWalletSummaryForUser(userId),
    transaction: serializeTransactionView(tx),
    order,
  };
}

export function recordRazorpayOrderOutcomeForUser(
  userId: string,
  params: {
    orderId: string;
    outcome: "failed" | "cancelled";
    paymentId?: string;
    reason?: string;
  }
) {
  const result = markOrderFailedOrCancelledInternal(params.orderId, params.outcome, {
    expectedUserId: userId,
    paymentId: params.paymentId,
    reason: params.reason,
  });
  if (!result.order) {
    return {
      success: false as const,
      statusCode: 404,
      code: "ORDER_NOT_FOUND",
      message: "Payment order not found for your account.",
    };
  }
  return {
    success: true as const,
    order: result.order,
    transaction: result.transaction,
    summary: computeWalletSummaryForUser(userId),
  };
}

export function processRazorpayWebhookEvent(params: {
  rawBody: string;
  signatureHeader: string;
  eventIdHeader?: string;
}):
  | { success: true; duplicate: boolean; event: string }
  | { success: false; statusCode: number; code: string; message: string } {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";
  if (!webhookSecret) {
    return {
      success: false,
      statusCode: 503,
      code: "WEBHOOK_SECRET_NOT_CONFIGURED",
      message: "RAZORPAY_WEBHOOK_SECRET is not configured on the server.",
    };
  }

  if (!params.signatureHeader) {
    return {
      success: false,
      statusCode: 400,
      code: "MISSING_WEBHOOK_SIGNATURE",
      message: "Missing x-razorpay-signature header.",
    };
  }

  // Verify raw request body HMAC signature BEFORE parsing or updating any state
  const expectedSig = crypto
    .createHmac("sha256", webhookSecret)
    .update(params.rawBody, "utf8")
    .digest("hex");

  const sigBuf = Buffer.from(params.signatureHeader.trim(), "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const validSig =
    sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

  if (!validSig) {
    console.warn("Razorpay webhook signature verification failed");
    return {
      success: false,
      statusCode: 401,
      code: "INVALID_WEBHOOK_SIGNATURE",
      message: "Webhook signature verification failed.",
    };
  }

  let payload: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          method?: string;
          error_description?: string;
        };
      };
      order?: {
        entity?: {
          id?: string;
        };
      };
    };
  };
  try {
    payload = JSON.parse(params.rawBody);
  } catch {
    return {
      success: false,
      statusCode: 400,
      code: "INVALID_WEBHOOK_PAYLOAD",
      message: "Webhook body is not valid JSON.",
    };
  }

  const eventName = payload.event || "";
  const paymentEntity = payload.payload?.payment?.entity;
  const orderId =
    paymentEntity?.order_id || payload.payload?.order?.entity?.id || "";
  const paymentId = paymentEntity?.id || "";

  const eventDedupeKey =
    params.eventIdHeader?.trim() ||
    (eventName && paymentId ? `${eventName}:${paymentId}` : "");

  const state = loadState();
  if (eventDedupeKey && state.processedWebhookEvents.includes(eventDedupeKey)) {
    return { success: true, duplicate: true, event: eventName };
  }

  if ((eventName === "payment.captured" || eventName === "order.paid") && orderId && paymentId) {
    applyCapturedPaymentCredit({
      orderId,
      paymentId,
      amountPaise: Number(paymentEntity?.amount),
      currency: String(paymentEntity?.currency || "INR"),
      method: paymentEntity?.method,
      status: paymentEntity?.status || "captured",
    });
  } else if (eventName === "payment.failed" && orderId) {
    markOrderFailedOrCancelledInternal(orderId, "failed", {
      paymentId: paymentId || undefined,
      reason: paymentEntity?.error_description || "Payment failed",
    });
  }

  if (eventDedupeKey) {
    const latest = loadState();
    if (!latest.processedWebhookEvents.includes(eventDedupeKey)) {
      saveState({
        ...latest,
        processedWebhookEvents: [
          eventDedupeKey,
          ...latest.processedWebhookEvents.slice(0, 499),
        ],
      });
    }
  }

  return { success: true, duplicate: false, event: eventName };
}
