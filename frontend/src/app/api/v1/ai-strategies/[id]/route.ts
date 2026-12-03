import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import {
  deleteStrategyForOrganization,
  getStrategyForOrganization,
  resolveOrganizationIdForUser,
  restoreStrategyVersion,
  updateStrategyRecord,
  type AudienceModeOption,
  type EditableStrategySection,
  type StructuredAiStrategy,
  type TargetLocationBrief,
} from "@/lib/strategiesStore";
import {
  getAiServiceCapabilities,
  getSupportedLeadDestinations,
} from "@/lib/aiStrategyService";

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
    capabilities: getAiServiceCapabilities(),
    supportedLeadDestinations: getSupportedLeadDestinations(
      session.user.id,
      strategy.goal
    ),
  });
}

function addEditedSection(
  existing: EditableStrategySection[] | undefined,
  section: EditableStrategySection
): EditableStrategySection[] {
  const set = new Set(existing || []);
  set.add(section);
  return Array.from(set);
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON request body." } },
      { status: 400 }
    );
  }

  // Handle restoring a preserved strategy version
  if (body.action === "restoreVersion") {
    const versionNum = Number(body.version);
    const restored = restoreStrategyVersion(id, orgId, versionNum);
    if (!restored) {
      return NextResponse.json(
        {
          error: {
            code: "VERSION_NOT_FOUND",
            message: "Requested strategy version snapshot was not found.",
          },
        },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      strategy: restored,
      capabilities: getAiServiceCapabilities(),
      supportedLeadDestinations: getSupportedLeadDestinations(
        session.user.id,
        restored.goal
      ),
    });
  }

  if (!existing.structuredStrategy) {
    return NextResponse.json(
      {
        error: {
          code: "NO_GENERATED_STRATEGY",
          message: "Generate the AI strategy before editing its sections.",
        },
      },
      { status: 400 }
    );
  }

  const currentStruct: StructuredAiStrategy = existing.structuredStrategy;
  const section = body.section as EditableStrategySection | undefined;
  const data =
    body.data && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : {};

  let nextTargetLocation: TargetLocationBrief = existing.targetLocation;
  let nextStruct: StructuredAiStrategy = { ...currentStruct };
  let nextEdited = existing.userEditedSections || [];

  if (section === "targeting") {
    const locDisplay =
      typeof data.locationDisplayName === "string"
        ? data.locationDisplayName.trim()
        : existing.targetLocation.displayName;
    if (locDisplay.length < 2) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Target location is required." } },
        { status: 400 }
      );
    }

    const radiusKm = Math.round(Number(data.radiusKm));
    if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 80) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Target radius must be between 1 km and 80 km.",
          },
        },
        { status: 400 }
      );
    }

    const minAge = Math.round(Number(data.ageMin));
    const maxAge = Math.round(Number(data.ageMax));
    if (
      !Number.isFinite(minAge) ||
      !Number.isFinite(maxAge) ||
      minAge < 18 ||
      maxAge > 65 ||
      maxAge <= minAge
    ) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Age range must be valid (18–65, max greater than min).",
          },
        },
        { status: 400 }
      );
    }

    const audienceSegments = Array.isArray(data.audienceSegments)
      ? data.audienceSegments.map((x) => String(x).trim()).filter(Boolean)
      : currentStruct.targetAudienceSuggestions.audienceSegments;
    if (audienceSegments.length === 0) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Include at least one target audience segment.",
          },
        },
        { status: 400 }
      );
    }

    const rawMode = String(data.audienceMode || "");
    const audienceMode: AudienceModeOption =
      rawMode === "Manual targeting" ? "Manual targeting" : "Advantage+ suggestions";

    const isValidatedMetaLoc =
      data.metaLocationStatus === "validated" &&
      typeof data.metaTargetingKey === "string" &&
      data.metaTargetingKey.trim().length > 0;

    nextTargetLocation = {
      rawText: locDisplay,
      displayName: locDisplay,
      metaTargetingKey: isValidatedMetaLoc
        ? String(data.metaTargetingKey).trim()
        : null,
      status: isValidatedMetaLoc ? "validated" : "pending_meta_validation",
    };

    const existingLocFirst = currentStruct.locationSuggestions[0];
    nextStruct = {
      ...currentStruct,
      targetAudienceSuggestions: {
        ...currentStruct.targetAudienceSuggestions,
        ageRange: { min: minAge, max: maxAge },
        audienceSegments,
        audienceMode,
        // Never invent Meta IDs on user-added text
        metaTargetingOptions: Array.isArray(data.metaTargetingOptions)
          ? data.metaTargetingOptions.map((opt: Record<string, unknown>) => ({
              label: String(opt.label || "").trim(),
              category:
                opt.category === "behavior" ||
                opt.category === "demographic" ||
                opt.category === "custom_note"
                  ? opt.category
                  : "interest",
              metaTargetingId:
                opt.validationStatus === "validated" && opt.metaTargetingId
                  ? String(opt.metaTargetingId)
                  : null,
              validationStatus:
                opt.validationStatus === "validated" && opt.metaTargetingId
                  ? "validated"
                  : "requires_meta_api_check",
            }))
          : currentStruct.targetAudienceSuggestions.metaTargetingOptions,
      },
      locationSuggestions: [
        {
          displayName: locDisplay,
          radiusKm,
          rationale:
            existingLocFirst?.rationale || "User-approved geographic reach.",
          metaTargetingKey: nextTargetLocation.metaTargetingKey || null,
          validationStatus: nextTargetLocation.status,
        },
        ...currentStruct.locationSuggestions.slice(1),
      ],
    };
    nextEdited = addEditedSection(nextEdited, "targeting");
  } else if (section === "copy") {
    const primaryText =
      typeof data.primaryAdCopy === "string" ? data.primaryAdCopy.trim() : "";
    const headline =
      typeof data.selectedHeadline === "string" ? data.selectedHeadline.trim() : "";
    const cta =
      typeof data.selectedCta === "string" ? data.selectedCta.trim() : "";
    const themes = Array.isArray(data.messagingThemes)
      ? data.messagingThemes.map((t) => String(t).trim()).filter(Boolean)
      : [];

    if (!primaryText || primaryText.length > 2200) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Primary ad text must be between 1 and 2,200 characters.",
          },
        },
        { status: 400 }
      );
    }
    if (!headline || headline.length > 120) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Headline must be between 1 and 120 characters.",
          },
        },
        { status: 400 }
      );
    }
    if (!cta) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Please select a Call-to-Action.",
          },
        },
        { status: 400 }
      );
    }

    const updatedHeadlines = [
      headline,
      ...currentStruct.headlineOptions.filter((h) => h !== headline),
    ].slice(0, 6);
    const updatedCtas = [
      cta,
      ...currentStruct.ctaSuggestions.filter((c) => c !== cta),
    ].slice(0, 6);

    nextStruct = {
      ...currentStruct,
      primaryAdCopy: primaryText,
      selectedHeadline: headline,
      headlineOptions: updatedHeadlines,
      selectedCta: cta,
      ctaSuggestions: updatedCtas,
      messagingThemes:
        themes.length > 0 ? themes : currentStruct.messagingThemes,
    };
    nextEdited = addEditedSection(nextEdited, "copy");
  } else if (section === "leadPlan") {
    const destination =
      typeof data.recommendedChannel === "string"
        ? data.recommendedChannel.trim()
        : "";
    const supported = getSupportedLeadDestinations(session.user.id, existing.goal);
    const destCheck = supported.find((d) => d.destination === destination);
    if (!destCheck || !destCheck.supported) {
      return NextResponse.json(
        {
          error: {
            code: "UNSUPPORTED_DESTINATION",
            message:
              destCheck?.reason ||
              `Lead destination "${destination}" is not supported by your current connections or objective.`,
          },
        },
        { status: 400 }
      );
    }

    const conversionGoal =
      typeof data.conversionGoal === "string" && data.conversionGoal.trim()
        ? data.conversionGoal.trim()
        : "Qualified enquiries";
    const leadFormFields = Array.isArray(data.leadFormFields)
      ? data.leadFormFields.map((f) => String(f).trim()).filter(Boolean)
      : [];
    if (leadFormFields.length === 0) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Include at least one form question or qualification field.",
          },
        },
        { status: 400 }
      );
    }
    const followUpCadence =
      typeof data.followUpCadence === "string" && data.followUpCadence.trim()
        ? data.followUpCadence.trim()
        : currentStruct.leadGenerationApproach.followUpCadence;

    nextStruct = {
      ...currentStruct,
      leadGenerationApproach: {
        recommendedChannel: destination,
        conversionGoal,
        leadFormFields,
        followUpCadence,
      },
    };
    nextEdited = addEditedSection(nextEdited, "leadPlan");
  } else if (section === "budget") {
    const daily = Math.round(Number(data.suggestedDailyBudgetInr));
    const duration = Math.round(Number(data.recommendedDurationDays));
    if (!Number.isFinite(daily) || daily < 100) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Daily budget must be at least ₹100 (Meta INR minimum).",
          },
        },
        { status: 400 }
      );
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 365) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Campaign duration must be between 1 and 365 days.",
          },
        },
        { status: 400 }
      );
    }
    const monthly = Math.round(daily * 30);

    nextStruct = {
      ...currentStruct,
      budgetRecommendations: {
        ...currentStruct.budgetRecommendations,
        currency: "INR",
        suggestedDailyBudgetInr: daily,
        suggestedMonthlyBudgetInr: monthly,
        recommendedDurationDays: duration,
      },
    };
    nextEdited = addEditedSection(nextEdited, "budget");
  } else if (section === "concepts") {
    const indices = Array.isArray(data.selectedConceptIndices)
      ? data.selectedConceptIndices
          .map((i) => Number(i))
          .filter(
            (i) =>
              Number.isInteger(i) &&
              i >= 0 &&
              i < currentStruct.creativeConcepts.length
          )
      : [];
    if (indices.length === 0) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Select at least one creative concept to continue.",
          },
        },
        { status: 400 }
      );
    }
    nextStruct = {
      ...currentStruct,
      selectedConceptIndices: Array.from(new Set(indices)),
    };
    nextEdited = addEditedSection(nextEdited, "concepts");
  } else {
    return NextResponse.json(
      { error: { code: "INVALID_SECTION", message: "Unsupported edit section." } },
      { status: 400 }
    );
  }

  const updated = updateStrategyRecord(id, orgId, {
    targetLocation: nextTargetLocation,
    structuredStrategy: nextStruct,
    userEditedSections: nextEdited,
  });

  return NextResponse.json({
    success: true,
    strategy: updated,
    capabilities: getAiServiceCapabilities(),
    supportedLeadDestinations: getSupportedLeadDestinations(
      session.user.id,
      updated?.goal || existing.goal
    ),
  });
}


export async function DELETE(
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

  const status = strategy.launchState?.submissionStatus;
  if (status && status !== "not_started" && status !== "failed") {
    return NextResponse.json(
      {
        error: {
          code: "CANNOT_DELETE_LAUNCHED",
          message: "Launched campaigns cannot be deleted from drafts.",
        },
      },
      { status: 400 }
    );
  }

  deleteStrategyForOrganization(id, orgId);
  return NextResponse.json({ success: true });
}
