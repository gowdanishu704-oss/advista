import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getCreativeStudioState,
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
  updateStrategyRecord,
} from "@/lib/strategiesStore";
import {
  buildCreativeStudioPayload,
  generateAdCopyVariationsWithAi,
} from "@/lib/aiCreativeService";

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
    toneOrFocus?: string;
  };

  const result = await generateAdCopyVariationsWithAi({
    strategy,
    toneOrFocus: body.toneOrFocus?.trim(),
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: {
          code: result.code,
          message: result.message,
          missingEnvVars: result.missingEnvVars,
        },
      },
      { status: result.status }
    );
  }

  const currentStudio = getCreativeStudioState(strategy);
  const updated = updateStrategyRecord(strategy.id, orgId, {
    creativeStudio: {
      ...currentStudio,
      copyVariations: result.variations,
      updatedAt: new Date().toISOString(),
    },
  });

  return NextResponse.json({
    success: true,
    variations: result.variations,
    strategy: updated || strategy,
    ...buildCreativeStudioPayload(updated || strategy),
  });
}
