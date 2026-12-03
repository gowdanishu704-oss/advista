import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { resolveOrganizationIdForUser } from "@/lib/strategiesStore";
import {
  getBuilderDraft,
  type BuilderDraftRecord,
} from "@/lib/builderDraftsStore";
import { getBuilderCreativeCapabilities } from "@/lib/builderCreativeService";

/** Shared auth + draft lookup for Campaign Builder draft API routes. */
export function resolveBuilderDraftRequest(
  request: Request,
  draftId?: string
):
  | { ok: true; userId: string; organizationId: string; draft: BuilderDraftRecord | null }
  | { ok: false; response: NextResponse } {
  const session = getAuthenticatedSession(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      ),
    };
  }
  const organizationId = resolveOrganizationIdForUser(session.user.id);
  if (!draftId) {
    return { ok: true, userId: session.user.id, organizationId, draft: null };
  }
  const draft = getBuilderDraft(draftId, organizationId);
  if (!draft) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "DRAFT_NOT_FOUND", message: "Campaign draft not found for your organization." } },
        { status: 404 }
      ),
    };
  }
  return { ok: true, userId: session.user.id, organizationId, draft };
}

export function builderDraftResponse(
  draft: BuilderDraftRecord,
  extra: Record<string, unknown> = {},
  status = 200
) {
  return NextResponse.json(
    {
      success: true,
      draft,
      capabilities: getBuilderCreativeCapabilities(),
      ...extra,
    },
    { status }
  );
}
