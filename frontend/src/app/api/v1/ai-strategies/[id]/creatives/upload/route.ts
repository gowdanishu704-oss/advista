import crypto from "crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  appendCreativeAssetsToStrategy,
  getCreativeStudioState,
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
  type CreativeAssetRecord,
  type CreativeFormat,
} from "@/lib/strategiesStore";
import {
  buildCreativeStudioPayload,
  saveCreativeBufferToDisk,
  validateUploadedCreativeBuffer,
} from "@/lib/aiCreativeService";
import {
  CREATIVE_UPLOAD_RULES,
  resolveValidPlacementForFormat,
} from "@/lib/creativeStudioRules";

const ALLOWED_FORMATS: CreativeFormat[] = [
  "Square 1:1",
  "Portrait 4:5",
  "Vertical 9:16",
];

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

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: { code: "FILE_REQUIRED", message: "Please select an image file to upload." } },
        { status: 400 }
      );
    }

    if (
      file.type &&
      !(CREATIVE_UPLOAD_RULES.acceptedMimeTypes as readonly string[]).includes(file.type)
    ) {
      return NextResponse.json(
        {
          error: {
            code: "UNSUPPORTED_FILE_TYPE",
            message: "Only PNG, JPG/JPEG, and WebP creative images are supported.",
          },
        },
        { status: 400 }
      );
    }

    const currentStudio = getCreativeStudioState(strategy);
    const rawFormat = formData.get("format");
    const expectedFormat =
      typeof rawFormat === "string" &&
      ALLOWED_FORMATS.includes(rawFormat as CreativeFormat)
        ? (rawFormat as CreativeFormat)
        : currentStudio.format;

    const rawPlacement = formData.get("placement");
    const placement = resolveValidPlacementForFormat(
      expectedFormat,
      typeof rawPlacement === "string" ? rawPlacement : currentStudio.placement
    );

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateUploadedCreativeBuffer({
      buffer,
      declaredMime: file.type,
      expectedFormat,
    });

    if (!validation.ok) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_CREATIVE_IMAGE",
            message: validation.message,
          },
        },
        { status: 400 }
      );
    }

    const imageUrl = saveCreativeBufferToDisk({
      strategyId: strategy.id,
      buffer,
      extension: validation.info.extension,
    });

    const existingCount = Array.isArray(strategy.creativeAssets)
      ? strategy.creativeAssets.length
      : 0;
    const rawName = formData.get("conceptName");
    const rawDesc = formData.get("description");
    const cleanedFilename = file.name.replace(/\.[^/.]+$/, "").trim();
    const conceptName =
      typeof rawName === "string" && rawName.trim()
        ? rawName.trim().slice(0, 80)
        : cleanedFilename
          ? cleanedFilename.slice(0, 60)
          : "Custom Uploaded Creative";
    const description =
      typeof rawDesc === "string" && rawDesc.trim()
        ? rawDesc.trim().slice(0, 220)
        : `Uploaded creative (${validation.info.width}×${validation.info.height} px • ${validation.info.extension.toUpperCase()}) ready for ${placement}.`;

    const now = new Date().toISOString();
    const asset: CreativeAssetRecord = {
      id: `crt_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
      strategyId: strategy.id,
      organizationId: orgId,
      userId: session.user.id,
      conceptNumberLabel: `Upload ${String(existingCount + 1).padStart(2, "0")}`,
      conceptName,
      description,
      imageUrl,
      mimeType: validation.info.mimeType,
      width: validation.info.width,
      height: validation.info.height,
      aspectRatio: validation.aspectRatio,
      placement,
      source: "upload",
      status: "ready",
      promptUsed: null,
      provider: null,
      model: null,
      errorMessage: null,
      previousVersions: [],
      createdAt: now,
      updatedAt: now,
    };

    const updated = appendCreativeAssetsToStrategy(strategy.id, orgId, [asset], {
      selectedAssetId: asset.id,
      format: expectedFormat,
      placement,
    });

    if (!updated) {
      return NextResponse.json(
        { error: { code: "SAVE_FAILED", message: "Failed to save uploaded creative to strategy." } },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      asset,
      aspectWarning: validation.aspectWarning || null,
      strategy: updated,
      ...buildCreativeStudioPayload(updated),
    });
  } catch (err) {
    console.error("Creative Studio upload failed:", err);
    return NextResponse.json(
      {
        error: {
          code: "UPLOAD_ERROR",
          message: "Failed to process uploaded creative image.",
        },
      },
      { status: 500 }
    );
  }
}
