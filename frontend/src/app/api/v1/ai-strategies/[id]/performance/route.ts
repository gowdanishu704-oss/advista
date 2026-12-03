import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
} from "@/lib/strategiesStore";
import {
  buildPerformanceAdvisorPayload,
  type AdvisorDateRangeKey,
} from "@/lib/performanceAdvisorService";

const ALLOWED_RANGES = new Set<AdvisorDateRangeKey>([
  "7d",
  "14d",
  "30d",
  "90d",
  "custom",
]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = getAuthenticatedSession(request);
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const orgId = resolveOrganizationIdForUser(session.user.id);
  const strategy = getStrategyForOrganization(id, orgId);
  if (!strategy) {
    return NextResponse.json(
      {
        error: {
          code: "STRATEGY_NOT_FOUND",
          message: "Strategy not found for your organization.",
        },
      },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawRange = (searchParams.get("range") || "30d") as AdvisorDateRangeKey;
  const rangeKey: AdvisorDateRangeKey = ALLOWED_RANGES.has(rawRange)
    ? rawRange
    : "30d";
  const selectedCampaignId = searchParams.get("campaignId");
  const customStart = searchParams.get("startDate");
  const customEnd = searchParams.get("endDate");

  const payload = await buildPerformanceAdvisorPayload({
    strategy,
    organizationId: orgId,
    user: session.user,
    selectedCampaignId,
    rangeKey,
    customStart,
    customEnd,
  });

  return NextResponse.json({
    success: true,
    ...payload,
  });
}
