import { NextResponse } from "next/server";
import { updateBuilderDraft } from "@/lib/builderDraftsStore";
import { regenerateBuilderCreative } from "@/lib/builderCreativeService";
import { builderDraftResponse, resolveBuilderDraftRequest } from "@/lib/builderDraftApi";

type Ctx = { params: Promise<{ draftId: string; assetId: string }> };

/** Regenerates a single AI creative card without touching the others. */
export async function POST(request: Request, context: Ctx) {
  const { draftId, assetId } = await context.params;
  const ctx = resolveBuilderDraftRequest(request, draftId);
  if (!ctx.ok) return ctx.response;

  const draft = ctx.draft!;
  const asset = draft.creatives.find((c) => c.id === assetId);
  if (!asset) {
    return NextResponse.json(
      { error: { code: "ASSET_NOT_FOUND", message: "Creative not found in this draft." } },
      { status: 404 }
    );
  }
  if (asset.source !== "ai") {
    return NextResponse.json(
      { error: { code: "NOT_REGENERABLE", message: "Uploaded creatives cannot be regenerated." } },
      { status: 400 }
    );
  }
  if (!draft.generationInput) {
    return NextResponse.json(
      { error: { code: "NO_GENERATION_INPUT", message: "Generate creatives first." } },
      { status: 400 }
    );
  }

  const next = await regenerateBuilderCreative({ draft, asset, input: draft.generationInput });
  if (next.imageUrl === asset.imageUrl) {
    return NextResponse.json(
      { error: { code: "AI_REGENERATE_FAILED", message: next.errorMessage || "Could not regenerate this creative." } },
      { status: 502 }
    );
  }
  const updated = updateBuilderDraft(draftId, ctx.organizationId, (d) => ({
    ...d,
    creatives: d.creatives.map((c) => (c.id === assetId ? next : c)),
  }));
  return builderDraftResponse(updated!);
}
