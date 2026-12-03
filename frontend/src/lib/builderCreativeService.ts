import {
  callConfiguredImageProvider,
  getCreativeAiCapabilities,
  saveCreativeBufferToDisk,
} from "@/lib/aiCreativeService";
import { renderDemoCreativePng } from "@/lib/demoCreativePng";
import {
  newBuilderId,
  type BuilderCreativeAsset,
  type BuilderCreativeGenerationInput,
  type BuilderDraftRecord,
} from "@/lib/builderDraftsStore";

/**
 * AI creative generation for the Campaign Builder "Generate with AI" workflow.
 * Uses the configured AI provider (Gemini / OpenAI) for concepts and images when
 * available; otherwise a clearly labelled demo generator produces usable image
 * creatives derived from the client's own business description.
 */

export interface BuilderCreativeConcept {
  title: string;
  headline: string;
  description: string;
  primaryText: string;
  visualDirection: string;
}

export const BUILDER_CREATIVES_PER_BATCH = 3;

export function getBuilderCreativeCapabilities() {
  const caps = getCreativeAiCapabilities();
  return {
    imageAiConfigured: caps.imageAiConfigured,
    copyAiConfigured: caps.copyAiConfigured,
    provider: caps.provider,
    imageModel: caps.imageModel,
    mode: caps.imageAiConfigured ? ("ai" as const) : ("demo" as const),
  };
}

const clean = (v: string | undefined | null) => (v || "").replace(/\s+/g, " ").trim();

/** The business focus (what to show), derived from the most specific input available. */
export function deriveBusinessFocus(input: BuilderCreativeGenerationInput): string {
  const industry = clean(input.industry);
  if (industry) return industry;
  const firstKeyword = clean(input.keywords.split(",")[0]);
  if (firstKeyword) return firstKeyword;
  const desc = clean(input.description)
    .replace(/^(we|i)\s+(provide|offer|run|sell|are|do|have)\s+(an?\s+|the\s+)?/i, "")
    .split(/[.,;!?\n]| in | for | and want| to /i)[0]
    ?.trim();
  return desc && desc.length >= 3 ? desc.slice(0, 48) : "your business";
}

function titleCase(s: string): string {
  return s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

const DEMO_ANGLES: Array<{
  title: string;
  headline: (f: string, loc: string, biz: string) => string;
  description: (f: string, loc: string, biz: string) => string;
  primary: (f: string, loc: string, biz: string, goal: string) => string;
  visual: (f: string, loc: string) => string;
}> = [
  {
    title: "Trusted Expertise",
    headline: (f, loc) => `Trusted ${titleCase(f)}${loc ? ` in ${loc}` : ""}`,
    description: (f) => `Builds confidence by showing experienced ${f} professionals at work.`,
    primary: (f, loc, biz) =>
      `${biz || "Our team"} delivers dependable ${f}${loc ? ` across ${loc}` : ""}. Experienced people, clear pricing and fast response.`,
    visual: (f) => `Professional team delivering ${f}, confident and approachable, real work environment.`,
  },
  {
    title: "Results That Matter",
    headline: (f) => `${titleCase(f)} That Delivers Results`,
    description: (f) => `Focuses on the outcome customers get from ${f}.`,
    primary: (f, _loc, biz, goal) =>
      `See the difference quality ${f} makes. ${biz ? `${biz} helps` : "We help"} you ${goal ? goal.toLowerCase() : "get results"} without the hassle.`,
    visual: (f) => `Finished, high-quality result of ${f}, clean bright composition highlighting the outcome.`,
  },
  {
    title: "Quick Enquiry Offer",
    headline: (f, loc) => `Get a Free ${titleCase(f)} Quote${loc ? ` in ${loc}` : ""}`,
    description: (f) => `Direct call-to-action inviting people to enquire about ${f} today.`,
    primary: (f, loc) =>
      `Looking for ${f}${loc ? ` in ${loc}` : ""}? Send us a quick enquiry and get a free, no-obligation quote today.`,
    visual: (f) => `Friendly customer consultation about ${f}, inviting and action-oriented.`,
  },
  {
    title: "Local & Reliable",
    headline: (f, loc) => `${loc ? `${loc}'s` : "Your"} Reliable ${titleCase(f)} Partner`,
    description: (f, loc) => `Highlights a local, reliable ${f} provider${loc ? ` serving ${loc}` : ""}.`,
    primary: (f, loc, biz) =>
      `${biz || "We"} ${biz ? "is" : "are"} the local choice for ${f}${loc ? ` in ${loc}` : ""}. On time, every time.`,
    visual: (f, loc) => `Local ${f} service${loc ? ` in ${loc}` : ""}, recognisable everyday setting, warm natural light.`,
  },
  {
    title: "Premium Quality",
    headline: (f) => `Premium ${titleCase(f)}, Done Right`,
    description: (f) => `Positions the business as a premium, quality-first ${f} provider.`,
    primary: (f, _loc, biz) =>
      `Quality you can see. ${biz || "Our team"} brings care and precision to every ${f} project.`,
    visual: (f) => `Premium close-up detail of ${f}, elegant lighting, high-end commercial photography.`,
  },
  {
    title: "Problem Solved",
    headline: (f) => `Need ${titleCase(f)}? We've Got You`,
    description: (f) => `Speaks to the customer's need and positions ${f} as the solution.`,
    primary: (f, loc) =>
      `Stop searching. Get expert ${f}${loc ? ` in ${loc}` : ""} from a team that answers fast and gets it done.`,
    visual: (f) => `Relieved happy customer after receiving ${f}, authentic lifestyle moment.`,
  },
];

export function buildDemoConcepts(
  input: BuilderCreativeGenerationInput,
  count: number,
  offset: number
): BuilderCreativeConcept[] {
  const focus = deriveBusinessFocus(input);
  const loc = clean(input.targetLocation).split(",")[0]?.trim() || "";
  const biz = clean(input.businessName);
  const goal = clean(input.campaignGoal);
  return Array.from({ length: count }, (_, i) => {
    const angle = DEMO_ANGLES[(offset + i) % DEMO_ANGLES.length];
    return {
      title: angle.title,
      headline: angle.headline(focus, loc, biz).slice(0, 60),
      description: angle.description(focus, loc, biz),
      primaryText: angle.primary(focus, loc, biz, goal),
      visualDirection: angle.visual(focus, loc),
    };
  });
}

function describeContext(input: BuilderCreativeGenerationInput): string[] {
  return [
    `Business description: ${clean(input.description)}`,
    input.businessName ? `Business name: ${clean(input.businessName)}` : "",
    input.industry ? `Industry / category: ${clean(input.industry)}` : "",
    input.keywords ? `Keywords: ${clean(input.keywords)}` : "",
    input.campaignGoal ? `Campaign goal: ${clean(input.campaignGoal)}` : "",
    input.targetLocation ? `Target location: ${clean(input.targetLocation)}` : "",
    input.audienceSummary ? `Audience: ${clean(input.audienceSummary)}` : "",
    input.budgetSummary ? `Budget context: ${clean(input.budgetSummary)}` : "",
    input.callToAction ? `Call to action: ${clean(input.callToAction)}` : "",
    input.preferredStyle ? `Preferred visual style: ${clean(input.preferredStyle)}` : "",
  ].filter(Boolean);
}

/** Asks the configured text model for ad concepts; returns null on any failure. */
async function generateConceptsWithAi(
  input: BuilderCreativeGenerationInput,
  count: number,
  avoidTitles: string[]
): Promise<BuilderCreativeConcept[] | null> {
  const caps = getCreativeAiCapabilities();
  if (!caps.copyAiConfigured || !caps.provider || !caps.copyModel) return null;

  const prompt = [
    `You create Facebook/Instagram image ad concepts for a real business. Return ONLY JSON.`,
    ...describeContext(input),
    avoidTitles.length ? `Make them clearly different from these existing concepts: ${avoidTitles.join("; ")}` : "",
    `Create exactly ${count} distinct concepts. Every concept must visually depict THIS business's actual product or service — never generic stock imagery.`,
    `JSON shape: {"creatives":[{"title":"short variation name","headline":"<= 40 chars","description":"one sentence explaining the creative","primaryText":"<= 125 chars ad text","visualDirection":"what the image should show"}]}`,
  ]
    .filter(Boolean)
    .join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    let raw = "";
    if (caps.provider === "gemini") {
      const key = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_AI_API_KEY?.trim() || "";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(caps.copyModel)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.8, responseMimeType: "application/json" },
          }),
          signal: controller.signal,
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("\n") || "";
    } else {
      const key = process.env.OPENAI_API_KEY?.trim() || "";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: caps.copyModel,
          temperature: 0.8,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      raw = data.choices?.[0]?.message?.content || "";
    }

    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    const parsed = JSON.parse(start !== -1 && end > start ? raw.slice(start, end + 1) : raw) as {
      creatives?: Array<Partial<BuilderCreativeConcept>>;
    };
    const concepts = (parsed.creatives || [])
      .filter((c) => c.headline && c.visualDirection)
      .slice(0, count)
      .map((c, i) => ({
        title: clean(c.title) || `Variation ${i + 1}`,
        headline: clean(c.headline).slice(0, 60),
        description: clean(c.description) || clean(c.visualDirection),
        primaryText: clean(c.primaryText) || clean(c.description),
        visualDirection: clean(c.visualDirection),
      }));
    return concepts.length === count ? concepts : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function buildBuilderImagePrompt(
  input: BuilderCreativeGenerationInput,
  concept: BuilderCreativeConcept
): string {
  const focus = deriveBusinessFocus(input);
  return [
    `Professional social media advertisement image (square 1:1, Facebook & Instagram feed) for a real business.`,
    ...describeContext(input),
    `Subject: the image must clearly show ${focus} — the actual product or service of this business. Do not show unrelated or generic imagery.`,
    `Concept: ${concept.title}. Visual direction: ${concept.visualDirection}.`,
    `Headline the ad will carry: "${concept.headline}".`,
    input.preferredStyle ? `Style: ${clean(input.preferredStyle)}.` : `Style: clean, modern commercial photography.`,
    `Crisp lighting, authentic setting, generous negative space, no watermarks, no distorted text.`,
  ].join(" ");
}

async function renderConceptImage(params: {
  draft: BuilderDraftRecord;
  input: BuilderCreativeGenerationInput;
  concept: BuilderCreativeConcept;
  index: number;
  variantSeed: number;
}): Promise<
  Pick<
    BuilderCreativeAsset,
    "imageUrl" | "mimeType" | "width" | "height" | "status" | "errorMessage" | "provider" | "model" | "promptUsed" | "generationMode"
  >
> {
  const caps = getCreativeAiCapabilities();
  const promptUsed = buildBuilderImagePrompt(params.input, params.concept);
  const folder = `builder_${params.draft.id}`;

  if (!caps.imageAiConfigured) {
    const rendered = renderDemoCreativePng({
      aspectRatio: "1:1",
      conceptIndex: params.index,
      conceptLabel: `Variation ${params.index + 1}`,
      conceptTitle: params.concept.headline,
      businessTitle: clean(params.input.businessName) || titleCase(deriveBusinessFocus(params.input)),
      ctaLabel: clean(params.input.callToAction) || "Learn More",
      variantSeed: params.variantSeed,
    });
    return {
      imageUrl: saveCreativeBufferToDisk({ strategyId: folder, buffer: rendered.buffer, extension: "png" }),
      mimeType: "image/png",
      width: rendered.width,
      height: rendered.height,
      status: "ready",
      errorMessage: null,
      provider: "advista-demo",
      model: "local-demo-engine",
      promptUsed,
      generationMode: "demo",
    };
  }

  try {
    const img = await callConfiguredImageProvider(promptUsed, "1:1");
    return {
      imageUrl: saveCreativeBufferToDisk({ strategyId: folder, buffer: img.buffer, extension: img.extension }),
      mimeType: img.mimeType,
      width: img.width,
      height: img.height,
      status: "ready",
      errorMessage: null,
      provider: img.provider,
      model: img.model,
      promptUsed,
      generationMode: "ai",
    };
  } catch (err) {
    return {
      imageUrl: null,
      mimeType: null,
      width: null,
      height: null,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Image generation failed.",
      provider: caps.provider,
      model: caps.imageModel,
      promptUsed,
      generationMode: "ai",
    };
  }
}

/** Generates a fresh batch of creatives (at least three) for a Campaign Builder draft. */
export async function generateBuilderCreativeBatch(params: {
  draft: BuilderDraftRecord;
  input: BuilderCreativeGenerationInput;
  userId: string;
  count?: number;
}): Promise<{ assets: BuilderCreativeAsset[]; readyCount: number; firstError: string | null }> {
  const count = Math.max(BUILDER_CREATIVES_PER_BATCH, params.count || BUILDER_CREATIVES_PER_BATCH);
  const existingAi = params.draft.creatives.filter((c) => c.source === "ai");
  const offset = existingAi.length;
  const concepts =
    (await generateConceptsWithAi(params.input, count, existingAi.map((c) => c.headline).slice(-6))) ||
    buildDemoConcepts(params.input, count, offset);

  const batchId = newBuilderId("batch");
  const assets: BuilderCreativeAsset[] = [];
  for (let i = 0; i < concepts.length; i++) {
    const concept = concepts[i];
    const rendered = await renderConceptImage({
      draft: params.draft,
      input: params.input,
      concept,
      index: i,
      variantSeed: offset,
    });
    const now = new Date().toISOString();
    assets.push({
      id: newBuilderId("bca"),
      draftId: params.draft.id,
      organizationId: params.draft.organizationId,
      userId: params.userId,
      source: "ai",
      batchId,
      title: concept.title,
      description: concept.description,
      headline: concept.headline,
      primaryText: concept.primaryText,
      visualDirection: concept.visualDirection,
      fileName: null,
      previousVersions: [],
      createdAt: now,
      updatedAt: now,
      ...rendered,
    });
  }

  const failed = assets.find((a) => a.status === "failed");
  return {
    assets,
    readyCount: assets.filter((a) => a.status === "ready").length,
    firstError: failed?.errorMessage || null,
  };
}

/** Regenerates one creative card in place, keeping the earlier image as a previous version. */
export async function regenerateBuilderCreative(params: {
  draft: BuilderDraftRecord;
  asset: BuilderCreativeAsset;
  input: BuilderCreativeGenerationInput;
}): Promise<BuilderCreativeAsset> {
  const concept: BuilderCreativeConcept = {
    title: params.asset.title,
    headline: params.asset.headline,
    description: params.asset.description,
    primaryText: params.asset.primaryText,
    visualDirection: `${params.asset.visualDirection} Create a fresh composition distinct from earlier versions.`,
  };
  const index = Math.max(0, params.draft.creatives.findIndex((c) => c.id === params.asset.id));
  const rendered = await renderConceptImage({
    draft: params.draft,
    input: params.input,
    concept,
    index,
    variantSeed: params.asset.previousVersions.length + 1 + index,
  });
  if (rendered.status !== "ready") {
    return { ...params.asset, errorMessage: rendered.errorMessage, updatedAt: new Date().toISOString() };
  }
  const previousVersions = params.asset.imageUrl
    ? [
        {
          imageUrl: params.asset.imageUrl,
          title: params.asset.title,
          description: params.asset.description,
          savedAt: params.asset.updatedAt,
        },
        ...params.asset.previousVersions,
      ].slice(0, 8)
    : params.asset.previousVersions;
  return {
    ...params.asset,
    ...rendered,
    previousVersions,
    updatedAt: new Date().toISOString(),
  };
}

/** Validates and normalizes a generation request body. */
export function normalizeGenerationInput(
  body: Record<string, unknown>
): { ok: true; input: BuilderCreativeGenerationInput } | { ok: false; message: string } {
  const str = (k: string, max = 500) =>
    typeof body[k] === "string" ? (body[k] as string).trim().slice(0, max) : "";
  const description = str("description", 2000);
  if (description.length < 20 || description.split(/\s+/).filter(Boolean).length < 4) {
    return {
      ok: false,
      message:
        "Describe your business and what you want to advertise in a little more detail (at least 20 characters).",
    };
  }
  return {
    ok: true,
    input: {
      description,
      businessName: str("businessName", 120),
      industry: str("industry", 120),
      keywords: str("keywords", 400),
      campaignGoal: str("campaignGoal", 120),
      targetLocation: str("targetLocation", 160),
      preferredStyle: str("preferredStyle", 120),
      audienceSummary: str("audienceSummary", 300),
      budgetSummary: str("budgetSummary", 160),
      callToAction: str("callToAction", 40),
    },
  };
}
