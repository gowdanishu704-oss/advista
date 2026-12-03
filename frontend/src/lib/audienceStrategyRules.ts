import type { ConnectedAccount } from "@/lib/connectionsStore";
import type {
  CreativeFormat,
  StrategyPrimaryGoal,
} from "@/lib/strategiesStore";

export type LeadDestinationKey =
  | "Instant Form"
  | "WhatsApp"
  | "Messenger"
  | "Website";

export type MetaPlacementKey =
  | "facebook_feed"
  | "instagram_feed"
  | "facebook_stories"
  | "instagram_stories"
  | "facebook_reels"
  | "instagram_reels";

export interface PlacementDefinition {
  key: MetaPlacementKey;
  label: string;
  channel: "facebook" | "instagram";
  surface: "Feed" | "Stories" | "Reels";
  supportedFormats: CreativeFormat[];
}

export const ALL_META_PLACEMENTS_LIST: PlacementDefinition[] = [
  {
    key: "facebook_feed",
    label: "Facebook Feed",
    channel: "facebook",
    surface: "Feed",
    supportedFormats: ["Square 1:1", "Portrait 4:5", "Vertical 9:16"],
  },
  {
    key: "instagram_feed",
    label: "Instagram Feed",
    channel: "instagram",
    surface: "Feed",
    supportedFormats: ["Square 1:1", "Portrait 4:5"],
  },
  {
    key: "facebook_stories",
    label: "Facebook Stories",
    channel: "facebook",
    surface: "Stories",
    supportedFormats: ["Square 1:1", "Portrait 4:5", "Vertical 9:16"],
  },
  {
    key: "instagram_stories",
    label: "Instagram Stories",
    channel: "instagram",
    surface: "Stories",
    supportedFormats: ["Square 1:1", "Portrait 4:5", "Vertical 9:16"],
  },
  {
    key: "facebook_reels",
    label: "Facebook Reels",
    channel: "facebook",
    surface: "Reels",
    supportedFormats: ["Vertical 9:16"],
  },
  {
    key: "instagram_reels",
    label: "Instagram Reels",
    channel: "instagram",
    surface: "Reels",
    supportedFormats: ["Vertical 9:16"],
  },
];

export const AGE_RANGE_PRESETS: Array<{ label: string; min: number; max: number }> = [
  { label: "18–65+", min: 18, max: 65 },
  { label: "21–45", min: 21, max: 45 },
  { label: "25–54", min: 25, max: 54 },
  { label: "28–55", min: 28, max: 55 },
  { label: "30–60", min: 30, max: 60 },
];

export const RADIUS_OPTIONS_KM = [10, 15, 25, 40, 50] as const;

export interface PlacementAvailability {
  key: MetaPlacementKey;
  label: string;
  channel: "facebook" | "instagram";
  eligible: boolean;
  connectionReady: boolean;
  reason?: string;
}

export function evaluatePlacementAvailability(params: {
  format: CreativeFormat;
  goal: StrategyPrimaryGoal;
  connectedAccounts: ConnectedAccount[];
}): PlacementAvailability[] {
  const fbConnected = params.connectedAccounts.some(
    (c) => c.channel === "facebook" && c.status === "connected"
  );
  const igConnected = params.connectedAccounts.some(
    (c) => c.channel === "instagram" && c.status === "connected"
  );

  return ALL_META_PLACEMENTS_LIST.map((def) => {
    const formatSupported = def.supportedFormats.includes(params.format);
    let reason: string | undefined;

    if (!formatSupported) {
      reason =
        def.surface === "Reels"
          ? `Reels require Vertical 9:16 creative format (current format: ${params.format}).`
          : `${def.label} requires Square 1:1 or Portrait 4:5 creative format (current: ${params.format}).`;
    }

    const connectionReady =
      def.channel === "facebook" ? fbConnected : igConnected;

    return {
      key: def.key,
      label: def.label,
      channel: def.channel,
      eligible: formatSupported,
      connectionReady,
      reason,
    };
  });
}

export interface DestinationCapability {
  destination: LeadDestinationKey;
  objectiveSupported: boolean;
  connectionReady: boolean;
  connectedAccountName?: string | null;
  connectedAccountId?: string | null;
  reason?: string;
  connectionActionLabel?: string;
}

export function evaluateLeadDestinationCapabilities(params: {
  goal: StrategyPrimaryGoal;
  connectedAccounts: ConnectedAccount[];
}): DestinationCapability[] {
  const fb = params.connectedAccounts.find(
    (c) => c.channel === "facebook" && c.status === "connected"
  );
  const wa = params.connectedAccounts.find(
    (c) => c.channel === "whatsapp" && c.status === "connected"
  );
  const hasLeadPerms = Boolean(
    fb?.permissions?.some(
      (p) => p === "leads_retrieval" || p === "pages_manage_ads"
    )
  );

  return [
    {
      destination: "Instant Form",
      objectiveSupported: params.goal === "Lead generation",
      connectionReady: Boolean(fb && hasLeadPerms),
      connectedAccountName: fb?.accountName || null,
      connectedAccountId: fb?.accountId || null,
      reason:
        params.goal !== "Lead generation"
          ? `Instant Form is available only for the Lead generation objective (active: ${params.goal}).`
          : !fb || !hasLeadPerms
            ? "Connect a Facebook Page with Lead Ads permissions in Account Connections before campaign submission."
            : undefined,
      connectionActionLabel: !fb || !hasLeadPerms ? "Connect Facebook Page" : undefined,
    },
    {
      destination: "WhatsApp",
      objectiveSupported: params.goal !== "Awareness",
      connectionReady: Boolean(wa),
      connectedAccountName: wa?.accountName || null,
      connectedAccountId: wa?.accountId || null,
      reason:
        params.goal === "Awareness"
          ? "WhatsApp click-to-message optimization is not supported for Awareness campaigns."
          : !wa
            ? "Connect WhatsApp Business in Account Connections before using WhatsApp as a lead destination."
            : undefined,
      connectionActionLabel: !wa ? "Connect WhatsApp Business" : undefined,
    },
    {
      destination: "Messenger",
      objectiveSupported: params.goal !== "Awareness",
      connectionReady: Boolean(fb),
      connectedAccountName: fb?.accountName || null,
      connectedAccountId: fb?.accountId || null,
      reason:
        params.goal === "Awareness"
          ? "Messenger destination is not supported for Awareness objective."
          : !fb
            ? "Connect a Facebook Page in Account Connections to receive Messenger enquiries."
            : undefined,
      connectionActionLabel: !fb ? "Connect Facebook Page" : undefined,
    },
    {
      destination: "Website",
      objectiveSupported: true,
      connectionReady: true,
      connectedAccountName: null,
      connectedAccountId: null,
    },
  ];
}

export function validateAgeSettings(params: {
  minAge: number;
  maxAge: number;
  advantagePlusAudience: boolean;
  goal: StrategyPrimaryGoal;
}): { valid: boolean; message?: string; advantagePlusWarning?: string } {
  const min = Math.round(params.minAge);
  const max = Math.round(params.maxAge);

  if (Number.isNaN(min) || Number.isNaN(max)) {
    return { valid: false, message: "Enter valid numeric minimum and maximum ages." };
  }
  if (min < 18) {
    return {
      valid: false,
      message: "Meta requires a minimum age of at least 18 for commercial ad campaigns.",
    };
  }
  if (max > 65 || min > 65) {
    return {
      valid: false,
      message: "Maximum supported age bracket ceiling is 65+.",
    };
  }
  if (min > max) {
    return {
      valid: false,
      message: "Minimum age cannot exceed maximum age.",
    };
  }
  if (params.goal === "Lead generation" && max - min < 3) {
    return {
      valid: false,
      message: "Select an age span of at least 3 years for healthy lead delivery.",
    };
  }

  let advantagePlusWarning: string | undefined;
  if (params.advantagePlusAudience && min > 25) {
    advantagePlusWarning =
      "Under Advantage+ Audience, Meta treats age ceilings above 25 as a suggestion unless strict age-gate compliance is enforced.";
  }

  return { valid: true, advantagePlusWarning };
}

export function validateHttpUrl(
  rawUrl: string,
  options?: { allowEmpty?: boolean; fieldLabel?: string }
): { valid: boolean; normalized: string; message?: string } {
  const label = options?.fieldLabel || "URL";
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    if (options?.allowEmpty) {
      return { valid: true, normalized: "" };
    }
    return { valid: false, normalized: "", message: `${label} is required.` };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        valid: false,
        normalized: trimmed,
        message: `${label} must start with https:// or http://.`,
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return {
        valid: false,
        normalized: trimmed,
        message: `${label} must include a valid domain name (e.g., https://example.com).`,
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: trimmed,
      message: `Enter a valid ${label} (for example: https://yourbusiness.com).`,
    };
  }
}

export function normalizeLegacyChannelToDestination(
  channel?: string | null,
  goal?: StrategyPrimaryGoal
): LeadDestinationKey {
  const raw = (channel || "").toLowerCase();
  if (raw.includes("whatsapp")) return "WhatsApp";
  if (raw.includes("messenger")) return "Messenger";
  if (raw.includes("website") || raw.includes("landing")) return "Website";
  if (raw.includes("instant") || raw.includes("form")) {
    return goal && goal !== "Lead generation" ? "Website" : "Instant Form";
  }
  return goal === "Lead generation" ? "Instant Form" : "Website";
}
