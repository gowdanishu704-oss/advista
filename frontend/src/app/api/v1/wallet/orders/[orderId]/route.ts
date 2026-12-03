import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { reconcileRazorpayOrderStatusForUser } from "@/lib/walletStore";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const { orderId } = await context.params;
    const cleanedOrderId = decodeURIComponent(orderId || "").trim();
    if (!cleanedOrderId) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Order ID is required" } },
        { status: 400 }
      );
    }

    const result = await reconcileRazorpayOrderStatusForUser(
      sessionData.user.id,
      cleanedOrderId
    );

    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({
      success: true,
      orderStatus: result.orderStatus,
      order: result.order,
      summary: result.summary,
      transaction: result.transaction,
    });
  } catch (error) {
    console.error(
      "GET /api/v1/wallet/orders/[orderId] error:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to check order status" } },
      { status: 500 }
    );
  }
}
