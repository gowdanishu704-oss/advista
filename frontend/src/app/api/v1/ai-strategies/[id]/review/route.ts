import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
} from "@/lib/strategiesStore";
import {
  buildReviewScreenState,
  prepareOrUpdateLinkedCampaignDraft,
  updateReviewCopyOrBudget,
} from "@/lib/strategyReviewService";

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

  return NextResponse.json({
    success: true,
    ...buildReviewScreenState(strategy, session.user),
  });
}

export async function PATCH(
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

  const body = (await request.json().catch(() => ({}))) as {
    section?: "copy" | "budget" | "prepare_draft";
    data?: Record<string, unknown>;
  };

  if (body.section === "prepare_draft") {
    const { campaign, strategy: drafted } = prepareOrUpdateLinkedCampaignDraft({
      strategy,
      organizationId: orgId,
      userId: session.user.id,
    });
    return NextResponse.json({
      success: true,
      linkedCampaign: campaign,
      ...buildReviewScreenState(drafted, session.user),
    });
  }

  if (body.section !== "copy" && body.section !== "budget") {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_SECTION",
          message: "Supported review edit sections are copy, budget, and prepare_draft.",
        },
      },
      { status: 400 }
    );
  }

  const result = updateReviewCopyOrBudget({
    strategy,
    organizationId: orgId,
    section: body.section,
    data: (body.data || {}) as Parameters<typeof updateReviewCopyOrBudget>[0]["data"],
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: result.message } },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    ...buildReviewScreenState(result.strategy, session.user),
  });
}
