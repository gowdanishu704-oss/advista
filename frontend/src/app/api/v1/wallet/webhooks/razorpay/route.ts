import { NextResponse } from "next/server";
import { processRazorpayWebhookEvent } from "@/lib/walletStore";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signatureHeader = request.headers.get("x-razorpay-signature") || "";
    const eventIdHeader = request.headers.get("x-razorpay-event-id") || undefined;

    const result = processRazorpayWebhookEvent({
      rawBody,
      signatureHeader,
      eventIdHeader,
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
      event: result.event,
    });
  } catch (error) {
    console.error(
      "POST /api/v1/wallet/webhooks/razorpay error:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Webhook processing failed" } },
      { status: 500 }
    );
  }
}
