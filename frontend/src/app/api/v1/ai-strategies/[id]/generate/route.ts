import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  getStrategyForOrganization,
  mergeStrategyPreservingUserEdits,
  resolveOrganizationIdForUser,
  updateStrategyRecord,
  type StrategyVersionSnapshot,
} from "@/lib/strategiesStore";
import {
  generateMetaAiStrategy,
  getSupportedLeadDestinations,
} from "@/lib/aiStrategyService";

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
  const existing = getStrategyForOrganization(id, orgId);
  if (!existing) {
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

  if (existing.status === "Generating") {
    return NextResponse.json(
      {
        error: {
          code: "GENERATION_IN_PROGRESS",
          message: "Strategy generation is already running.",
        },
      },
      { status: 409 }
    );
  }

  // Snapshot previous generated strategy cleanly before regenerating
  const previousVersions: StrategyVersionSnapshot[] = Array.isArray(
    existing.previousVersions
  )
    ? [...existing.previousVersions]
    : [];

  if (existing.status === "Generated" && existing.structuredStrategy) {
    previousVersions.unshift({
      version: existing.version || 1,
      structuredStrategy: existing.structuredStrategy,
      targetLocation: existing.targetLocation,
      aiProvider: existing.aiProvider,
      aiModel: existing.aiModel,
      savedAt: existing.updatedAt,
    });
  }

  const approvedSummaryLines: string[] = [];
  if (
    existing.userEditedSections?.includes("targeting") &&
    existing.structuredStrategy
  ) {
    approvedSummaryLines.push(
      `- Approved location: ${existing.targetLocation.displayName}, Age ${existing.structuredStrategy.targetAudienceSuggestions.ageRange.min}-${existing.structuredStrategy.targetAudienceSuggestions.ageRange.max}`
    );
  }
  if (
    existing.userEditedSections?.includes("budget") &&
    existing.structuredStrategy
  ) {
    approvedSummaryLines.push(
      `- Approved daily budget: INR ${existing.structuredStrategy.budgetRecommendations.suggestedDailyBudgetInr}`
    );
  }

  updateStrategyRecord(id, orgId, {
    status: "Generating",
    aiError: null,
  });

  const aiResult = await generateMetaAiStrategy({
    businessDescription: existing.businessDescription,
    goal: existing.goal,
    targetLocation: existing.targetLocation,
    approvedEditsSummary: approvedSummaryLines.join("\n") || undefined,
    totalBudgetInr: existing.budgetSchedule?.totalBudgetInr,
    durationDays: existing.budgetSchedule?.durationDays,
  });

  if (!aiResult.success) {
    // Restore previous status if regeneration failed, preserving previous generated output if any
    const hadPreviousGenerated =
      existing.status === "Generated" && existing.structuredStrategy;
    const updatedOnError = updateStrategyRecord(id, orgId, {
      status: hadPreviousGenerated ? "Generated" : "Failed",
      aiError: {
        code: aiResult.code,
        message: aiResult.message,
        missingEnvVars: aiResult.missingEnvVars,
        occurredAt: new Date().toISOString(),
      },
    });
    return NextResponse.json(
      {
        success: false,
        strategy: updatedOnError,
        error: {
          code: aiResult.code,
          message: aiResult.message,
          missingEnvVars: aiResult.missingEnvVars,
        },
      },
      { status: aiResult.statusCode }
    );
  }

  const mergedStrategy = mergeStrategyPreservingUserEdits(
    existing,
    aiResult.strategy
  );

  const completed = updateStrategyRecord(id, orgId, {
    status: "Generated",
    version:
      existing.status === "Generated" ? (existing.version || 1) + 1 : 1,
    previousVersions: previousVersions.slice(0, 10),
    aiProvider: aiResult.provider,
    aiModel: aiResult.model,
    aiError: null,
    structuredStrategy: mergedStrategy,
  });

  return NextResponse.json({
    success: true,
    strategy: completed,
    supportedLeadDestinations: getSupportedLeadDestinations(
      session.user.id,
      existing.goal
    ),
  });
}
