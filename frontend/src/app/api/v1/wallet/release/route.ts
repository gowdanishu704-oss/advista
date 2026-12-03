import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { releaseCampaignFunds } from "@/lib/walletStore";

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
        { error: { code: "FORBIDDEN", message: "Viewer role cannot release campaign funds" } },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { campaignId, campaignName, amountPaise, idempotencyKey } = body;

    if (!campaignId || !campaignName || typeof amountPaise !== "number") {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "campaignId, campaignName, and integer amountPaise are required" } },
        { status: 400 }
      );
    }

    const result = releaseCampaignFunds(sessionData.user.id, {
      campaignId,
      campaignName,
      amountPaise,
      idempotencyKey,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          error: {
            code: result.code,
            message: result.message,
          },
          summary: result.summary,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      duplicate: result.duplicate,
      transaction: result.transaction,
      summary: result.summary,
    });
  } catch (error) {
    console.error("POST /api/v1/wallet/release error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to release wallet funds" } },
      { status: 500 }
    );
  }
}
