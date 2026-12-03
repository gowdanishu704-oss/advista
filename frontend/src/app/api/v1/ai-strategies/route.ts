import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  buildBudgetScheduleFromBrief,
  createStrategyBriefRecord,
  listStrategiesForOrganization,
  resolveOrganizationIdForUser,
  updateStrategyRecord,
  validateBriefBudget,
  type StrategyPrimaryGoal,
  type TargetLocationBrief,
} from "@/lib/strategiesStore";
import {
  extractLocationFromDescription,
  generateMetaAiStrategy,
  getAiServiceCapabilities,
  searchMetaTargetingLocations,
} from "@/lib/aiStrategyService";
import { getBusinessProfileByUserId } from "@/lib/businessStore";

const ALLOWED_GOALS = new Set<StrategyPrimaryGoal>([
  "Lead generation",
  "Engagement",
  "Awareness",
  "Traffic",
]);

function normalizeBriefInput(body: Record<string, unknown>) {
  const description =
    typeof body.businessDescription === "string"
      ? body.businessDescription.trim()
      : "";
  const rawGoal = (typeof body.goal === "string" ? body.goal.trim() : "") as StrategyPrimaryGoal;
  const goal: StrategyPrimaryGoal = ALLOWED_GOALS.has(rawGoal)
    ? rawGoal
    : "Lead generation";

  const rawLoc = body.targetLocation;
  let targetLocation: TargetLocationBrief;
  if (rawLoc && typeof rawLoc === "object" && !Array.isArray(rawLoc)) {
    const locObj = rawLoc as Record<string, unknown>;
    const rawText =
      typeof locObj.rawText === "string"
        ? locObj.rawText.trim()
        : typeof locObj.displayName === "string"
          ? locObj.displayName.trim()
          : "";
    const displayName =
      typeof locObj.displayName === "string" && locObj.displayName.trim()
        ? locObj.displayName.trim()
        : rawText;
    const isMetaValidated =
      locObj.status === "validated" &&
      typeof locObj.metaTargetingKey === "string" &&
      locObj.metaTargetingKey.trim().length > 0;
    targetLocation = {
      rawText,
      displayName,
      city: typeof locObj.city === "string" ? locObj.city.trim() : undefined,
      state: typeof locObj.state === "string" ? locObj.state.trim() : undefined,
      region: typeof locObj.region === "string" ? locObj.region.trim() : undefined,
      countryCode:
        typeof locObj.countryCode === "string" ? locObj.countryCode.trim() : null,
      locationType:
        typeof locObj.locationType === "string" ? locObj.locationType.trim() : null,
      metaTargetingKey: isMetaValidated ? String(locObj.metaTargetingKey).trim() : null,
      status: isMetaValidated ? "validated" : "pending_meta_validation",
    };
  } else {
    const locText = typeof rawLoc === "string" ? rawLoc.trim() : "";
    targetLocation = {
      rawText: locText,
      displayName: locText,
      metaTargetingKey: null,
      status: "pending_meta_validation",
    };
  }

  return { description, goal, targetLocation };
}

function validateMeaningfulDescription(description: string) {
  const words = description.split(/\s+/).filter(Boolean);
  if (description.length < 20 || words.length < 4) {
    return "Please describe your business, target audience, and goals in a bit more detail (at least 20 characters).";
  }
  return null;
}

/**
 * Uses the location the client typed when given; otherwise extracts one from the
 * business description (verified against Meta when location search is configured).
 * Returns null when no location can be determined, so the client is asked for it.
 */
async function resolveTargetLocation(
  provided: TargetLocationBrief,
  description: string
): Promise<TargetLocationBrief | null> {
  if (provided.displayName && provided.displayName.length >= 2) {
    return provided;
  }
  const extracted = extractLocationFromDescription(description);
  if (!extracted) return null;

  const search = await searchMetaTargetingLocations(extracted);
  const verified = search.results[0];
  if (verified && verified.metaTargetingKey) {
    return {
      rawText: extracted,
      displayName: verified.displayName,
      city: verified.city,
      state: verified.state,
      region: verified.region,
      countryCode: verified.countryCode,
      locationType: verified.locationType,
      metaTargetingKey: verified.metaTargetingKey,
      status: "validated",
    };
  }
  return {
    rawText: extracted,
    displayName: extracted,
    metaTargetingKey: null,
    status: "pending_meta_validation",
  };
}

export async function GET(request: Request) {
  const session = getAuthenticatedSession(request);
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  const orgId = resolveOrganizationIdForUser(session.user.id);
  const strategies = listStrategiesForOrganization(orgId, 20);
  const capabilities = getAiServiceCapabilities();

  return NextResponse.json({
    success: true,
    organizationId: orgId,
    strategies,
    capabilities,
  });
}

export async function POST(request: Request) {
  const session = getAuthenticatedSession(request);
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON request body." } },
      { status: 400 }
    );
  }

  const { description, goal, targetLocation: providedLocation } =
    normalizeBriefInput(body);
  const validationError = validateMeaningfulDescription(description);
  if (validationError) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: validationError } },
      { status: 400 }
    );
  }

  // Optional brief budget (AI Smart Campaigns Step 1). Older clients omit it.
  const hasBudget =
    body.totalBudgetInr !== undefined || body.durationDays !== undefined;
  const totalBudgetInr = Math.round(Number(body.totalBudgetInr));
  const durationDays = Math.round(Number(body.durationDays));
  if (hasBudget) {
    const budgetError = validateBriefBudget(totalBudgetInr, durationDays);
    if (budgetError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            field: "budget",
            message: budgetError,
          },
        },
        { status: 400 }
      );
    }
  }

  const targetLocation = await resolveTargetLocation(
    providedLocation,
    description
  );
  if (!targetLocation) {
    const profileCity = getBusinessProfileByUserId(session.user.id)?.city?.trim();
    return NextResponse.json(
      {
        error: {
          code: "LOCATION_REQUIRED",
          field: "location",
          message:
            "We couldn't find where you want to advertise in your description. Please tell us the city or area.",
          suggestedLocation: profileCity || null,
        },
      },
      { status: 422 }
    );
  }

  const orgId = resolveOrganizationIdForUser(session.user.id);
  const mode = body.mode === "draft" ? "draft" : "generate";

  const created = createStrategyBriefRecord({
    organizationId: orgId,
    userId: session.user.id,
    title: typeof body.title === "string" ? body.title : undefined,
    businessDescription: description,
    goal,
    targetLocation,
    status: mode === "draft" ? "Draft" : "Generating",
  });

  if (hasBudget) {
    updateStrategyRecord(created.id, orgId, {
      budgetSchedule: buildBudgetScheduleFromBrief({
        totalBudgetInr,
        durationDays,
      }),
    });
  }

  if (mode === "draft") {
    return NextResponse.json(
      {
        success: true,
        strategy: created,
        capabilities: getAiServiceCapabilities(),
      },
      { status: 201 }
    );
  }

  const aiResult = await generateMetaAiStrategy({
    businessDescription: description,
    goal,
    targetLocation,
    totalBudgetInr: hasBudget ? totalBudgetInr : undefined,
    durationDays: hasBudget ? durationDays : undefined,
  });

  if (!aiResult.success) {
    const failedRecord = updateStrategyRecord(created.id, orgId, {
      status: "Failed",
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
        strategy: failedRecord || created,
        error: {
          code: aiResult.code,
          message: aiResult.message,
          missingEnvVars: aiResult.missingEnvVars,
        },
      },
      { status: aiResult.statusCode }
    );
  }

  const completed = updateStrategyRecord(created.id, orgId, {
    status: "Generated",
    aiProvider: aiResult.provider,
    aiModel: aiResult.model,
    aiError: null,
    structuredStrategy: aiResult.strategy,
    ...(hasBudget
      ? {
          budgetSchedule: buildBudgetScheduleFromBrief({
            totalBudgetInr,
            durationDays,
            budgetAllocationApproach:
              aiResult.strategy.budgetRecommendations.splitGuidance,
          }),
        }
      : {}),
  });

  return NextResponse.json(
    {
      success: true,
      strategy: completed || created,
    },
    { status: 201 }
  );
}
