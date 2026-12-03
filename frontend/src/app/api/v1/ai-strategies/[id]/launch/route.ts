import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
} from "@/lib/strategiesStore";
import {
  buildReviewScreenState,
  executeConfirmedMetaCampaignLaunch,
  prepareOrUpdateLinkedCampaignDraft,
} from "@/lib/strategyReviewService";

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
          message: "Viewer accounts cannot submit campaigns.",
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
    mode?: "prepare_draft" | "confirm_submit";
    idempotencyKey?: string;
  };

  if (body.mode === "prepare_draft") {
    const { campaign, strategy: drafted } = prepareOrUpdateLinkedCampaignDraft({
      strategy,
      organizationId: orgId,
      userId: session.user.id,
    });
    return NextResponse.json({
      success: true,
      mode: "prepare_draft",
      campaign,
      ...buildReviewScreenState(drafted, session.user),
    });
  }

  const launchResult = await executeConfirmedMetaCampaignLaunch({
    strategy,
    organizationId: orgId,
    user: session.user,
    idempotencyKey: body.idempotencyKey,
  });

  if (!launchResult.ok) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: launchResult.code,
          message: launchResult.message,
        },
        ...buildReviewScreenState(launchResult.strategy, session.user),
      },
      { status: launchResult.status }
    );
  }

  return NextResponse.json({
    success: true,
    duplicate: launchResult.duplicate,
    submissionStatus: launchResult.submissionStatus,
    campaign: launchResult.campaign,
    ...buildReviewScreenState(launchResult.strategy, session.user),
  });
}
