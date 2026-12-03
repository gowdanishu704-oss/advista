import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  buildDefaultAudienceLeadConfig,
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
} from "@/lib/strategiesStore";
import {
  buildAudienceScreenCapabilities,
  validateAndSaveAudienceLeadConfig,
  type AudienceSaveInput,
} from "@/lib/metaTargetingService";

export async function GET(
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

  return NextResponse.json({
    success: true,
    strategy,
    audienceConfig: buildDefaultAudienceLeadConfig(strategy),
    capabilities: buildAudienceScreenCapabilities(strategy, session.user.id),
  });
}

export async function PATCH(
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

  const body = (await request.json().catch(() => null)) as AudienceSaveInput | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Invalid audience configuration payload.",
        },
      },
      { status: 400 }
    );
  }

  const result = validateAndSaveAudienceLeadConfig({
    strategy,
    organizationId: orgId,
    userId: session.user.id,
    input: body,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: {
          code: result.code,
          message: result.message,
          fieldErrors: result.fieldErrors,
        },
      },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    strategy: result.strategy,
    audienceConfig: result.audienceConfig,
    capabilities: result.capabilities,
  });
}
