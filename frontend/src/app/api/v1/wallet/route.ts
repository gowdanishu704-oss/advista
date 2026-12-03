import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { getWalletOverviewForUser } from "@/lib/walletStore";
import { isDemoAccountUser } from "@/lib/strategyReviewService";

export async function GET(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to access Wallet" } },
        { status: 401 }
      );
    }

    const overview = getWalletOverviewForUser(sessionData.user.id);

    return NextResponse.json({
      success: true,
      isDemoMode: isDemoAccountUser(sessionData.user),
      ...overview,
    });
  } catch (error) {
    console.error("GET /api/v1/wallet error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to load wallet overview" } },
      { status: 500 }
    );
  }
}
