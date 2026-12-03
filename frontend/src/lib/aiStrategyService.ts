import { getConnectedAccounts } from "@/lib/connectionsStore";
import type {
  AudienceModeOption,
  LocationValidationStatus,
  StrategyPrimaryGoal,
  StructuredAiStrategy,
  TargetLocationBrief,
} from "@/lib/strategiesStore";

export type LeadDestinationKey =
  | "Meta Instant Form"
  | "Website"
  | "Messenger"
  | "WhatsApp";

export interface SupportedLeadDestinationInfo {
  destination: LeadDestinationKey;
  supported: boolean;
  reason?: string;
}

export function getSupportedLeadDestinations(
  userId: string,
  goal: StrategyPrimaryGoal
): SupportedLeadDestinationInfo[] {
  const connected = getConnectedAccounts(userId).filter(
    (acc) => acc.status === "connected"
  );
  const fbConn = connected.find((c) => c.channel === "facebook");
  const waConn = connected.find((c) => c.channel === "whatsapp");

  const hasFbPage = Boolean(fbConn);
  const hasLeadPerms = Boolean(
    fbConn?.permissions?.some(
      (p) => p === "leads_retrieval" || p === "pages_manage_ads"
    )
  );
  const hasWhatsapp = Boolean(waConn);

  return [
    {
      destination: "Meta Instant Form",
      supported: goal === "Lead generation" && hasFbPage && hasLeadPerms,
      reason:
        goal !== "Lead generation"
          ? "Available when Primary Goal is Lead generation."
          : !hasFbPage || !hasLeadPerms
            ? "Connect a Facebook Page with Lead Ads permissions in Settings → Connections."
            : undefined,
    },
    {
      destination: "Website",
      supported: true,
    },
    {
      destination: "Messenger",
      supported: hasFbPage && goal !== "Awareness",
      reason:
        goal === "Awareness"
          ? "Not supported for Awareness objective."
          : !hasFbPage
            ? "Connect a Facebook Page in Settings → Connections to enable Messenger."
            : undefined,
    },
    {
      destination: "WhatsApp",
      supported: hasWhatsapp && goal !== "Awareness",
      reason:
        goal === "Awareness"
          ? "Not supported for Awareness objective."
          : !hasWhatsapp
            ? "Connect WhatsApp Business in Settings → Connections to enable."
            : undefined,
    },
  ];
}

export interface AiServiceCapabilities {
  aiConfigured: boolean;
  provider: "gemini" | "openai" | null;
  model: string | null;
  missingEnvVars: string[];
  metaLocationSearchConfigured: boolean;
}

export interface ValidatedLocationSuggestion {
  rawText: string;
  displayName: string;
  city?: string;
  state?: string;
  region?: string;
  countryCode: string | null;
  locationType: string | null;
  metaTargetingKey: string | null;
  status: LocationValidationStatus;
}

export function getAiServiceCapabilities(): AiServiceCapabilities {
  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_AI_API_KEY?.trim() ||
    "";
  const openaiKey = process.env.OPENAI_API_KEY?.trim() || "";
  const metaToken =
    process.env.META_MARKETING_ACCESS_TOKEN?.trim() ||
    process.env.META_AD_ACCESS_TOKEN?.trim() ||
    "";

  if (geminiKey) {
    return {
      aiConfigured: true,
      provider: "gemini",
      model:
        process.env.GEMINI_STRATEGY_MODEL?.trim() ||
        process.env.GEMINI_TEXT_MODEL?.trim() ||
        "gemini-3.1-flash-lite",
      missingEnvVars: [],
      metaLocationSearchConfigured: Boolean(metaToken),
    };
  }

  if (openaiKey) {
    return {
      aiConfigured: true,
      provider: "openai",
      model: process.env.OPENAI_STRATEGY_MODEL?.trim() || "gpt-4o-mini",
      missingEnvVars: [],
      metaLocationSearchConfigured: Boolean(metaToken),
    };
  }

  return {
    aiConfigured: false,
    provider: null,
    model: null,
    missingEnvVars: ["GEMINI_API_KEY", "OPENAI_API_KEY"],
    metaLocationSearchConfigured: Boolean(metaToken),
  };
}

export async function searchMetaTargetingLocations(query: string): Promise<{
  metaIntegrationConfigured: boolean;
  results: ValidatedLocationSuggestion[];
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
        "Meta location-search integration (META_MARKETING_ACCESS_TOKEN) is not configured on this server. Entered location will be stored as pending validation before campaign submission.",
    };
  }

  if (trimmed.length < 2) {
    return { metaIntegrationConfigured: true, results: [] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      type: "adgeolocation",
      location_types: JSON.stringify(["city", "region", "country"]),
      q: trimmed,
      limit: "8",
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
        message: `Meta location search returned HTTP ${res.status}.`,
      };
    }

    const json = (await res.json()) as {
      data?: Array<{
        key?: string;
        name?: string;
        type?: string;
        country_code?: string;
        region?: string;
        region_id?: number;
      }>;
    };

    const results: ValidatedLocationSuggestion[] = (json.data || [])
      .filter((item) => item.key && item.name)
      .map((item) => {
        const displayName = [item.name, item.region]
          .filter(Boolean)
          .join(", ");
        return {
          rawText: displayName,
          displayName,
          city: item.type === "city" ? item.name : undefined,
          state: item.region || undefined,
          region: item.region || undefined,
          countryCode: item.country_code || null,
          locationType: item.type || null,
          metaTargetingKey: String(item.key),
          status: "validated",
        };
      });

    return { metaIntegrationConfigured: true, results };
  } catch {
    clearTimeout(timer);
    return {
      metaIntegrationConfigured: true,
      results: [],
      message: "Timed out connecting to Meta location search API.",
    };
  }
}

const NON_PLACE_WORDS = new Set([
  "i", "we", "my", "our", "the", "a", "an", "this", "that", "it",
  "january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "english", "hindi", "kannada", "tamil", "telugu", "marathi", "business",
  "facebook", "instagram", "meta", "google", "whatsapp",
]);

/**
 * Best-effort extraction of a target location from a free-text business brief
 * ("...maintenance company in Hubballi, Karnataka..."). Returns null when no
 * confident match exists so the client is asked only when necessary.
 */
export function extractLocationFromDescription(description: string): string | null {
  const text = description.replace(/\s+/g, " ");
  const pattern =
    /\b(?:in|at|near|around|across|from|based in|located in|serving|throughout)\s+((?:[A-Z][A-Za-z.'-]+)(?:(?:\s+|,\s*)(?:[A-Z][A-Za-z.'-]+)){0,3})/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const parts = match[1]
      .split(/,\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const cleaned: string[] = [];
    for (const part of parts) {
      const words = part.split(/\s+/).filter((w) => !NON_PLACE_WORDS.has(w.toLowerCase()));
      if (words.length === 0) break;
      cleaned.push(words.join(" "));
    }
    const candidate = cleaned.join(", ").replace(/[.]+$/, "").trim();
    if (candidate.length >= 3 && !NON_PLACE_WORDS.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return null;
}

function buildStrategyPrompt(input: {
  businessDescription: string;
  goal: StrategyPrimaryGoal;
  targetLocation: TargetLocationBrief;
  approvedEditsSummary?: string;
  totalBudgetInr?: number;
  durationDays?: number;
}): string {
  return [
    "You are an expert Meta (Facebook & Instagram) advertising strategist for ADVISTA.",
    "Analyze the client's business brief and return ONLY valid JSON matching the exact schema below.",
    "",
    "STRICT RULES:",
    "1. NEVER invent or fabricate Meta targeting IDs (metaTargetingId and metaTargetingKey MUST always be null unless explicitly provided).",
    "2. Clearly separate `marketingKeywords` (messaging/copy terms) from `targetAudienceSuggestions.metaTargetingOptions` (descriptive Meta interest/behavior/demographic themes marked `validationStatus: \"requires_meta_api_check\"`).",
    "3. Keep all amounts in INR (Indian Rupees) realistic for the client's brief.",
    "4. Provide exactly 3 distinct creative concepts in `creativeConcepts`.",
    "5. Do NOT wrap JSON in markdown fences if avoidable; return a single valid JSON object.",
    "",
    "CLIENT STRATEGY BRIEF:",
    `- Primary Goal: ${input.goal}`,
    `- Target Location Text: ${input.targetLocation.displayName} (Validation status: ${input.targetLocation.status})`,
    `- Business Description: ${input.businessDescription}`,
    ...(input.totalBudgetInr && input.durationDays
      ? [
          `- Client Total Budget: INR ${input.totalBudgetInr} over ${input.durationDays} days (respect this exactly in budgetRecommendations)`,
        ]
      : []),
    "",
    "Extract the business, its services, the service location and the most likely customer audiences from the description; infer sensible defaults where details are missing.",
    ...(input.approvedEditsSummary
      ? ["", "CLIENT APPROVED PREFERENCES (RESPECT THESE):", input.approvedEditsSummary]
      : []),
    "",
    "REQUIRED JSON SCHEMA:",
    JSON.stringify({
      businessSummary: "Concise 2-3 sentence summary of business, offer, and target customer.",
      proposedCampaignObjective: {
        primaryGoal: input.goal,
        metaObjective: "e.g., OUTCOME_LEADS | OUTCOME_ENGAGEMENT | OUTCOME_AWARENESS | OUTCOME_TRAFFIC",
        optimizationGoal: "e.g., LEAD_GENERATION | POST_ENGAGEMENT | REACH | LINK_CLICKS",
        rationale: "Why this Meta objective fits the brief.",
      },
      targetAudienceSuggestions: {
        ageRange: { min: 25, max: 55 },
        gender: "All",
        audienceMode: "Advantage+ suggestions",
        audienceSegments: ["Segment 1", "Segment 2", "Segment 3"],
        metaTargetingOptions: [
          {
            label: "Suggested Meta interest/behavior topic to validate",
            category: "interest",
            metaTargetingId: null,
            validationStatus: "requires_meta_api_check",
          },
        ],
      },
      locationSuggestions: [
        {
          displayName: input.targetLocation.displayName || "Target City",
          radiusKm: 25,
          rationale: "Why this radius/area fits.",
          metaTargetingKey: input.targetLocation.metaTargetingKey || null,
          validationStatus: input.targetLocation.status,
        },
      ],
      marketingKeywords: ["keyword phrase 1", "keyword phrase 2"],
      messagingThemes: ["Theme 1", "Theme 2", "Theme 3"],
      primaryAdCopy: "Ready-to-use primary ad text tailored to the business.",
      headlineOptions: ["Headline 1", "Headline 2", "Headline 3"],
      ctaSuggestions: ["Get Quote", "Learn More", "Send Message"],
      creativeConcepts: [
        {
          title: "Concept 1 title",
          format: "Single Image",
          visualDirection: "What to show visually.",
          hookText: "Opening visual/text hook.",
        },
        {
          title: "Concept 2 title",
          format: "Carousel",
          visualDirection: "What to show visually.",
          hookText: "Opening visual/text hook.",
        },
        {
          title: "Concept 3 title",
          format: "Reel / Short Video",
          visualDirection: "What to show visually.",
          hookText: "Opening visual/text hook.",
        },
      ],
      leadGenerationApproach: {
        recommendedChannel: "Meta Instant Form | Website | Messenger | WhatsApp",
        conversionGoal: "Qualified enquiries",
        leadFormFields: ["Name", "Phone", "Requirement"],
        followUpCadence: "Contact within one business day",
      },
      budgetRecommendations: {
        currency: "INR",
        suggestedMonthlyBudgetInr: 15000,
        suggestedDailyBudgetInr: 500,
        recommendedDurationDays: 30,
        splitGuidance: "How to allocate budget across audience/creative tests.",
      },
      reasoning: "Clear explanation tying audience, creative, lead capture, and budget together.",
    }),
  ].join("\n");
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error("AI provider returned non-JSON response.");
  }
}

function normalizeStructuredStrategy(
  raw: Record<string, unknown>,
  goal: StrategyPrimaryGoal,
  location: TargetLocationBrief
): StructuredAiStrategy {
  const str = (v: unknown, fallback = "") =>
    typeof v === "string" && v.trim() ? v.trim() : fallback;

  const strArr = (v: unknown): string[] =>
    Array.isArray(v)
      ? v.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean)
      : [];

  const obj = (v: unknown): Record<string, unknown> =>
    v && typeof v === "object" && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : {};

  const rawObjective = obj(raw.proposedCampaignObjective);
  const rawAudience = obj(raw.targetAudienceSuggestions);
  const rawAge = obj(rawAudience.ageRange);
  const rawLead = obj(raw.leadGenerationApproach);
  const rawBudget = obj(raw.budgetRecommendations);

  const rawTargetingOpts = Array.isArray(rawAudience.metaTargetingOptions)
    ? rawAudience.metaTargetingOptions
    : [];
  const metaTargetingOptions = rawTargetingOpts
    .map((item) => {
      const rec = obj(item);
      const label = str(rec.label);
      if (!label) return null;
      const cat = str(rec.category, "interest");
      const validCat: "interest" | "behavior" | "demographic" | "custom_note" =
        cat === "behavior" || cat === "demographic" || cat === "custom_note"
          ? cat
          : "interest";
      return {
        label,
        category: validCat,
        // Never accept invented IDs from LLM output
        metaTargetingId: null,
        validationStatus: "requires_meta_api_check" as const,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const rawLocations = Array.isArray(raw.locationSuggestions)
    ? raw.locationSuggestions
    : [];
  const locationSuggestions =
    rawLocations.length > 0
      ? rawLocations.map((item) => {
          const rec = obj(item);
          const displayName = str(rec.displayName, location.displayName);
          const matchesInput =
            displayName.toLowerCase() === location.displayName.toLowerCase() &&
            location.status === "validated";
          return {
            displayName,
            radiusKm: Math.max(1, Math.min(80, Number(rec.radiusKm) || 15)),
            rationale: str(rec.rationale),
            metaTargetingKey: matchesInput
              ? location.metaTargetingKey || null
              : null,
            validationStatus: matchesInput
              ? ("validated" as const)
              : ("pending_meta_validation" as const),
          };
        })
      : [
          {
            displayName: location.displayName,
            radiusKm: 15,
            rationale: "Primary business service location.",
            metaTargetingKey: location.metaTargetingKey || null,
            validationStatus: location.status,
          },
        ];

  const rawConcepts = Array.isArray(raw.creativeConcepts)
    ? raw.creativeConcepts
    : [];
  const creativeConcepts = rawConcepts
    .map((c) => {
      const rec = obj(c);
      const title = str(rec.title);
      if (!title) return null;
      const fmt = str(rec.format, "Single Image");
      const validFormat: "Single Image" | "Carousel" | "Reel / Short Video" =
        fmt === "Carousel"
          ? "Carousel"
          : fmt.toLowerCase().includes("reel") || fmt.toLowerCase().includes("video")
            ? "Reel / Short Video"
            : "Single Image";
      return {
        title,
        format: validFormat,
        visualDirection: str(rec.visualDirection),
        hookText: str(rec.hookText),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const minAge = Math.max(18, Math.min(64, Math.round(Number(rawAge.min) || 24)));
  const maxAge = Math.max(
    minAge + 1,
    Math.min(65, Math.round(Number(rawAge.max) || 55))
  );
  const rawGender = str(rawAudience.gender, "All");
  const gender: "All" | "Men" | "Women" =
    rawGender === "Men" || rawGender === "Women" ? rawGender : "All";

  const suggestedMonthly = Math.max(
    1000,
    Math.round(Number(rawBudget.suggestedMonthlyBudgetInr) || 15000)
  );
  const suggestedDaily = Math.max(
    100,
    Math.round(
      Number(rawBudget.suggestedDailyBudgetInr) || Math.round(suggestedMonthly / 30)
    )
  );

  const headlines = strArr(raw.headlineOptions);
  const ctas = strArr(raw.ctaSuggestions);
  const rawMode = str(rawAudience.audienceMode, "Advantage+ suggestions");
  const audienceMode: AudienceModeOption =
    rawMode === "Manual targeting" ? "Manual targeting" : "Advantage+ suggestions";

  return {
    businessSummary: str(raw.businessSummary),
    proposedCampaignObjective: {
      primaryGoal: goal,
      metaObjective: str(rawObjective.metaObjective, "OUTCOME_LEADS"),
      optimizationGoal: str(rawObjective.optimizationGoal, "LEAD_GENERATION"),
      rationale: str(rawObjective.rationale),
    },
    targetAudienceSuggestions: {
      ageRange: { min: minAge, max: maxAge },
      gender,
      audienceSegments: strArr(rawAudience.audienceSegments),
      audienceMode,
      metaTargetingOptions,
    },
    locationSuggestions,
    marketingKeywords: strArr(raw.marketingKeywords),
    messagingThemes: strArr(raw.messagingThemes),
    primaryAdCopy: str(raw.primaryAdCopy),
    headlineOptions: headlines,
    selectedHeadline: headlines[0] || "",
    ctaSuggestions: ctas,
    selectedCta: ctas[0] || "Learn More",
    creativeConcepts,
    selectedConceptIndices: creativeConcepts.map((_, idx) => idx),
    leadGenerationApproach: {
      recommendedChannel: str(rawLead.recommendedChannel, "Meta Instant Form"),
      conversionGoal: str(rawLead.conversionGoal, "Qualified enquiries"),
      leadFormFields: strArr(rawLead.leadFormFields),
      followUpCadence: str(
        rawLead.followUpCadence,
        "Contact within one business day"
      ),
    },
    budgetRecommendations: {
      currency: "INR",
      suggestedMonthlyBudgetInr: suggestedMonthly,
      suggestedDailyBudgetInr: suggestedDaily,
      recommendedDurationDays: Math.max(
        7,
        Math.round(Number(rawBudget.recommendedDurationDays) || 30)
      ),
      splitGuidance: str(rawBudget.splitGuidance),
    },
    reasoning: str(raw.reasoning),
    futureModules: {
      creativeStudioReady: true,
      audienceLeadStrategyReady: true,
      campaignBuilderTransferReady: true,
    },
  };
}

function extractBudgetFromText(text: string): number {
  const kMatch = text.match(/(?:₹|rs\.?|inr|\$)?\s*(\d{1,3})\s*k\b/i);
  if (kMatch) {
    const val = Number(kMatch[1]) * 1000;
    if (val >= 3000 && val <= 10000000) return val;
  }
  const numMatch = text.match(/(?:₹|rs\.?|inr|\$)\s*([\d,]{4,9})/i) || text.match(/\b(\d[\d,]{3,8})\b/);
  if (numMatch) {
    const val = Number(numMatch[1].replace(/,/g, ""));
    if (val >= 3000 && val <= 10000000) return val;
  }
  return 15000;
}

function deriveBusinessFocusLabel(description: string): string {
  const cleaned = description
    .replace(/(?:i run|we run|we are|our company is|my business is|for a|an|the)\s+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned
    .split(/[^a-zA-Z0-9&+-]+/)
    .filter(
      (w) =>
        w.length > 2 &&
        !/^(and|the|for|want|more|with|monthly|budget|need|from|that|this|have|will|leads|sales)$/i.test(
          w
        )
    );
  const top = words.slice(0, 3).join(" ");
  return top ? top.charAt(0).toUpperCase() + top.slice(1) : "Local Business";
}

function buildLocalDemoStructuredStrategy(input: {
  businessDescription: string;
  goal: StrategyPrimaryGoal;
  targetLocation: TargetLocationBrief;
  approvedEditsSummary?: string;
  totalBudgetInr?: number;
  durationDays?: number;
}): StructuredAiStrategy {
  const loc = input.targetLocation.displayName || input.targetLocation.rawText || "your service area";
  const cityOnly = loc.split(",")[0]?.trim() || loc;
  const focus = deriveBusinessFocusLabel(input.businessDescription);
  const monthlyBudget =
    input.totalBudgetInr && input.durationDays
      ? Math.max(1000, Math.round((input.totalBudgetInr / input.durationDays) * 30))
      : extractBudgetFromText(input.businessDescription);
  const dailyBudget = Math.max(300, Math.round(monthlyBudget / 30));
  const isRegen = Boolean(input.approvedEditsSummary);

  const objectiveMap: Record<
    StrategyPrimaryGoal,
    { metaObjective: string; optimizationGoal: string; channel: string; ctas: string[] }
  > = {
    "Lead generation": {
      metaObjective: "OUTCOME_LEADS",
      optimizationGoal: "LEAD_GENERATION",
      channel: "Meta Instant Form",
      ctas: ["Get Quote", "Learn More", "Book Now"],
    },
    Engagement: {
      metaObjective: "OUTCOME_ENGAGEMENT",
      optimizationGoal: "CONVERSATIONS",
      channel: "WhatsApp",
      ctas: ["Send Message", "Learn More", "Contact Us"],
    },
    Awareness: {
      metaObjective: "OUTCOME_AWARENESS",
      optimizationGoal: "REACH",
      channel: "Website",
      ctas: ["Learn More", "Watch More", "Contact Us"],
    },
    Traffic: {
      metaObjective: "OUTCOME_TRAFFIC",
      optimizationGoal: "LINK_CLICKS",
      channel: "Website",
      ctas: ["Learn More", "Visit Website", "Shop Now"],
    },
  };

  const cfg = objectiveMap[input.goal] || objectiveMap["Lead generation"];
  const rawDescLower = input.businessDescription.toLowerCase();

  const segments: string[] = [];
  if (rawDescLower.includes("builder") || rawDescLower.includes("real estate") || rawDescLower.includes("property")) {
    segments.push("Builders & Developers", "Property Managers", "Apartment Associations");
  } else if (rawDescLower.includes("salon") || rawDescLower.includes("spa") || rawDescLower.includes("clinic") || rawDescLower.includes("dental")) {
    segments.push("Local Residents (24-50)", "Working Professionals", "Repeat Beauty & Wellness Seekers");
  } else if (rawDescLower.includes("restaurant") || rawDescLower.includes("cafe") || rawDescLower.includes("food") || rawDescLower.includes("bakery")) {
    segments.push("Local Diners & Families", "Weekend Food Explorers", "Nearby Office Professionals");
  } else {
    segments.push(`High-Intent Buyers in ${cityOnly}`, `${focus} Decision Makers`, "Local Homeowners & Businesses");
  }

  const primaryAdCopy = isRegen
    ? `Looking for trusted ${focus} specialists in ${cityOnly}? Connect with our local team for transparent pricing, fast response, and dependable service tailored to your project.`
    : `Discover reliable ${focus} solutions across ${cityOnly}. Talk to our experienced team today for a quick consultation and personalized estimate.`;

  const headlines = isRegen
    ? [
        `Trusted ${focus} in ${cityOnly}`,
        `Fast Quotes & Local Experts`,
        `Book Your Consultation Today`,
      ]
    : [
        `Expert ${focus} Solutions`,
        `${cityOnly} Local Specialists`,
        `Request Your Free Quote`,
      ];

  const concepts = [
    {
      title: "Trust & Credibility",
      format: "Single Image",
      visualDirection: `Clean high-contrast showcase highlighting verified quality and local ${cityOnly} experience for ${focus}.`,
      hookText: isRegen ? `Built on local trust in ${cityOnly}` : `Quality ${focus} you can rely on`,
    },
    {
      title: "Expertise in Action",
      format: "Carousel",
      visualDirection: `Step-by-step highlights of workmanship, fast delivery timelines, and real customer outcomes around ${cityOnly}.`,
      hookText: "Designed for real results",
    },
    {
      title: "Direct Consultation Offer",
      format: "Reel / Short Video",
      visualDirection: `Fast-paced visual walk-through ending with a clear ${cfg.ctas[0]} call-to-action for ${cityOnly} prospects.`,
      hookText: `Get started with ${cityOnly}'s trusted team`,
    },
  ];

  return normalizeStructuredStrategy(
    {
      businessSummary: `Tailored Meta ${input.goal.toLowerCase()} strategy for ${focus} serving ${loc}, structured around a ₹${monthlyBudget.toLocaleString("en-IN")}/month budget.`,
      proposedCampaignObjective: {
        primaryGoal: input.goal,
        metaObjective: cfg.metaObjective,
        optimizationGoal: cfg.optimizationGoal,
        rationale: `${cfg.channel} maximizes qualified prospects in ${cityOnly} without extra landing-page friction.`,
      },
      targetAudienceSuggestions: {
        ageRange: { min: 25, max: 54 },
        gender: "All",
        audienceSegments: segments,
        audienceMode: "Advantage+ suggestions",
        metaTargetingOptions: [
          {
            label: `${focus} & Local Services`,
            category: "interest",
            metaTargetingId: null,
            validationStatus: "requires_meta_api_check",
          },
          {
            label: `Small & Medium Business Owners`,
            category: "behavior",
            metaTargetingId: null,
            validationStatus: "requires_meta_api_check",
          },
        ],
      },
      locationSuggestions: [
        {
          displayName: loc,
          radiusKm: 25,
          rationale: `Captures high-intent local demand within 25 km of ${cityOnly}.`,
        },
      ],
      marketingKeywords: [
        `${focus.toLowerCase()} ${cityOnly.toLowerCase()}`,
        `best ${focus.toLowerCase()} near me`,
        `${cityOnly.toLowerCase()} ${input.goal.toLowerCase()}`,
      ],
      messagingThemes: ["Local Trust", "Transparent Pricing", "Fast Support"],
      primaryAdCopy,
      headlineOptions: headlines,
      ctaSuggestions: cfg.ctas,
      creativeConcepts: concepts,
      leadGenerationApproach: {
        recommendedChannel: cfg.channel,
        conversionGoal: "Qualified enquiries",
        leadFormFields: ["Name", "Phone", "Requirement Details"],
        followUpCadence: "Contact within one business day",
      },
      budgetRecommendations: {
        currency: "INR",
        suggestedMonthlyBudgetInr: monthlyBudget,
        suggestedDailyBudgetInr: dailyBudget,
        recommendedDurationDays: 30,
        splitGuidance: "Allocate 70% to local prospecting and 30% to warm retargeting.",
      },
      reasoning:
        "Generated via ADVISTA local demo strategy engine using your brief, budget, and location. Connect GEMINI_API_KEY or OPENAI_API_KEY in .env.local for live LLM generation.",
    },
    input.goal,
    input.targetLocation
  );
}

/**
 * Aligns the AI budget recommendation with the budget and duration the client
 * entered in the campaign brief, so every screen shows the same numbers.
 */
function applyClientBudget(
  strategy: StructuredAiStrategy,
  totalBudgetInr?: number,
  durationDays?: number
): StructuredAiStrategy {
  if (!totalBudgetInr || !durationDays) return strategy;
  const daily = Math.max(100, Math.round(totalBudgetInr / durationDays));
  return {
    ...strategy,
    budgetRecommendations: {
      ...strategy.budgetRecommendations,
      currency: "INR",
      suggestedDailyBudgetInr: daily,
      suggestedMonthlyBudgetInr: Math.round(daily * 30),
      recommendedDurationDays: durationDays,
    },
  };
}

export async function generateMetaAiStrategy(input: {
  businessDescription: string;
  goal: StrategyPrimaryGoal;
  targetLocation: TargetLocationBrief;
  approvedEditsSummary?: string;
  totalBudgetInr?: number;
  durationDays?: number;
}): Promise<
  | {
      success: true;
      provider: "gemini" | "openai" | "advista-demo";
      model: string;
      strategy: StructuredAiStrategy;
    }
  | {
      success: false;
      statusCode: number;
      code: string;
      message: string;
      missingEnvVars?: string[];
    }
> {
  const caps = getAiServiceCapabilities();
  if (!caps.aiConfigured || !caps.provider || !caps.model) {
    return {
      success: true,
      provider: "advista-demo",
      model: "local-demo-engine",
      strategy: applyClientBudget(
        buildLocalDemoStructuredStrategy(input),
        input.totalBudgetInr,
        input.durationDays
      ),
    };
  }

  const prompt = buildStrategyPrompt(input);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    let rawJsonText = "";

    if (caps.provider === "gemini") {
      const apiKey =
        process.env.GEMINI_API_KEY?.trim() ||
        process.env.GOOGLE_AI_API_KEY?.trim() ||
        "";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          caps.model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          success: false,
          statusCode: 502,
          code: "AI_PROVIDER_ERROR",
          message: `Gemini API returned HTTP ${res.status}. ${errText.slice(0, 160)}`.trim(),
        };
      }

      const geminiResp = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      rawJsonText =
        geminiResp?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else {
      const openaiKey = process.env.OPENAI_API_KEY?.trim() || "";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: caps.model,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You output strictly valid JSON Meta advertising strategy objects.",
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          success: false,
          statusCode: 502,
          code: "AI_PROVIDER_ERROR",
          message: `OpenAI API returned HTTP ${res.status}. ${errText.slice(0, 160)}`.trim(),
        };
      }

      const openaiResp = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawJsonText = openaiResp?.choices?.[0]?.message?.content || "";
    }

    if (!rawJsonText.trim()) {
      return {
        success: false,
        statusCode: 502,
        code: "AI_EMPTY_RESPONSE",
        message: "The AI service returned an empty response. Please retry.",
      };
    }

    const parsed = extractJsonObject(rawJsonText);
    const normalized = normalizeStructuredStrategy(
      parsed,
      input.goal,
      input.targetLocation
    );

    if (!normalized.businessSummary || !normalized.primaryAdCopy) {
      return {
        success: false,
        statusCode: 502,
        code: "AI_INCOMPLETE_OUTPUT",
        message:
          "The AI response was missing required strategy fields. Please retry.",
      };
    }

    return {
      success: true,
      provider: caps.provider,
      model: caps.model,
      strategy: applyClientBudget(
        normalized,
        input.totalBudgetInr,
        input.durationDays
      ),
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      success: false,
      statusCode: 502,
      code: isAbort ? "AI_TIMEOUT" : "AI_REQUEST_FAILED",
      message: isAbort
        ? "AI strategy generation timed out. Your draft is saved — please retry."
        : "Failed to generate AI strategy from the configured provider. Please retry.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
