import { NextResponse } from "next/server";
import { getStrategyForOrganization } from "@/lib/strategiesStore";
import { newBuilderId, updateBuilderDraft } from "@/lib/builderDraftsStore";
import { builderDraftResponse, resolveBuilderDraftRequest } from "@/lib/builderDraftApi";

type Ctx = { params: Promise<{ draftId: string }> };

/**
 * Imports the selected creative of an AI Smart Campaigns strategy (owned by the
 * same organization) into a Campaign Builder draft, so "Open in Campaign Builder"
 * carries the chosen creative without re-uploading.
 */
export async function POST(request: Request, context: Ctx) {
  const { draftId } = await context.params;
  const ctx = resolveBuilderDraftRequest(request, draftId);
  if (!ctx.ok) return ctx.response;

  const body = (await request.json().catch(() => ({}))) as { strategyId?: string };
  const strategy = body.strategyId
    ? getStrategyForOrganization(body.strategyId, ctx.organizationId)
    : null;
  if (!strategy) {
    return NextResponse.json(
      { error: { code: "STRATEGY_NOT_FOUND", message: "Strategy not found for your organization." } },
      { status: 404 }
    );
  }
  const asset = (strategy.creativeAssets || []).find(
    (a) => a.id === strategy.creativeStudio?.selectedAssetId && a.status === "ready" && a.imageUrl
  );
  if (!asset) {
    return builderDraftResponse(ctx.draft!);
  }

  const existing = ctx.draft!.creatives.find((c) => c.imageUrl === asset.imageUrl);
  const struct = strategy.structuredStrategy;
  const now = new Date().toISOString();
  const importedId = existing?.id || newBuilderId("bca");
  const updated = updateBuilderDraft(draftId, ctx.organizationId, (d) => ({
    ...d,
    selectedAssetId: importedId,
    creatives: existing
      ? d.creatives
      : [
          ...d.creatives,
          {
            id: importedId,
            draftId,
            organizationId: ctx.organizationId,
            userId: ctx.userId,
            source: asset.source === "upload" ? "upload" : "ai",
            generationMode:
              asset.source === "upload" ? "upload" : asset.provider === "advista-demo" ? "demo" : "ai",
            batchId: null,
            title: asset.conceptName,
            description: asset.description,
            headline: struct?.selectedHeadline || struct?.headlineOptions?.[0] || strategy.title,
            primaryText: struct?.primaryAdCopy || "",
            visualDirection: asset.description,
            imageUrl: asset.imageUrl,
            mimeType: asset.mimeType || "image/png",
            width: asset.width ?? null,
            height: asset.height ?? null,
            fileName: null,
            status: "ready",
            errorMessage: null,
            provider: asset.provider || null,
            model: asset.model || null,
            promptUsed: asset.promptUsed || null,
            previousVersions: [],
            createdAt: now,
            updatedAt: now,
          },
        ],
  }));
  return builderDraftResponse(updated!);
}
