import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { searchMetaTargetingLocations } from "@/lib/aiStrategyService";

export async function GET(request: Request) {
  const session = getAuthenticatedSession(request);
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || "";
  const data = await searchMetaTargetingLocations(query);

  return NextResponse.json({
    success: true,
    ...data,
  });
}
