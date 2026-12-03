import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
} from "@/lib/strategiesStore";
import {
  applyConfirmedAdvisorAction,
  buildPerformanceAdvisorPayload,
  type AdvisorDateRangeKey,
  type RecommendationActionType,
} from "@/lib/performanceAdvisorService";

export async function POST(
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

  if (session.user.role === "viewer") {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN",
          message: "Viewer accounts cannot apply campaign changes.",
        },
      },
      { status: 403 }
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

  const body = (await request.json().catch(() => ({}))) as {
    actionType?: RecommendationActionType;
    recommendationId?: string;
    proposedBudgetInr?: number;
    proposedInterests?: string[];
    proposedQuestionLabel?: string;
    targetCreativeAssetId?: string;
    simulatedOnly?: boolean;
    range?: AdvisorDateRangeKey;
    selectedCampaignId?: string;
  };

  if (!body.actionType || !body.recommendationId) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "actionType and recommendationId are required.",
        },
      },
      { status: 400 }
    );
  }

  const result = applyConfirmedAdvisorAction({
    strategy,
    organizationId: orgId,
    user: session.user,
    actionType: body.actionType,
    recommendationId: body.recommendationId,
    proposedBudgetInr: body.proposedBudgetInr,
    proposedInterests: body.proposedInterests,
    proposedQuestionLabel: body.proposedQuestionLabel,
    targetCreativeAssetId: body.targetCreativeAssetId,
    simulatedOnly: body.simulatedOnly,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: {
          code: result.code,
          message: result.message,
          shortfallInr: result.shortfallInr,
        },
      },
      { status: result.status }
    );
  }

  const payload = await buildPerformanceAdvisorPayload({
    strategy: result.strategy,
    organizationId: orgId,
    user: session.user,
    selectedCampaignId: body.selectedCampaignId,
    rangeKey: body.range || "30d",
  });

  return NextResponse.json({
    success: true,
    simulated: result.simulated,
    message: result.message,
    ...payload,
  });
}
