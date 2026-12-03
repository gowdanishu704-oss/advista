import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { verifyRazorpayPaymentAndCredit } from "@/lib/walletStore";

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
    const { orderId, paymentId, signature } = body;

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "orderId, paymentId, and signature are required",
          },
        },
        { status: 400 }
      );
    }

    const result = await verifyRazorpayPaymentAndCredit(sessionData.user.id, {
      orderId: String(orderId),
      paymentId: String(paymentId),
      signature: String(signature),
    });

    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({
      success: true,
      duplicate: result.duplicate,
      pending: Boolean(result.pending),
      paymentStatus: result.paymentStatus,
      summary: result.summary,
      transaction: result.transaction,
    });
  } catch (error) {
    console.error(
      "POST /api/v1/wallet/orders/verify error:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to verify payment confirmation" } },
      { status: 500 }
    );
  }
}
