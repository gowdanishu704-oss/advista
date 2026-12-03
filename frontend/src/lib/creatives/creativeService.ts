import crypto from "node:crypto";
import { generateAdConcepts, generateCreativeImage } from "./geminiProvider";
import { getCreativeMetadata, saveCreativeFile } from "./mediaStorage";
import { CreativeAssetItem, GenerateCreativesRequest } from "./types";

const inFlightKeys = new Set<string>();

export async function generateCreativesWithGemini(
  input: GenerateCreativesRequest,
  organizationId?: string
): Promise<{ generationId: string; creatives: CreativeAssetItem[] }> {
  const maxCount = Math.min(Math.max(Number(input.count) || 3, 1), 3);
  const aspectRatio = input.aspectRatio || "1:1";
  const lockKey = `${organizationId || "anon"}:${input.campaignDraftId || "none"}:${input.businessDescription.slice(0, 80)}`;

  if (inFlightKeys.has(lockKey)) {
    throw new Error("DUPLICATE_REQUEST: A creative generation request is already in progress.");
  }

  inFlightKeys.add(lockKey);
  try {
    const concepts = await generateAdConcepts(input, maxCount);
    const generationId = `gen_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const creatives: CreativeAssetItem[] = [];

    for (const concept of concepts) {
      try {
        const img = await generateCreativeImage(concept.imagePrompt, aspectRatio);
        const saved = saveCreativeFile({
          buffer: img.buffer,
          mimeType: img.mimeType,
          meta: {
            campaignDraftId: input.campaignDraftId,
            organizationId,
            businessDescription: input.businessDescription,
            imagePrompt: concept.imagePrompt,
            concept,
            provider: "gemini",
            model: img.model,
          },
        });

        creatives.push({
          id: saved.id,
          title: concept.title,
          headline: concept.headline,
          primaryText: concept.primaryText,
          description: concept.description,
          cta: concept.cta,
          imageUrl: `/api/creatives/${saved.id}`,
          aspectRatio,
          source: "gemini",
          status: "ready",
        });
      } catch (err) {
        creatives.push({
          id: `failed_${crypto.randomBytes(4).toString("hex")}`,
          title: concept.title,
          headline: concept.headline,
          primaryText: concept.primaryText,
          description: concept.description,
          cta: concept.cta,
          imageUrl: "",
          aspectRatio,
          source: "gemini",
          status: "failed",
          error: err instanceof Error ? err.message : "Image generation failed",
        });
      }
    }

    return { generationId, creatives };
  } finally {
    inFlightKeys.delete(lockKey);
  }
}

export async function regenerateCreativeWithGemini(
  creativeId: string,
  improvementPrompt?: string,
  organizationId?: string
): Promise<CreativeAssetItem> {
  const existing = getCreativeMetadata(creativeId);
  if (!existing) {
    throw new Error("NOT_FOUND: Original creative not found.");
  }

  const basePrompt = existing.imagePrompt || existing.businessDescription;
  const combinedPrompt = improvementPrompt
    ? `${basePrompt}\nImprovement requested: ${improvementPrompt}`
    : basePrompt;

  const img = await generateCreativeImage(combinedPrompt, "1:1");
  const saved = saveCreativeFile({
    buffer: img.buffer,
    mimeType: img.mimeType,
    meta: {
      campaignDraftId: existing.campaignDraftId,
      organizationId: organizationId || existing.organizationId,
      businessDescription: existing.businessDescription,
      imagePrompt: combinedPrompt,
      concept: existing.concept,
      provider: "gemini",
      model: img.model,
      parentCreativeId: existing.id,
    },
  });

  return {
    id: saved.id,
    title: existing.concept?.title || "Regenerated Creative",
    headline: existing.concept?.headline || "Advertising Creative",
    primaryText: existing.concept?.primaryText || "",
    description: existing.concept?.description || existing.businessDescription,
    cta: existing.concept?.cta || "Learn More",
    imageUrl: `/api/creatives/${saved.id}`,
    aspectRatio: "1:1",
    source: "gemini",
    status: "ready",
  };
}
