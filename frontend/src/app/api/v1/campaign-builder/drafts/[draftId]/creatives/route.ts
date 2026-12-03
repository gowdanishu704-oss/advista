import { NextResponse } from "next/server";
import { updateBuilderDraft } from "@/lib/builderDraftsStore";
import {
  generateBuilderCreativeBatch,
  normalizeGenerationInput,
} from "@/lib/builderCreativeService";
import { builderDraftResponse, resolveBuilderDraftRequest } from "@/lib/builderDraftApi";

type Ctx = { params: Promise<{ draftId: string }> };

/**
 * Generates a new batch of (at least three) image creatives from the business
 * description and Campaign Builder context. Earlier creatives are kept.
 */
export async function POST(request: Request, context: Ctx) {
  const { draftId } = await context.params;
  const ctx = resolveBuilderDraftRequest(request, draftId);
  if (!ctx.ok) return ctx.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const normalized = normalizeGenerationInput(body);
  if (!normalized.ok) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", field: "description", message: normalized.message } },
      { status: 400 }
    );
  }

  const result = await generateBuilderCreativeBatch({
    draft: ctx.draft!,
    input: normalized.input,
    userId: ctx.userId,
  });

  if (result.readyCount === 0) {
    updateBuilderDraft(draftId, ctx.organizationId, (d) => ({ ...d, generationInput: normalized.input }));
    return NextResponse.json(
      {
        error: {
          code: "AI_IMAGE_GENERATION_FAILED",
          message:
            result.firstError ||
            "The AI image service did not return any creatives. Please retry or upload your own creative.",
        },
      },
      { status: 502 }
    );
  }

  const readyAssets = result.assets.filter((a) => a.status === "ready");
  const updated = updateBuilderDraft(draftId, ctx.organizationId, (d) => {
    const currentSelectionValid = d.creatives.some(
      (c) => c.id === d.selectedAssetId && c.status === "ready"
    );
    return {
      ...d,
      generationInput: normalized.input,
      creatives: [...d.creatives, ...readyAssets],
      selectedAssetId: currentSelectionValid ? d.selectedAssetId : readyAssets[0].id,
    };
  });

  return builderDraftResponse(updated!, {
    generatedAssetIds: readyAssets.map((a) => a.id),
    partialFailure: result.readyCount < result.assets.length ? result.firstError : null,
  });
}
