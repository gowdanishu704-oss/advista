import { createBuilderDraft } from "@/lib/builderDraftsStore";
import { builderDraftResponse, resolveBuilderDraftRequest } from "@/lib/builderDraftApi";

/** Creates a server-side Campaign Builder draft that holds creatives and the selection. */
export async function POST(request: Request) {
  const ctx = resolveBuilderDraftRequest(request);
  if (!ctx.ok) return ctx.response;
  return builderDraftResponse(createBuilderDraft(ctx.organizationId, ctx.userId), {}, 201);
}
