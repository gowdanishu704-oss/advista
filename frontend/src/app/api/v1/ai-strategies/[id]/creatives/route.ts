import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  appendCreativeAssetsToStrategy,
  getCreativeStudioState,
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
  rollbackCreativeAssetVersion,
  updateStrategyRecord,
  type CreativeFormat,
  type EditableStrategySection,
} from "@/lib/strategiesStore";
import {
  buildCreativeStudioPayload,
  generateStrategyCreativeAssets,
} from "@/lib/aiCreativeService";
import {
  AD_COPY_LIMITS,
  getSupportedCtasForObjective,
  isPlacementValidForFormat,
  resolveValidPlacementForFormat,
} from "@/lib/creativeStudioRules";

const ALLOWED_FORMATS: CreativeFormat[] = [
  "Square 1:1",
  "Portrait 4:5",
  "Vertical 9:16",
];

function unauthorizedResponse() {
  return NextResponse.json(
    { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
    { status: 401 }
  );
}

function notFoundResponse() {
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

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = getAuthenticatedSession(request);
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  const orgId = resolveOrganizationIdForUser(session.user.id);
  const strategy = getStrategyForOrganization(id, orgId);
  if (!strategy) return notFoundResponse();

  return NextResponse.json({
    success: true,
    strategy,
    ...buildCreativeStudioPayload(strategy),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = getAuthenticatedSession(request);
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  const orgId = resolveOrganizationIdForUser(session.user.id);
  const strategy = getStrategyForOrganization(id, orgId);
  if (!strategy) return notFoundResponse();

  const body = (await request.json().catch(() => ({}))) as {
    format?: CreativeFormat;
    placement?: string;
    customPrompt?: string;
  };

  const currentStudio = getCreativeStudioState(strategy);
  const requestedFormat =
    body.format && ALLOWED_FORMATS.includes(body.format)
      ? body.format
      : currentStudio.format;
  const validPlacement = resolveValidPlacementForFormat(
    requestedFormat,
    body.placement || currentStudio.placement
  );

  const result = await generateStrategyCreativeAssets({
    strategy,
    userId: session.user.id,
    format: requestedFormat,
    placement: validPlacement,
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
        ...buildCreativeStudioPayload(strategy),
      },
      { status: result.status }
    );
  }

  const firstNewReady = result.assets.find((a) => a.status === "ready");
  const updated = appendCreativeAssetsToStrategy(strategy.id, orgId, result.assets, {
    format: result.format,
    placement: result.placement,
    lastCustomPrompt: body.customPrompt?.trim() || undefined,
    selectedAssetId: currentStudio.selectedAssetId || firstNewReady?.id || null,
  });

  if (!updated) return notFoundResponse();

  return NextResponse.json({
    success: true,
    generatedAssets: result.assets,
    strategy: updated,
    ...buildCreativeStudioPayload(updated),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = getAuthenticatedSession(request);
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  const orgId = resolveOrganizationIdForUser(session.user.id);
  const strategy = getStrategyForOrganization(id, orgId);
  if (!strategy) return notFoundResponse();

  const body = (await request.json().catch(() => ({}))) as {
    selectedAssetId?: string | null;
    format?: CreativeFormat;
    placement?: string;
    primaryAdCopy?: string;
    selectedHeadline?: string;
    selectedCta?: string;
    rollbackAsset?: {
      assetId: string;
      versionIndex?: number;
    };
  };

  if (body.rollbackAsset?.assetId) {
    const rolled = rollbackCreativeAssetVersion(
      strategy.id,
      orgId,
      body.rollbackAsset.assetId,
      body.rollbackAsset.versionIndex ?? 0
    );
    if (!rolled) {
      return NextResponse.json(
        {
          error: {
            code: "ROLLBACK_NOT_FOUND",
            message: "Unable to restore previous creative version.",
          },
        },
        { status: 400 }
      );
    }
    return NextResponse.json({
      success: true,
      strategy: rolled,
      ...buildCreativeStudioPayload(rolled),
    });
  }

  const currentStudio = getCreativeStudioState(strategy);
  const assets = Array.isArray(strategy.creativeAssets)
    ? strategy.creativeAssets
    : [];

  let nextFormat = currentStudio.format;
  if (body.format !== undefined) {
    if (!ALLOWED_FORMATS.includes(body.format)) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_FORMAT",
            message: "Supported formats are Square 1:1, Portrait 4:5, and Vertical 9:16.",
          },
        },
        { status: 400 }
      );
    }
    nextFormat = body.format;
  }

  let nextPlacement = resolveValidPlacementForFormat(
    nextFormat,
    currentStudio.placement
  );
  if (body.placement !== undefined) {
    if (!isPlacementValidForFormat(nextFormat, body.placement)) {
      nextPlacement = resolveValidPlacementForFormat(nextFormat, body.placement);
    } else {
      nextPlacement = body.placement;
    }
  }

  let nextSelectedAssetId = currentStudio.selectedAssetId;
  if (body.selectedAssetId !== undefined) {
    if (body.selectedAssetId === null) {
      nextSelectedAssetId = null;
    } else {
      const targetAsset = assets.find(
        (a) => a.id === body.selectedAssetId && a.organizationId === orgId
      );
      if (!targetAsset) {
        return NextResponse.json(
          {
            error: {
              code: "ASSET_NOT_FOUND",
              message: "Selected creative asset does not belong to this strategy.",
            },
          },
          { status: 404 }
        );
      }
      if (targetAsset.status !== "ready" || !targetAsset.imageUrl) {
        return NextResponse.json(
          {
            error: {
              code: "ASSET_NOT_READY",
              message: "Only ready creative assets can be selected.",
            },
          },
          { status: 400 }
        );
      }
      nextSelectedAssetId = targetAsset.id;
    }
  }

  let nextStructured = strategy.structuredStrategy;
  let nextEditedSections = strategy.userEditedSections || [];

  const wantsCopyPatch =
    body.primaryAdCopy !== undefined ||
    body.selectedHeadline !== undefined ||
    body.selectedCta !== undefined;

  if (wantsCopyPatch) {
    const primaryText =
      body.primaryAdCopy !== undefined
        ? body.primaryAdCopy.trim()
        : nextStructured?.primaryAdCopy || "";
    const headline =
      body.selectedHeadline !== undefined
        ? body.selectedHeadline.trim()
        : nextStructured?.selectedHeadline || nextStructured?.headlineOptions?.[0] || "";
    const cta =
      body.selectedCta !== undefined
        ? body.selectedCta.trim()
        : nextStructured?.selectedCta || nextStructured?.ctaSuggestions?.[0] || "Learn More";

    if (primaryText.length > AD_COPY_LIMITS.primaryTextHardMax) {
      return NextResponse.json(
        {
          error: {
            code: "PRIMARY_TEXT_TOO_LONG",
            message: `Primary text must be at most ${AD_COPY_LIMITS.primaryTextHardMax} characters.`,
          },
        },
        { status: 400 }
      );
    }

    if (headline.length > AD_COPY_LIMITS.headlineHardMax) {
      return NextResponse.json(
        {
          error: {
            code: "HEADLINE_TOO_LONG",
            message: `Headline must be at most ${AD_COPY_LIMITS.headlineHardMax} characters.`,
          },
        },
        { status: 400 }
      );
    }

    const destination =
      nextStructured?.leadGenerationApproach?.recommendedChannel || null;
    const supportedCtas = getSupportedCtasForObjective(strategy.goal, destination);
    const resolvedCta = supportedCtas.includes(cta) ? cta : supportedCtas[0];

    if (nextStructured) {
      const nextHeadlines = headline
        ? [
            headline,
            ...(nextStructured.headlineOptions || []).filter((h) => h !== headline),
          ].slice(0, 6)
        : nextStructured.headlineOptions;

      const nextCtas = [
        resolvedCta,
        ...(nextStructured.ctaSuggestions || []).filter((c) => c !== resolvedCta),
      ];

      nextStructured = {
        ...nextStructured,
        primaryAdCopy: primaryText,
        selectedHeadline: headline,
        headlineOptions: nextHeadlines,
        selectedCta: resolvedCta,
        ctaSuggestions: nextCtas,
      };
    }

    const editedSet = new Set<EditableStrategySection>(nextEditedSections);
    editedSet.add("copy");
    nextEditedSections = Array.from(editedSet);
  }

  const updated = updateStrategyRecord(strategy.id, orgId, {
    structuredStrategy: nextStructured,
    userEditedSections: nextEditedSections,
    creativeStudio: {
      ...currentStudio,
      format: nextFormat,
      placement: nextPlacement,
      selectedAssetId: nextSelectedAssetId,
      updatedAt: new Date().toISOString(),
    },
  });

  if (!updated) return notFoundResponse();

  return NextResponse.json({
    success: true,
    strategy: updated,
    ...buildCreativeStudioPayload(updated),
  });
}
