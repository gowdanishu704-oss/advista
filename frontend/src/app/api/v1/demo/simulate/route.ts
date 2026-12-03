import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { simulateDemoCampaignActivity } from "@/lib/demoSimulatorService";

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
    const result = simulateDemoCampaignActivity({
      user: sessionData.user,
      campaignId: typeof body.campaignId === "string" ? body.campaignId : undefined,
      mode:
        body.mode === "delivery" || body.mode === "leads" || body.mode === "both"
          ? body.mode
          : "both",
    });

    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Demo simulate error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to simulate demo campaign activity" } },
      { status: 500 }
    );
  }
}
