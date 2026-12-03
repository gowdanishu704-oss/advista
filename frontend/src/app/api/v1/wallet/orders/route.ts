import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { createPaymentOrderForUser } from "@/lib/walletStore";

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    if (sessionData.user.role === "viewer") {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Viewer role cannot add funds to wallet" } },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawAmountPaise = body?.amountPaise;
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" ? body.idempotencyKey : undefined;

    if (typeof rawAmountPaise !== "number" || !Number.isInteger(rawAmountPaise)) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Amount must be provided as exact integer paise" } },
        { status: 400 }
      );
    }

    const result = await createPaymentOrderForUser(
      sessionData.user.id,
      rawAmountPaise,
      idempotencyKey
    );

    if (!result.success) {
      return NextResponse.json(
        {
          error: {
            code: result.code,
            message: result.message,
            missingIntegration: result.missingIntegration,
          },
        },
        { status: result.statusCode }
      );
    }

    return NextResponse.json(
      {
        success: true,
        order: result.order,
        publicKey: result.publicKey,
        mode: result.mode,
        supportedMethods: result.supportedMethods,
        prefill: {
          name: sessionData.user.name,
          email: sessionData.user.email,
          contact: sessionData.user.phone || "",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/v1/wallet/orders error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to initialize payment order" } },
      { status: 500 }
    );
  }
}
