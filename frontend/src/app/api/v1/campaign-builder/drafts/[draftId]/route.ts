import { NextResponse } from "next/server";
import { updateBuilderDraft } from "@/lib/builderDraftsStore";
import { builderDraftResponse, resolveBuilderDraftRequest } from "@/lib/builderDraftApi";

type Ctx = { params: Promise<{ draftId: string }> };

export async function GET(request: Request, context: Ctx) {
  const { draftId } = await context.params;
  const ctx = resolveBuilderDraftRequest(request, draftId);
  if (!ctx.ok) return ctx.response;
  return builderDraftResponse(ctx.draft!);
}

/** Saves the selected creative (or clears it with null). */
export async function PATCH(request: Request, context: Ctx) {
  const { draftId } = await context.params;
  const ctx = resolveBuilderDraftRequest(request, draftId);
  if (!ctx.ok) return ctx.response;

  const body = (await request.json().catch(() => ({}))) as { selectedAssetId?: string | null };
  if (body.selectedAssetId === undefined) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "selectedAssetId is required." } },
      { status: 400 }
    );
  }
  if (body.selectedAssetId !== null) {
    const asset = ctx.draft!.creatives.find((c) => c.id === body.selectedAssetId);
    if (!asset) {
      return NextResponse.json(
        { error: { code: "ASSET_NOT_FOUND", message: "That creative does not belong to this draft." } },
        { status: 404 }
      );
    }
    if (asset.status !== "ready" || !asset.imageUrl) {
      return NextResponse.json(
        { error: { code: "ASSET_NOT_READY", message: "Only ready creatives can be selected." } },
        { status: 400 }
      );
    }
  }
  const updated = updateBuilderDraft(draftId, ctx.organizationId, (d) => ({
    ...d,
    selectedAssetId: body.selectedAssetId ?? null,
  }));
  return builderDraftResponse(updated!);
}
