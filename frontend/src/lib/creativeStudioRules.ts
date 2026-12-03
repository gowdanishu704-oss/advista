import type {
  CreativeAspectRatio,
  CreativeFormat,
  StrategyPrimaryGoal,
} from "@/lib/strategiesStore";

export const CREATIVE_FORMAT_OPTIONS: Array<{
  format: CreativeFormat;
  aspectRatio: CreativeAspectRatio;
  label: string;
  recommendedSize: string;
  targetRatioNumeric: number;
  aspectCssClass: string;
}> = [
  {
    format: "Square 1:1",
    aspectRatio: "1:1",
    label: "Square 1:1",
    recommendedSize: "1080 × 1080 px",
    targetRatioNumeric: 1,
    aspectCssClass: "aspect-square",
  },
  {
    format: "Portrait 4:5",
    aspectRatio: "4:5",
    label: "Portrait 4:5",
    recommendedSize: "1080 × 1350 px",
    targetRatioNumeric: 0.8,
    aspectCssClass: "aspect-[4/5]",
  },
  {
    format: "Vertical 9:16",
    aspectRatio: "9:16",
    label: "Vertical 9:16",
    recommendedSize: "1080 × 1920 px",
    targetRatioNumeric: 9 / 16,
    aspectCssClass: "aspect-[9/16]",
  },
];

export const FORMAT_TO_VALID_PLACEMENTS: Record<CreativeFormat, string[]> = {
  "Square 1:1": [
    "Facebook & Instagram Feed",
    "Instagram Explore",
    "Facebook Marketplace",
  ],
  "Portrait 4:5": [
    "Facebook & Instagram Feed",
    "Instagram Profile Feed",
  ],
  "Vertical 9:16": [
    "Instagram & Facebook Stories",
    "Instagram Reels",
    "Facebook Reels",
  ],
};

export const ALL_META_PLACEMENTS: string[] = [
  "Facebook & Instagram Feed",
  "Instagram Explore",
  "Facebook Marketplace",
  "Instagram Profile Feed",
  "Instagram & Facebook Stories",
  "Instagram Reels",
  "Facebook Reels",
];

export function formatToAspectRatio(format: CreativeFormat): CreativeAspectRatio {
  if (format === "Portrait 4:5") return "4:5";
  if (format === "Vertical 9:16") return "9:16";
  return "1:1";
}

export function aspectRatioToFormat(aspectRatio: CreativeAspectRatio): CreativeFormat {
  if (aspectRatio === "4:5") return "Portrait 4:5";
  if (aspectRatio === "9:16") return "Vertical 9:16";
  return "Square 1:1";
}

export function isPlacementValidForFormat(
  format: CreativeFormat,
  placement: string
): boolean {
  const allowed = FORMAT_TO_VALID_PLACEMENTS[format] || [];
  return allowed.includes(placement);
}

export function resolveValidPlacementForFormat(
  format: CreativeFormat,
  preferredPlacement?: string | null
): string {
  const allowed = FORMAT_TO_VALID_PLACEMENTS[format] || ["Facebook & Instagram Feed"];
  if (preferredPlacement && allowed.includes(preferredPlacement)) {
    return preferredPlacement;
  }
  return allowed[0];
}

export function getSupportedCtasForObjective(
  goal: StrategyPrimaryGoal,
  destination?: string | null
): string[] {
  const normalizedDest = (destination || "").toLowerCase();

  if (
    normalizedDest.includes("whatsapp") ||
    normalizedDest.includes("messenger")
  ) {
    return ["Send Message", "Learn More", "Contact Us", "Get Quote"];
  }

  if (goal === "Lead generation") {
    if (normalizedDest.includes("website") || normalizedDest.includes("landing")) {
      return [
        "Get Quote",
        "Learn More",
        "Contact Us",
        "Book Now",
        "Sign Up",
        "Apply Now",
      ];
    }
    return [
      "Get Quote",
      "Learn More",
      "Sign Up",
      "Apply Now",
      "Book Now",
      "Contact Us",
    ];
  }

  if (goal === "Engagement") {
    return [
      "Learn More",
      "Send Message",
      "Contact Us",
      "Shop Now",
      "Get Quote",
    ];
  }

  if (goal === "Traffic") {
    return [
      "Learn More",
      "Visit Website",
      "Shop Now",
      "Book Now",
      "Contact Us",
    ];
  }

  // Brand awareness
  return ["Learn More", "Watch More", "Contact Us", "Visit Website"];
}

export const AD_COPY_LIMITS = {
  primaryTextRecommendedMax: 125,
  primaryTextHardMax: 2200,
  headlineRecommendedMax: 40,
  headlineHardMax: 255,
} as const;

export const CREATIVE_UPLOAD_RULES = {
  maxBytes: 15 * 1024 * 1024, // 15 MB
  acceptedMimeTypes: ["image/png", "image/jpeg", "image/webp"] as const,
  minWidth: 320,
  minHeight: 320,
  maxWidth: 8192,
  maxHeight: 8192,
};

export function validateAspectRatioFit(
  width: number,
  height: number,
  expectedFormat?: CreativeFormat
): {
  detectedAspectRatio: CreativeAspectRatio;
  ratioValue: number;
  matchesExpected: boolean;
  warning?: string;
} {
  const ratio = width / Math.max(height, 1);
  // Pick closest standard Meta aspect ratio
  const candidates: Array<{ ar: CreativeAspectRatio; target: number }> = [
    { ar: "1:1", target: 1.0 },
    { ar: "4:5", target: 0.8 },
    { ar: "9:16", target: 9 / 16 },
  ];
  let best = candidates[0];
  let bestDiff = Math.abs(ratio - best.target);
  for (const c of candidates.slice(1)) {
    const diff = Math.abs(ratio - c.target);
    if (diff < bestDiff) {
      best = c;
      bestDiff = diff;
    }
  }

  if (!expectedFormat) {
    return {
      detectedAspectRatio: best.ar,
      ratioValue: ratio,
      matchesExpected: true,
    };
  }

  const expectedOption =
    CREATIVE_FORMAT_OPTIONS.find((o) => o.format === expectedFormat) ||
    CREATIVE_FORMAT_OPTIONS[0];
  const diffFromExpected = Math.abs(ratio - expectedOption.targetRatioNumeric);
  // Allow reasonable tolerance (+/- 20%) before alerting user of cropping
  const matchesExpected = diffFromExpected <= expectedOption.targetRatioNumeric * 0.24;

  return {
    detectedAspectRatio: matchesExpected ? expectedOption.aspectRatio : best.ar,
    ratioValue: ratio,
    matchesExpected,
    warning: matchesExpected
      ? undefined
      : `Uploaded image (${width}×${height}) is closer to ${best.ar} than ${expectedFormat} (${expectedOption.recommendedSize}) and may be cropped in Meta placements.`,
  };
}
