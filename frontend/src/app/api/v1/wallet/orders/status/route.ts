import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { recordRazorpayOrderOutcomeForUser } from "@/lib/walletStore";

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
    const outcome = body?.outcome === "cancelled" ? "cancelled" : body?.outcome === "failed" ? "failed" : null;
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId.trim() : undefined;
    const reason = typeof body?.reason === "string" ? body.reason.trim() : undefined;

    if (!orderId || !outcome) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "orderId and outcome (failed | cancelled) are required" } },
        { status: 400 }
      );
    }

    const result = recordRazorpayOrderOutcomeForUser(sessionData.user.id, {
      orderId,
      outcome,
      paymentId,
      reason,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({
      success: true,
      order: result.order,
      transaction: result.transaction,
      summary: result.summary,
    });
  } catch (error) {
    console.error(
      "POST /api/v1/wallet/orders/status error:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to record payment status" } },
      { status: 500 }
    );
  }
}
