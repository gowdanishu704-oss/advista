import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { isDemoAccountUser } from "@/lib/strategyReviewService";
import { simulateDemoWalletPayment } from "@/lib/walletStore";
import { createNotification } from "@/lib/notificationsStore";

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    if (!isDemoAccountUser(sessionData.user)) {
      return NextResponse.json(
        {
          error: {
            code: "DEMO_ONLY_ACTION",
            message: "Simulated wallet payments are strictly restricted to Demo Mode.",
          },
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const amountPaise = Math.round(Number(body.amountPaise || 0));
    const method =
      body.method === "Card" || body.method === "Net Banking" || body.method === "UPI"
        ? body.method
        : "UPI";
    const outcome =
      body.outcome === "Pending" ||
      body.outcome === "Failed" ||
      body.outcome === "Cancelled" ||
      body.outcome === "Successful"
        ? body.outcome
        : "Successful";

    const result = simulateDemoWalletPayment(sessionData.user.id, {
      amountPaise,
      method,
      outcome,
      idempotencyKey:
        typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    if (result.outcome === "Successful") {
      const amountRupees = Math.round(amountPaise / 100);
      createNotification(sessionData.user.id, {
        title: `[DEMO] ₹${amountRupees.toLocaleString("en-IN")} Added to Wallet`,
        message: `Simulated ${method} payment credited ₹${amountRupees.toLocaleString("en-IN")} to your Demo Wallet.`,
        type: "wallet",
        targetUrl: "/wallet",
      });
    }

    return NextResponse.json({
      ...result,
      orderStatus:
        result.outcome === "Successful"
          ? "paid"
          : result.outcome === "Pending"
          ? "pending"
          : result.outcome === "Cancelled"
          ? "cancelled"
          : "failed",
    });
  } catch (error) {
    console.error("Demo wallet simulate error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to simulate demo payment" } },
      { status: 500 }
    );
  }
}
