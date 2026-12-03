import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { resetAllDemoDataForUser } from "@/lib/demoSimulatorService";

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const result = resetAllDemoDataForUser(sessionData.user);
    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Demo reset error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to reset demo data" } },
      { status: 500 }
    );
  }
}
