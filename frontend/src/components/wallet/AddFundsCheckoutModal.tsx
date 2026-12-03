"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  Download,
  RefreshCw,
  CreditCard,
  Smartphone,
  Landmark,
  Wallet as WalletIcon,
} from "lucide-react";
import { formatClientDateTime, useIsClientMounted } from "@/lib/dateFormat";

export interface GatewayStatusInfo {
  gatewayConfigured: boolean;
  webhookConfigured?: boolean;
  provider: string | null;
  mode?: "test" | "live" | null;
  publicKey: string | null;
  supportedMethods?: string[];
  missingEnvVars?: string[];
  missingIntegrations: string[];
}

export interface WalletSummarySnapshot {
  currency: "INR";
  availablePaise: number;
  reservedPaise: number;
  totalAdSpendPaise: number;
  totalAddedPaise: number;
}

export interface VerifiedTransactionResult {
  id: string;
  date: string;
  description: string;
  amountPaise: number;
  status: string;
  paymentMethod?: string;
  hasReceipt?: boolean;
  receiptNumber?: string;
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureEvent {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (event: "payment.failed", cb: (resp: RazorpayFailureEvent) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
  }
}

export const PENDING_ORDER_STORAGE_KEY = "advista_pending_razorpay_order";
const CHECKOUT_QUICK_AMOUNTS_PAISE = [100000, 500000, 1000000, 2000000];

function formatPaiseINR(paise: number): string {
  const absPaise = Math.abs(paise);
  const rupees = absPaise / 100;
  const hasFraction = absPaise % 100 !== 0;
  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`;
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

type ModalScreenState = "checkout" | "pending" | "success" | "failure";

interface AddFundsCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAmountInput?: string;
  minTopUpPaise: number;
  maxTopUpPaise: number;
  gateway: GatewayStatusInfo | null;
  isDemoMode?: boolean;
  onWalletUpdated: () => Promise<void>;
  resumePendingOrder?: {
    orderId: string;
    amountPaise: number;
  } | null;
}

export function AddFundsCheckoutModal(props: AddFundsCheckoutModalProps) {
  const mounted = useIsClientMounted();
  if (!props.isOpen || !mounted) return null;
  const modalKey = props.resumePendingOrder?.orderId
    ? `resume:${props.resumePendingOrder.orderId}`
    : `new:${props.initialAmountInput || ""}`;
  return <AddFundsCheckoutModalContent key={modalKey} {...props} />;
}

function AddFundsCheckoutModalContent({
  onClose,
  initialAmountInput = "",
  minTopUpPaise,
  maxTopUpPaise,
  gateway,
  isDemoMode = false,
  onWalletUpdated,
  resumePendingOrder = null,
}: AddFundsCheckoutModalProps) {
  const mounted = true;

  const [screen, setScreen] = useState<ModalScreenState>(() =>
    resumePendingOrder ? "pending" : "checkout"
  );
  const [amountInput, setAmountInput] = useState(
    () => (resumePendingOrder ? "" : initialAmountInput || "")
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(
    () => Boolean(resumePendingOrder?.orderId)
  );
  const [demoMethod, setDemoMethod] = useState<"UPI" | "Card" | "Net Banking">("UPI");
  const [demoOutcome, setDemoOutcome] = useState<
    "Successful" | "Pending" | "Failed" | "Cancelled"
  >("Successful");

  const [activeOrderId, setActiveOrderId] = useState<string | null>(
    () => resumePendingOrder?.orderId || null
  );
  const [requestedAmountPaise, setRequestedAmountPaise] = useState<number>(
    () => resumePendingOrder?.amountPaise || 0
  );
  const [failureStatusLabel, setFailureStatusLabel] = useState<string>("Failed");
  const [failureReason, setFailureReason] = useState<string>(
    "The payment could not be completed. No funds were added to your wallet."
  );

  const [successData, setSuccessData] = useState<{
    transaction: VerifiedTransactionResult;
    summary: WalletSummarySnapshot;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSubmitting, onClose]);

  const parsedNormalized = amountInput.replace(/,/g, "").trim();
  const parsedAmountValid = /^\d+(\.\d{1,2})?$/.test(parsedNormalized);
  const currentAmountPaise = parsedAmountValid
    ? Math.round(Number(parsedNormalized) * 100)
    : 0;

  const applyReconciliationResponse = useCallback(
    async (
      res: Response,
      json: Record<string, unknown> & {
        success?: boolean;
        orderStatus?: string;
        transaction?: VerifiedTransactionResult;
        summary?: WalletSummarySnapshot;
        order?: { failureReason?: string };
        error?: { message?: string };
      }
    ) => {
      if (res.status === 401) {
        window.location.replace("/login?redirect=/wallet");
        return;
      }
      if (!res.ok || !json.success) {
        setFailureStatusLabel("Pending Timeout");
        setFailureReason(
          json?.error?.message || "Unable to verify payment status with server."
        );
        setScreen("failure");
        return;
      }

      if (json.orderStatus === "paid" && json.transaction && json.summary) {
        sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
        await onWalletUpdated();
        setSuccessData({
          transaction: json.transaction,
          summary: json.summary,
        });
        setScreen("success");
      } else if (json.orderStatus === "failed" || json.orderStatus === "cancelled") {
        sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
        await onWalletUpdated();
        setFailureStatusLabel(
          json.orderStatus === "cancelled" ? "Cancelled" : "Failed"
        );
        setFailureReason(
          json.order?.failureReason ||
            "Payment was not captured by the payment gateway."
        );
        setScreen("failure");
      } else {
        setScreen("pending");
      }
    },
    [onWalletUpdated]
  );

  const reconcileOrderStatus = useCallback(
    async (orderId: string) => {
      setIsSubmitting(true);
      try {
        const res = await fetch(
          `/api/v1/wallet/orders/${encodeURIComponent(orderId)}`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => ({}));
        await applyReconciliationResponse(res, json);
      } catch {
        setFailureStatusLabel("Network Error");
        setFailureReason("Could not check payment status. Please try again.");
        setScreen("failure");
      } finally {
        setIsSubmitting(false);
      }
    },
    [applyReconciliationResponse]
  );

  // Auto-reconcile when resuming a pending order after browser refresh
  useEffect(() => {
    const orderId = resumePendingOrder?.orderId;
    if (!orderId) return;
    let active = true;
    fetch(`/api/v1/wallet/orders/${encodeURIComponent(orderId)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        await applyReconciliationResponse(res, json);
      })
      .catch(() => {
        if (!active) return;
        setFailureStatusLabel("Network Error");
        setFailureReason("Could not check payment status. Please try again.");
        setScreen("failure");
      })
      .finally(() => {
        if (active) setIsSubmitting(false);
      });
    return () => {
      active = false;
    };
  }, [resumePendingOrder?.orderId, applyReconciliationResponse]);

  const recordFailureOrCancel = async (
    orderId: string,
    outcome: "failed" | "cancelled",
    paymentId?: string,
    reason?: string
  ) => {
    try {
      await fetch("/api/v1/wallet/orders/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, outcome, paymentId, reason }),
      });
    } catch {
      // Non-fatal logging fallback
    }
    sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
    await onWalletUpdated();
  };

  const handleStartCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!gateway?.gatewayConfigured) {
      setValidationError(
        "Razorpay server credentials are not configured. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET first."
      );
      return;
    }

    if (!parsedNormalized || !parsedAmountValid || currentAmountPaise <= 0) {
      setValidationError(
        "Please enter a valid positive INR amount (up to 2 decimal places)."
      );
      return;
    }

    if (currentAmountPaise < minTopUpPaise || currentAmountPaise > maxTopUpPaise) {
      setValidationError(
        `Top-up amount must be between ${formatPaiseINR(minTopUpPaise)} and ${formatPaiseINR(maxTopUpPaise)}.`
      );
      return;
    }

    setRequestedAmountPaise(currentAmountPaise);
    setIsSubmitting(true);

    try {
      // 1. Create pending top-up & Razorpay order on server
      const idempKey = `rzp_topup_${Date.now()}_${currentAmountPaise}`;
      const res = await fetch("/api/v1/wallet/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountPaise: currentAmountPaise,
          idempotencyKey: idempKey,
        }),
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/wallet");
        return;
      }

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.order?.orderId || !json.publicKey) {
        setFailureStatusLabel("Order Initialization Failed");
        setFailureReason(
          json?.error?.message ||
            "Could not create a Razorpay payment order on the server."
        );
        setScreen("failure");
        return;
      }

      const orderId: string = json.order.orderId;
      setActiveOrderId(orderId);
      sessionStorage.setItem(
        PENDING_ORDER_STORAGE_KEY,
        JSON.stringify({ orderId, amountPaise: currentAmountPaise })
      );

      // 2. Load official Razorpay Standard Checkout script
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        await recordFailureOrCancel(
          orderId,
          "failed",
          undefined,
          "Could not load Razorpay Checkout library."
        );
        setFailureStatusLabel("Checkout Unavailable");
        setFailureReason(
          "Unable to load Razorpay Standard Checkout script. Check your network connection and retry."
        );
        setScreen("failure");
        return;
      }

      // 3. Open official Razorpay Standard Checkout
      let outcomeHandled = false;
      const rzp = new window.Razorpay({
        key: json.publicKey,
        amount: json.order.amountPaise,
        currency: json.order.currency || "INR",
        name: "ADVISTA",
        description: "Advertising Wallet Top-Up",
        order_id: orderId,
        prefill: {
          name: json.prefill?.name || "",
          email: json.prefill?.email || "",
          contact: json.prefill?.contact || "",
        },
        notes: {
          platform: "ADVISTA",
          transactionId: json.order.transactionId,
        },
        theme: {
          color: "#0867E8",
        },
        modal: {
          ondismiss: async () => {
            if (outcomeHandled) return;
            outcomeHandled = true;
            await recordFailureOrCancel(
              orderId,
              "cancelled",
              undefined,
              "Checkout cancelled before completing payment."
            );
            setFailureStatusLabel("Cancelled");
            setFailureReason("You closed Razorpay Checkout before completing the payment.");
            setScreen("failure");
            setIsSubmitting(false);
          },
        },
        handler: async (response: RazorpaySuccessResponse) => {
          outcomeHandled = true;
          setScreen("pending");
          setIsSubmitting(true);
          try {
            const verifyRes = await fetch("/api/v1/wallet/orders/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: response.razorpay_order_id || orderId,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });

            const verifyJson = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyJson.success) {
              sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
              await onWalletUpdated();
              setFailureStatusLabel("Verification Failed");
              setFailureReason(
                verifyJson?.error?.message ||
                  "Payment signature verification failed. Wallet was not credited."
              );
              setScreen("failure");
              return;
            }

            if (verifyJson.pending) {
              setScreen("pending");
              await onWalletUpdated();
              return;
            }

            sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
            await onWalletUpdated();
            setSuccessData({
              transaction: verifyJson.transaction,
              summary: verifyJson.summary,
            });
            setScreen("success");
          } catch {
            setScreen("pending");
          } finally {
            setIsSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", async (failResp: RazorpayFailureEvent) => {
        if (outcomeHandled) return;
        outcomeHandled = true;
        const reason =
          failResp?.error?.description ||
          failResp?.error?.reason ||
          "Payment failed at the bank or payment provider.";
        const failOrderId = failResp?.error?.metadata?.order_id || orderId;
        const failPaymentId = failResp?.error?.metadata?.payment_id;
        await recordFailureOrCancel(failOrderId, "failed", failPaymentId, reason);
        setFailureStatusLabel("Failed");
        setFailureReason(reason);
        setScreen("failure");
        setIsSubmitting(false);
      });

      setScreen("pending");
      rzp.open();
      setIsSubmitting(false);
    } catch {
      setFailureStatusLabel("Network Error");
      setFailureReason("Network error initializing checkout. Please retry.");
      setScreen("failure");
      setIsSubmitting(false);
    }
  };

  const missingVars = gateway?.missingEnvVars || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-funds-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1B40]/55 backdrop-blur-[1px] overflow-y-auto"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] shadow-[0_16px_40px_rgba(8,26,59,0.18)] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP MODAL BAR */}
        <div className="px-6 py-4 border-b border-[#E3E8F2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2
              id="add-funds-modal-title"
              className="text-lg sm:text-xl font-bold text-[#0B1A3E]"
            >
              {screen === "success"
                ? "Payment Successful"
                : screen === "failure"
                  ? "Payment Could Not Be Completed"
                  : screen === "pending"
                    ? "Payment confirmation pending"
                    : "Add Funds"}
            </h2>
            {screen === "checkout" && gateway?.mode === "test" && (
              <span className="px-2 py-0.5 rounded-full bg-[#FFF4D6] text-[#B7791F] text-[11px] font-bold">
                Test Mode
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close Add Funds dialog"
            className="p-2 rounded-lg text-[#687184] hover:bg-[#E9F2FF] hover:text-[#0B1A3E] cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ================================================================ */}
        {/* SCREEN A: CHECKOUT FORM                                          */}
        {/* ================================================================ */}
        {screen === "checkout" && (
          <form onSubmit={handleStartCheckout} className="p-6 space-y-5">
            {/* Honest unconfigured gateway warning (hidden when Demo Payment Simulator is active) */}
            {gateway && !gateway.gatewayConfigured && !isDemoMode && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-[#FFF8EB] p-4 space-y-2 text-xs text-[#0B1A3E]"
              >
                <div className="flex items-center gap-2 font-bold text-[#B7791F]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Payment gateway not configured</span>
                </div>
                <p className="text-[#687184]">
                  Live Razorpay Standard Checkout is disabled because the following server environment variables are missing:{" "}
                  <span className="font-mono font-semibold text-[#0B1A3E]">
                    {missingVars.length > 0
                      ? missingVars.join(", ")
                      : "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET"}
                  </span>
                  .
                </p>
                <p className="text-[#687184]">
                  Setup: copy <code className="font-mono">.env.example</code> to{" "}
                  <code className="font-mono">.env.local</code>, add your Razorpay Test Mode or Live keys, and restart the server.
                </p>
              </div>
            )}

            {isDemoMode && (
              <div className="rounded-xl border border-[#0867E8]/25 bg-[#E9F2FF] p-3.5 text-xs text-[#0B1A3E] space-y-1">
                <p className="font-bold text-[#0867E8]">
                  Demo Mode: Simulate Payment
                </p>
                <p className="text-[#687184]">
                  Credits apply strictly to your isolated Demo Wallet only. No live Razorpay transaction or bank charge occurs.
                </p>
              </div>
            )}

            {/* Amount Input */}
            <div>
              <label
                htmlFor="modal-add-funds-amount"
                className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
              >
                Amount (₹)
              </label>
              <input
                id="modal-add-funds-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value.replace(/[^0-9.]/g, ""));
                  if (validationError) setValidationError(null);
                }}
                placeholder="Enter amount in INR"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] text-sm font-semibold text-[#0B1A3E] placeholder-[#687184]/60 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
              />
              <p className="text-[11px] text-[#687184] mt-1">
                Min {formatPaiseINR(minTopUpPaise)} &bull; Max {formatPaiseINR(maxTopUpPaise)}
              </p>
            </div>

            {/* Quick Amounts: ₹1,000, ₹5,000, ₹10,000, ₹20,000 */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#687184]">
                Quick amounts
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CHECKOUT_QUICK_AMOUNTS_PAISE.map((paise) => {
                  const rupeesStr = String(Math.round(paise / 100));
                  const active = amountInput === rupeesStr;
                  return (
                    <button
                      key={paise}
                      type="button"
                      onClick={() => {
                        setAmountInput(rupeesStr);
                        setValidationError(null);
                      }}
                      className={`h-10 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-[#0867E8] bg-[#0867E8] text-white"
                          : "border-[#E3E8F2] bg-[#E9F2FF] hover:bg-[#E9F2FF] text-[#0867E8]"
                      }`}
                    >
                      +{formatPaiseINR(paise)}
                    </button>
                  );
                })}
              </div>
            </div>

            {isDemoMode ? (
              <div className="rounded-xl border border-[#E3E8F2] bg-[#F5F6FC] p-3.5 space-y-3">
                <div>
                  <span className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                    Simulated Payment Method
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["UPI", "Card", "Net Banking"] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setDemoMethod(method)}
                        className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          demoMethod === method
                            ? "border-[#0867E8] bg-[#0867E8] text-white"
                            : "border-[#E3E8F2] bg-white text-[#0B1A3E] hover:bg-[#E9F2FF]"
                        }`}
                      >
                        Demo {method}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                    Simulated Outcome
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(["Successful", "Pending", "Failed", "Cancelled"] as const).map((outcome) => (
                      <button
                        key={outcome}
                        type="button"
                        onClick={() => setDemoOutcome(outcome)}
                        className={`h-8 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          demoOutcome === outcome
                            ? "border-[#0867E8] bg-[#E9F2FF] text-[#0867E8]"
                            : "border-[#E3E8F2] bg-white text-[#687184] hover:text-[#0B1A3E]"
                        }`}
                      >
                        {outcome}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF]/70 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#0B1A3E]">
                  Accepted Payment Methods via Razorpay
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#687184]">
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-[#0867E8]" />
                    <span>UPI (GPay, PhonePe, Paytm)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#0867E8]" />
                    <span>Debit &amp; Credit Cards</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5 text-[#0867E8]" />
                    <span>Net Banking</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <WalletIcon className="w-3.5 h-3.5 text-[#0867E8]" />
                    <span>Supported Wallets</span>
                  </span>
                </div>
              </div>
            )}

            {/* Payment Amount Summary */}
            <div className="rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] p-4 space-y-2 text-sm">
              <div className="flex justify-between text-xs text-[#687184]">
                <span>Wallet Top-Up Amount</span>
                <span className="font-semibold text-[#0B1A3E] tabular-nums">
                  {currentAmountPaise > 0 ? formatPaiseINR(currentAmountPaise) : "₹0"}
                </span>
              </div>
              <div className="flex justify-between text-xs text-[#687184]">
                <span>Platform Processing Fee</span>
                <span className="font-semibold text-[#16865C]">₹0</span>
              </div>
              <div className="pt-2 border-t border-[#E3E8F2] flex justify-between font-bold text-[#0B1A3E]">
                <span>Total Payable</span>
                <span className="tabular-nums">
                  {currentAmountPaise > 0 ? formatPaiseINR(currentAmountPaise) : "₹0"}
                </span>
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {isDemoMode ? (
              <button
                type="button"
                disabled={isSubmitting}
                data-testid="simulate-payment-submit-btn"
                onClick={async () => {
                  setValidationError(null);
                  if (!parsedAmountValid || currentAmountPaise < minTopUpPaise || currentAmountPaise > maxTopUpPaise) {
                    setValidationError(
                      `Enter a valid amount between ${formatPaiseINR(minTopUpPaise)} and ${formatPaiseINR(maxTopUpPaise)}.`
                    );
                    return;
                  }
                  setIsSubmitting(true);
                  setRequestedAmountPaise(currentAmountPaise);
                  try {
                    const res = await fetch("/api/v1/wallet/simulate", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        amountPaise: currentAmountPaise,
                        method: demoMethod,
                        outcome: demoOutcome,
                      }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok || !json.success) {
                      setValidationError(json?.error?.message || "Failed to simulate demo payment.");
                      return;
                    }
                    await onWalletUpdated();
                    window.dispatchEvent(new Event("advista_notifications_updated"));
                    if (json.outcome === "Successful" && json.transaction && json.summary) {
                      setSuccessData({
                        transaction: json.transaction,
                        summary: json.summary,
                      });
                      setScreen("success");
                    } else if (json.outcome === "Pending") {
                      setActiveOrderId(json.transaction?.providerOrderId || null);
                      setScreen("pending");
                    } else {
                      setFailureStatusLabel(json.outcome || "Failed");
                      setFailureReason(
                        `Simulated payment outcome was "${json.outcome}". No funds were credited to your Demo Wallet.`
                      );
                      setScreen("failure");
                    }
                  } catch {
                    setValidationError("Network error while simulating demo payment.");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                className="w-full h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {isSubmitting ? "Simulating Payment..." : "Simulate Payment"}
                </span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!gateway?.gatewayConfigured || isSubmitting}
                className="w-full h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {isSubmitting ? "Initializing Checkout..." : "Proceed to Secure Checkout"}
                </span>
              </button>
            )}
          </form>
        )}

        {/* ================================================================ */}
        {/* SCREEN B: PENDING CONFIRMATION                                   */}
        {/* ================================================================ */}
        {screen === "pending" && (
          <div className="p-6 space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-[#FFF4D6] text-[#B7791F] flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#0B1A3E]">
                Payment confirmation pending
              </h3>
              <p className="text-xs sm:text-sm text-[#687184]">
                Your wallet balance remains unchanged until Razorpay confirms payment capture for{" "}
                <strong className="text-[#0B1A3E]">
                  {requestedAmountPaise > 0 ? formatPaiseINR(requestedAmountPaise) : "your top-up"}
                </strong>
                .
              </p>
              {activeOrderId && (
                <p className="text-xs font-mono text-[#687184]">Order: {activeOrderId}</p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {activeOrderId && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void reconcileOrderStatus(activeOrderId)}
                  className="flex-1 h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  <span>Check Payment Status</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0B1A3E] text-sm font-semibold cursor-pointer"
              >
                Back to Wallet
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN C: PAYMENT SUCCESSFUL                                     */}
        {/* ================================================================ */}
        {screen === "success" && successData && (
          <div className="p-6 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-[#E4F7EC] text-[#16865C] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <p className="text-sm text-[#687184]">
                Funds verified and credited to your advertising wallet.
              </p>
            </div>

            <dl className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF]/60 divide-y divide-[#E3E8F2] text-sm px-4">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Amount Added</dt>
                <dd className="font-bold text-[#16865C] tabular-nums">
                  +{formatPaiseINR(successData.transaction.amountPaise)}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Transaction ID</dt>
                <dd className="font-mono text-xs font-semibold text-[#0B1A3E]">
                  {successData.transaction.id}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Payment Date</dt>
                <dd className="font-medium text-[#0B1A3E]">
                  {formatClientDateTime(successData.transaction.date, mounted)}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Payment Method</dt>
                <dd className="font-medium text-[#0B1A3E]">
                  {successData.transaction.paymentMethod || "Razorpay Online"}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Updated Wallet Balance</dt>
                <dd className="font-bold text-[#0B1A3E] tabular-nums">
                  {formatPaiseINR(successData.summary.availablePaise)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col sm:flex-row gap-3">
              {successData.transaction.hasReceipt && (
                <a
                  href={`/api/v1/wallet/transactions/${encodeURIComponent(
                    successData.transaction.id
                  )}/receipt?download=1`}
                  className="flex-1 h-11 rounded-xl border border-[#0867E8] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0867E8] text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Receipt</span>
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold cursor-pointer"
              >
                Back to Wallet
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN D: PAYMENT COULD NOT BE COMPLETED                         */}
        {/* ================================================================ */}
        {screen === "failure" && (
          <div className="p-6 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-[#FDEBEC] text-[#DC3545] flex items-center justify-center mx-auto">
                <XCircle className="w-7 h-7" />
              </div>
              <p className="text-sm text-[#687184]">{failureReason}</p>
            </div>

            <dl className="rounded-xl border border-[#E3E8F2] bg-[#E9F2FF]/60 divide-y divide-[#E3E8F2] text-sm px-4">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Requested Amount</dt>
                <dd className="font-bold text-[#0B1A3E] tabular-nums">
                  {requestedAmountPaise > 0
                    ? formatPaiseINR(requestedAmountPaise)
                    : amountInput
                      ? `₹${amountInput}`
                      : "—"}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687184]">Payment Status</dt>
                <dd className="font-semibold text-[#DC3545]">{failureStatusLabel}</dd>
              </div>
            </dl>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setScreen("checkout");
                  setValidationError(null);
                }}
                className="flex-1 h-11 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Payment</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0B1A3E] text-sm font-semibold cursor-pointer"
              >
                Back to Wallet
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
