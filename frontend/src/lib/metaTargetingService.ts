import { getConnectedAccounts } from "@/lib/connectionsStore";
import {
  evaluateLeadDestinationCapabilities,
  evaluatePlacementAvailability,
  validateAgeSettings,
  validateHttpUrl,
} from "@/lib/audienceStrategyRules";
import {
  buildDefaultAudienceLeadConfig,
  updateStrategyRecord,
  type AiStrategyRecord,
  type AudienceLeadDestination,
  type AudienceLocationTarget,
  type AudiencePlacementKey,
  type CreativeFormat,
  type EditableStrategySection,
  type LeadFormQuestionItem,
  type MetaTargetingOption,
  type StrategyAudienceLeadConfig,
} from "@/lib/strategiesStore";

export interface MetaInterestSearchResult {
  label: string;
  category: "interest";
  metaTargetingId: string;
  validationStatus: "validated";
  audienceSizeLower?: number;
  audienceSizeUpper?: number;
  topic?: string;
}

export async function searchMetaAdInterests(query: string): Promise<{
  metaIntegrationConfigured: boolean;
  results: MetaInterestSearchResult[];
  message?: string;
}> {
  const trimmed = query.trim();
  const metaToken =
    process.env.META_MARKETING_ACCESS_TOKEN?.trim() ||
    process.env.META_AD_ACCESS_TOKEN?.trim() ||
    "";

  if (!metaToken) {
    return {
      metaIntegrationConfigured: false,
      results: [],
      message:
        "Meta targeting lookup (META_MARKETING_ACCESS_TOKEN) is not configured on this server. Added custom interests are kept as unverified suggestions until Meta validation.",
    };
  }

  if (trimmed.length < 2) {
    return { metaIntegrationConfigured: true, results: [] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      type: "adinterest",
      q: trimmed,
      limit: "10",
      access_token: metaToken,
    });
    const res = await fetch(
      `https://graph.facebook.com/v21.0/search?${params.toString()}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return {
        metaIntegrationConfigured: true,
        results: [],
        message: `Meta targeting lookup returned HTTP ${res.status}.`,
      };
    }

    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        audience_size_lower_bound?: number;
        audience_size_upper_bound?: number;
        topic?: string;
      }>;
    };

    const results: MetaInterestSearchResult[] = (json.data || [])
      .filter((item) => item.id && item.name)
      .map((item) => ({
        label: String(item.name),
        category: "interest",
        metaTargetingId: String(item.id),
        validationStatus: "validated",
        audienceSizeLower: item.audience_size_lower_bound,
        audienceSizeUpper: item.audience_size_upper_bound,
        topic: item.topic,
      }));

    return { metaIntegrationConfigured: true, results };
  } catch (err) {
    clearTimeout(timer);
    return {
      metaIntegrationConfigured: true,
      results: [],
      message:
        err instanceof Error && err.name === "AbortError"
          ? "Meta interest search timed out. Please retry."
          : "Unable to reach Meta targeting search right now.",
    };
  }
}

export function buildAudienceScreenCapabilities(
  strategy: AiStrategyRecord,
  userId: string
) {
  const connectedAccounts = getConnectedAccounts(userId);
  const activeFormat: CreativeFormat =
    strategy.creativeStudio?.format || "Square 1:1";
  const placements = evaluatePlacementAvailability({
    format: activeFormat,
    goal: strategy.goal,
    connectedAccounts,
  });
  const destinations = evaluateLeadDestinationCapabilities({
    goal: strategy.goal,
    connectedAccounts,
  });
  const metaToken =
    process.env.META_MARKETING_ACCESS_TOKEN?.trim() ||
    process.env.META_AD_ACCESS_TOKEN?.trim() ||
    "";
  const pixelId = process.env.META_PIXEL_ID?.trim() || "";

  return {
    creativeFormat: activeFormat,
    metaApiConfigured: Boolean(metaToken),
    advantagePlusAudienceSupported: true,
    advantagePlusAudienceNote:
      strategy.goal === "Lead generation"
        ? "Meta may broaden reach beyond audience suggestions to lower cost per lead, while keeping geographic targets and minimum age hard-enforced."
        : "Meta uses audience suggestions as delivery signals and automatically expands reach where efficiency improves.",
    placements,
    destinations,
    connectedAccounts: connectedAccounts.filter((a) => a.status === "connected"),
    pixelTracking: {
      configured: Boolean(pixelId),
      pixelId: pixelId || null,
      reason: pixelId
        ? undefined
        : "No Meta Pixel / Dataset ID is configured on this server. Website campaigns default to Link Clicks / Landing Page Views optimization.",
    },
  };
}

export interface AudienceSaveInput {
  locations: AudienceLocationTarget[];
  ageRange: { min: number; max: number };
  gender: "All" | "Men" | "Women";
  audienceSuggestions: MetaTargetingOption[];
  advantagePlusAudience: boolean;
  placementMode: "advantage_plus" | "manual";
  manualPlacements: AudiencePlacementKey[];
  selectedDestination: AudienceLeadDestination;
  instantForm: StrategyAudienceLeadConfig["instantForm"];
  whatsapp: StrategyAudienceLeadConfig["whatsapp"];
  messenger: StrategyAudienceLeadConfig["messenger"];
  website: StrategyAudienceLeadConfig["website"];
  enforceSubmissionRules?: boolean;
}

export function validateAndSaveAudienceLeadConfig(params: {
  strategy: AiStrategyRecord;
  organizationId: string;
  userId: string;
  input: AudienceSaveInput;
}):
  | {
      ok: true;
      strategy: AiStrategyRecord;
      audienceConfig: StrategyAudienceLeadConfig;
      capabilities: ReturnType<typeof buildAudienceScreenCapabilities>;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      fieldErrors?: Record<string, string>;
    } {
  const { strategy, organizationId, userId, input } = params;
  const caps = buildAudienceScreenCapabilities(strategy, userId);
  const fieldErrors: Record<string, string> = {};

  // 1. Validate Locations (at least 1 required; preserve honest validation status)
  const sanitizedLocations: AudienceLocationTarget[] = (input.locations || [])
    .filter((l) => l && l.displayName && l.displayName.trim().length >= 2)
    .map((l, idx) => {
      const hasMetaId =
        typeof l.metaTargetingKey === "string" &&
        l.metaTargetingKey.trim().length > 0 &&
        l.validationStatus === "validated";
      const radiusSupported =
        l.locationType !== "country" && l.locationType !== "region";
      return {
        id: l.id || `loc_${idx}_${Date.now()}`,
        displayName: l.displayName.trim(),
        city: l.city,
        state: l.state,
        region: l.region,
        countryCode: l.countryCode ?? null,
        locationType: l.locationType ?? "city",
        radiusKm: radiusSupported
          ? Math.min(80, Math.max(10, Math.round(Number(l.radiusKm) || 25)))
          : 0,
        radiusSupported,
        metaTargetingKey: hasMetaId ? l.metaTargetingKey!.trim() : null,
        validationStatus: hasMetaId ? "validated" : "pending_meta_validation",
      };
    });

  if (sanitizedLocations.length === 0) {
    fieldErrors.locations = "Select at least one target location for your ads.";
  }

  // 2. Validate Age Range & Gender
  const ageCheck = validateAgeSettings({
    minAge: Number(input.ageRange?.min),
    maxAge: Number(input.ageRange?.max),
    advantagePlusAudience: Boolean(input.advantagePlusAudience),
    goal: strategy.goal,
  });
  if (!ageCheck.valid) {
    fieldErrors.ageRange = ageCheck.message || "Invalid age range.";
  }

  const gender: "All" | "Men" | "Women" =
    input.gender === "Men" || input.gender === "Women" ? input.gender : "All";

  // 3. Sanitize Audience Suggestions (do not falsify verification)
  const sanitizedSuggestions: MetaTargetingOption[] = (
    input.audienceSuggestions || []
  )
    .filter((s) => s && s.label && s.label.trim().length > 0)
    .map((s) => {
      const verified =
        typeof s.metaTargetingId === "string" &&
        s.metaTargetingId.trim().length > 0 &&
        s.validationStatus === "validated";
      return {
        label: s.label.trim(),
        category: s.category || "interest",
        metaTargetingId: verified ? s.metaTargetingId!.trim() : null,
        validationStatus: verified ? "validated" : "requires_meta_api_check",
      };
    });

  // 4. Validate Placements against format & capabilities
  const eligiblePlacementSet = new Set(
    caps.placements.filter((p) => p.eligible).map((p) => p.key)
  );
  const sanitizedManualPlacements = (input.manualPlacements || []).filter((p) =>
    eligiblePlacementSet.has(p)
  );
  if (
    input.placementMode === "manual" &&
    sanitizedManualPlacements.length === 0
  ) {
    fieldErrors.placements = `Select at least one supported placement for ${caps.creativeFormat} creative format.`;
  }

  // 5. Validate Selected Destination & Its Config
  const destCap = caps.destinations.find(
    (d) => d.destination === input.selectedDestination
  );
  if (!destCap) {
    fieldErrors.destination = "Unsupported lead destination selected.";
  } else if (!destCap.objectiveSupported) {
    fieldErrors.destination =
      destCap.reason || "Selected lead destination is incompatible with campaign objective.";
  } else if (input.enforceSubmissionRules) {
    if (input.selectedDestination === "WhatsApp" && !destCap.connectionReady) {
      fieldErrors.whatsapp =
        destCap.reason ||
        "Connect WhatsApp Business in Settings → Connections before continuing with WhatsApp.";
    }
    if (input.selectedDestination === "Messenger" && !destCap.connectionReady) {
      fieldErrors.messenger =
        destCap.reason ||
        "Connect a Facebook Page in Settings → Connections before continuing with Messenger.";
    }
  }

  // Sanitize all 4 destination configs so switching preserves everything
  const formName = (input.instantForm?.formName || "").trim();
  const sanitizedQuestions: LeadFormQuestionItem[] = (
    input.instantForm?.questions || []
  )
    .filter((q) => q && q.label && q.label.trim().length > 0)
    .map((q, idx) => ({
      id: q.id || `q_${idx}_${Date.now()}`,
      label: q.label.trim().slice(0, 100),
      fieldType: q.fieldType || "custom",
      required: Boolean(q.required),
    }));

  const privacyCheck = validateHttpUrl(
    input.instantForm?.privacyPolicyUrl || "",
    { allowEmpty: true, fieldLabel: "Privacy policy URL" }
  );
  if (!privacyCheck.valid) {
    fieldErrors.privacyPolicyUrl =
      privacyCheck.message || "Invalid privacy policy URL.";
  }

  if (input.selectedDestination === "Instant Form") {
    if (!formName) {
      fieldErrors.formName = "Lead Form name is required.";
    }
    if (sanitizedQuestions.length === 0) {
      fieldErrors.questions = "Add at least one contact question to your Instant Form.";
    }
  }

  const websiteUrlCheck = validateHttpUrl(input.website?.url || "", {
    allowEmpty: input.selectedDestination !== "Website",
    fieldLabel: "Website destination URL",
  });
  if (!websiteUrlCheck.valid) {
    fieldErrors.websiteUrl =
      websiteUrlCheck.message || "Enter a valid website URL.";
  }

  const desiredTracking =
    input.website?.trackingMode === "pixel_conversion"
      ? "pixel_conversion"
      : "link_clicks";
  if (
    input.selectedDestination === "Website" &&
    desiredTracking === "pixel_conversion" &&
    !caps.pixelTracking.configured &&
    !(input.website?.pixelId || "").trim()
  ) {
    fieldErrors.websiteTracking =
      "Meta Pixel / Dataset conversion tracking is unavailable because no verified Pixel ID is connected. Switch to Link Clicks optimization or enter a valid Dataset ID.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMsg = Object.values(fieldErrors)[0];
    return {
      ok: false,
      status: 400,
      code: "AUDIENCE_VALIDATION_ERROR",
      message: firstMsg,
      fieldErrors,
    };
  }

  const baseline = buildDefaultAudienceLeadConfig(strategy);
  const allLocsValidated = sanitizedLocations.every(
    (l) => l.validationStatus === "validated"
  );
  const destReady = Boolean(destCap?.connectionReady);
  const validationStatus: StrategyAudienceLeadConfig["validationStatus"] =
    !destReady
      ? "requires_connections"
      : allLocsValidated
        ? "ready"
        : "pending_meta_validation";

  const nextAudienceConfig: StrategyAudienceLeadConfig = {
    locations: sanitizedLocations,
    ageRange: {
      min: Math.round(Number(input.ageRange.min)),
      max: Math.round(Number(input.ageRange.max)),
    },
    gender,
    audienceSuggestions: sanitizedSuggestions,
    advantagePlusAudience: Boolean(input.advantagePlusAudience),
    placementMode:
      input.placementMode === "manual" ? "manual" : "advantage_plus",
    manualPlacements:
      sanitizedManualPlacements.length > 0
        ? sanitizedManualPlacements
        : baseline.manualPlacements.filter((p) => eligiblePlacementSet.has(p)),
    selectedDestination: input.selectedDestination,
    instantForm: {
      formName: formName || baseline.instantForm.formName,
      questions:
        sanitizedQuestions.length > 0
          ? sanitizedQuestions
          : baseline.instantForm.questions,
      privacyPolicyUrl: privacyCheck.normalized,
      thankYouMessage: (
        input.instantForm?.thankYouMessage || baseline.instantForm.thankYouMessage
      ).trim(),
      followUpAction:
        input.instantForm?.followUpAction === "Visit Website" ||
        input.instantForm?.followUpAction === "None"
          ? input.instantForm.followUpAction
          : "Call Us",
    },
    whatsapp: {
      greetingMessage: (
        input.whatsapp?.greetingMessage || baseline.whatsapp.greetingMessage
      ).trim(),
    },
    messenger: {
      welcomeMessage: (
        input.messenger?.welcomeMessage || baseline.messenger.welcomeMessage
      ).trim(),
      iceBreakerPrompt: (
        input.messenger?.iceBreakerPrompt || baseline.messenger.iceBreakerPrompt
      ).trim(),
    },
    website: {
      url: websiteUrlCheck.normalized,
      trackingMode: desiredTracking,
      pixelId:
        (input.website?.pixelId || "").trim() ||
        caps.pixelTracking.pixelId ||
        "",
      conversionEvent:
        input.website?.conversionEvent === "CompleteRegistration" ||
        input.website?.conversionEvent === "Contact"
          ? input.website.conversionEvent
          : "Lead",
    },
    validationStatus,
    updatedAt: new Date().toISOString(),
  };

  // Sync Screen 2 structuredStrategy so Review / Screen 2 stay aligned
  const primaryLoc = sanitizedLocations[0];
  let nextStructured = strategy.structuredStrategy;
  if (nextStructured) {
    nextStructured = {
      ...nextStructured,
      targetAudienceSuggestions: {
        ...nextStructured.targetAudienceSuggestions,
        ageRange: nextAudienceConfig.ageRange,
        gender: nextAudienceConfig.gender,
        audienceMode: nextAudienceConfig.advantagePlusAudience
          ? "Advantage+ suggestions"
          : "Manual targeting",
        audienceSegments: sanitizedSuggestions.map((s) => s.label),
        metaTargetingOptions: sanitizedSuggestions,
      },
      locationSuggestions: sanitizedLocations.map((loc) => ({
        displayName: loc.displayName,
        radiusKm: loc.radiusSupported ? loc.radiusKm : 25,
        rationale:
          nextStructured?.locationSuggestions?.[0]?.rationale ||
          "Selected on Audience & Lead Strategy.",
        metaTargetingKey: loc.metaTargetingKey,
        validationStatus: loc.validationStatus,
      })),
      leadGenerationApproach: {
        ...nextStructured.leadGenerationApproach,
        recommendedChannel:
          input.selectedDestination === "Instant Form"
            ? "Meta Instant Form"
            : input.selectedDestination,
        leadFormFields: nextAudienceConfig.instantForm.questions.map(
          (q) => q.label
        ),
      },
    };
  }

  const editedSet = new Set<EditableStrategySection>(
    strategy.userEditedSections || []
  );
  editedSet.add("targeting");
  editedSet.add("leadPlan");

  const updated = updateStrategyRecord(strategy.id, organizationId, {
    targetLocation: primaryLoc
      ? {
          rawText: primaryLoc.displayName,
          displayName: primaryLoc.displayName,
          city: primaryLoc.city,
          state: primaryLoc.state,
          region: primaryLoc.region,
          countryCode: primaryLoc.countryCode,
          locationType: primaryLoc.locationType,
          metaTargetingKey: primaryLoc.metaTargetingKey,
          status: primaryLoc.validationStatus,
        }
      : strategy.targetLocation,
    structuredStrategy: nextStructured,
    userEditedSections: Array.from(editedSet),
    audienceLeadConfig: nextAudienceConfig,
  });

  if (!updated) {
    return {
      ok: false,
      status: 404,
      code: "STRATEGY_NOT_FOUND",
      message: "Strategy not found for your organization.",
    };
  }

  return {
    ok: true,
    strategy: updated,
    audienceConfig: nextAudienceConfig,
    capabilities: buildAudienceScreenCapabilities(updated, userId),
  };
}
