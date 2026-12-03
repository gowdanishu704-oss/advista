import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getCreativeStudioState,
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
  updateSingleCreativeAsset,
  type CreativeFormat,
} from "@/lib/strategiesStore";
import {
  buildCreativeStudioPayload,
  regenerateSingleCreativeImage,
} from "@/lib/aiCreativeService";
import { resolveValidPlacementForFormat } from "@/lib/creativeStudioRules";

const ALLOWED_FORMATS: CreativeFormat[] = [
  "Square 1:1",
  "Portrait 4:5",
  "Vertical 9:16",
];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const session = getAuthenticatedSession(request);
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  const { id, assetId } = await context.params;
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

  const assets = Array.isArray(strategy.creativeAssets)
    ? strategy.creativeAssets
    : [];
  const targetAsset = assets.find(
    (a) => a.id === assetId && a.organizationId === orgId
  );
  if (!targetAsset) {
    return NextResponse.json(
      {
        error: {
          code: "ASSET_NOT_FOUND",
          message: "Creative asset not found for this strategy.",
        },
      },
      { status: 404 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    format?: CreativeFormat;
    placement?: string;
    customPrompt?: string;
  };

  const currentStudio = getCreativeStudioState(strategy);
  const format =
    body.format && ALLOWED_FORMATS.includes(body.format)
      ? body.format
      : currentStudio.format;
  const placement = resolveValidPlacementForFormat(
    format,
    body.placement || currentStudio.placement
  );

  const result = await regenerateSingleCreativeImage({
    strategy,
    asset: targetAsset,
    format,
    placement,
    customPrompt: body.customPrompt?.trim(),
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

  const updated = updateSingleCreativeAsset(
    strategy.id,
    orgId,
    assetId,
    () => result.updatedAsset,
    { format, placement }
  );

  if (!updated) {
    return NextResponse.json(
      { error: { code: "UPDATE_FAILED", message: "Failed to persist regenerated creative." } },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    asset: result.updatedAsset,
    strategy: updated,
    ...buildCreativeStudioPayload(updated),
  });
}
