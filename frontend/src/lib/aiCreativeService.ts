import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  getAiServiceCapabilities,
} from "@/lib/aiStrategyService";
import { renderDemoCreativePng } from "@/lib/demoCreativePng";
import {
  CREATIVE_UPLOAD_RULES,
  formatToAspectRatio,
  getSupportedCtasForObjective,
  resolveValidPlacementForFormat,
  validateAspectRatioFit,
} from "@/lib/creativeStudioRules";
import type {
  AiStrategyRecord,
  CopyVariationOption,
  CreativeAspectRatio,
  CreativeAssetRecord,
  CreativeConceptPlan,
  CreativeFormat,
} from "@/lib/strategiesStore";

export interface InspectedImageInfo {
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  extension: "png" | "jpg" | "webp";
  width: number;
  height: number;
}

export interface CreativeAiErrorResult {
  ok: false;
  status: number;
  code: string;
  message: string;
  missingEnvVars?: string[];
}

export interface CreativeAiCapabilities {
  imageAiConfigured: boolean;
  copyAiConfigured: boolean;
  provider: "gemini" | "openai" | null;
  imageModel: string | null;
  copyModel: string | null;
  missingEnvVars: string[];
}

export function getCreativeAiCapabilities(): CreativeAiCapabilities {
  const base = getAiServiceCapabilities();
  if (!base.aiConfigured || !base.provider) {
    return {
      imageAiConfigured: false,
      copyAiConfigured: false,
      provider: null,
      imageModel: null,
      copyModel: null,
      missingEnvVars: base.missingEnvVars,
    };
  }

  const imageModel =
    base.provider === "gemini"
      ? process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image"
      : process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-1";

  return {
    imageAiConfigured: true,
    copyAiConfigured: true,
    provider: base.provider,
    imageModel,
    copyModel: base.model,
    missingEnvVars: [],
  };
}

function resolveFrontendPublicUploadsDir(strategyId: string): {
  diskDir: string;
  publicPrefix: string;
} {
  const safeStrategyId = strategyId.replace(/[^a-zA-Z0-9_-]/g, "");
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  const frontendRoot = inFrontend ? cwd : path.join(cwd, "frontend");
  const diskDir = path.join(
    frontendRoot,
    "public",
    "uploads",
    "creatives",
    safeStrategyId
  );
  fs.mkdirSync(diskDir, { recursive: true });
  return {
    diskDir,
    publicPrefix: `/uploads/creatives/${safeStrategyId}`,
  };
}

export function saveCreativeBufferToDisk(params: {
  strategyId: string;
  buffer: Buffer;
  extension: "png" | "jpg" | "webp";
}): string {
  const { diskDir, publicPrefix } = resolveFrontendPublicUploadsDir(
    params.strategyId
  );
  const rand = crypto.randomBytes(6).toString("hex");
  const fileName = `crt_${Date.now()}_${rand}.${params.extension}`;
  fs.writeFileSync(path.join(diskDir, fileName), params.buffer);
  return `${publicPrefix}/${fileName}`;
}

/**
 * Inspects image magic bytes and binary header dimensions for PNG, JPEG, and WebP.
 * Prevents extension/MIME spoofing and enables server-side aspect-ratio validation.
 */
export function inspectImageBuffer(
  buffer: Buffer,
  declaredMime?: string | null
): InspectedImageInfo | null {
  if (!buffer || buffer.length < 16) return null;

  // 1. PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    if (buffer.length < 24) return null;
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width <= 0 || height <= 0) return null;
    if (
      declaredMime &&
      declaredMime !== "image/png" &&
      declaredMime !== "application/octet-stream"
    ) {
      // Allow actual magic signature even if client OS mislabeled, as long as mime was image/*
      if (!declaredMime.startsWith("image/")) return null;
    }
    return { mimeType: "image/png", extension: "png", width, height };
  }

  // 2. JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    let offset = 2;
    while (offset + 4 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      // Standalone markers (RST, SOI, EOI, TEM)
      if (
        marker === 0x01 ||
        (marker >= 0xd0 && marker <= 0xd9) ||
        marker === 0xff
      ) {
        offset += 2;
        continue;
      }
      if (offset + 3 >= buffer.length) break;
      const segLength = buffer.readUInt16BE(offset + 2);
      if (segLength < 2) break;

      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 8 < buffer.length) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) {
          return { mimeType: "image/jpeg", extension: "jpg", width, height };
        }
      }
      offset += 2 + segLength;
    }
    return null;
  }

  // 3. WebP: "RIFF" .... "WEBP"
  if (
    buffer.length >= 30 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    const chunkType = buffer.toString("ascii", 12, 16);
    if (chunkType === "VP8X" && buffer.length >= 30) {
      const width =
        1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      const height =
        1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
      if (width > 0 && height > 0) {
        return { mimeType: "image/webp", extension: "webp", width, height };
      }
    }
    if (chunkType === "VP8 " && buffer.length >= 30) {
      if (
        buffer[23] === 0x9d &&
        buffer[24] === 0x01 &&
        buffer[25] === 0x2a
      ) {
        const width = buffer.readUInt16LE(26) & 0x3fff;
        const height = buffer.readUInt16LE(28) & 0x3fff;
        if (width > 0 && height > 0) {
          return { mimeType: "image/webp", extension: "webp", width, height };
        }
      }
    }
    if (chunkType === "VP8L" && buffer.length >= 25 && buffer[20] === 0x2f) {
      const b1 = buffer[21];
      const b2 = buffer[22];
      const b3 = buffer[23];
      const b4 = buffer[24];
      const width = 1 + (b1 | ((b2 & 0x3f) << 8));
      const height = 1 + (((b2 >> 6) | (b3 << 2) | ((b4 & 0x0f) << 10)));
      if (width > 0 && height > 0) {
        return { mimeType: "image/webp", extension: "webp", width, height };
      }
    }
  }

  return null;
}

export function validateUploadedCreativeBuffer(params: {
  buffer: Buffer;
  declaredMime?: string | null;
  expectedFormat?: CreativeFormat;
}):
  | {
      ok: true;
      info: InspectedImageInfo;
      aspectRatio: CreativeAspectRatio;
      aspectWarning?: string;
    }
  | { ok: false; message: string } {
  if (params.buffer.length === 0) {
    return { ok: false, message: "Uploaded file is empty." };
  }
  if (params.buffer.length > CREATIVE_UPLOAD_RULES.maxBytes) {
    return {
      ok: false,
      message: "Creative image exceeds the 15 MB upload limit.",
    };
  }

  const info = inspectImageBuffer(params.buffer, params.declaredMime);
  if (!info) {
    return {
      ok: false,
      message:
        "Invalid or corrupted image file. Upload a valid PNG, JPG/JPEG, or WebP image.",
    };
  }

  if (
    info.width < CREATIVE_UPLOAD_RULES.minWidth ||
    info.height < CREATIVE_UPLOAD_RULES.minHeight
  ) {
    return {
      ok: false,
      message: `Image resolution (${info.width}×${info.height}) is too small for Meta ads. Minimum supported size is ${CREATIVE_UPLOAD_RULES.minWidth}×${CREATIVE_UPLOAD_RULES.minHeight} px.`,
    };
  }

  if (
    info.width > CREATIVE_UPLOAD_RULES.maxWidth ||
    info.height > CREATIVE_UPLOAD_RULES.maxHeight
  ) {
    return {
      ok: false,
      message: `Image resolution (${info.width}×${info.height}) exceeds maximum supported dimensions (${CREATIVE_UPLOAD_RULES.maxWidth}×${CREATIVE_UPLOAD_RULES.maxHeight} px).`,
    };
  }

  const ratioFit = validateAspectRatioFit(
    info.width,
    info.height,
    params.expectedFormat
  );

  return {
    ok: true,
    info,
    aspectRatio: ratioFit.detectedAspectRatio,
    aspectWarning: ratioFit.warning,
  };
}

export function buildCreativeConceptPrompt(params: {
  strategy: AiStrategyRecord;
  concept: CreativeConceptPlan;
  format: CreativeFormat;
  placement: string;
  customPrompt?: string;
}): string {
  const { strategy, concept, format, placement, customPrompt } = params;
  const struct = strategy.structuredStrategy;
  const location =
    strategy.targetLocation.displayName || strategy.targetLocation.rawText;
  const themes = (struct?.messagingThemes || []).slice(0, 3).join(", ");
  const aspectHint =
    format === "Vertical 9:16"
      ? "vertical 9:16 mobile-first story/reel composition with clear center safe zone"
      : format === "Portrait 4:5"
        ? "4:5 portrait social feed framing with clean focal hierarchy"
        : "1:1 square Meta feed ad photography composition";

  const lines = [
    `High-converting professional commercial advertisement visual for a real business.`,
    `Business & Offer: ${strategy.title} (${strategy.businessDescription}).`,
    `Campaign Goal: ${strategy.goal} on Meta (${placement}) targeting ${location}.`,
    `Creative Concept: "${concept.title}" (${concept.format}).`,
    `Hook Theme: ${concept.hookText}.`,
    `Visual Direction: ${concept.visualDirection}.`,
    themes ? `Core Brand Themes: ${themes}.` : "",
    `Composition: ${aspectHint}, crisp studio lighting, natural editorial realism, authentic environment, no distorted text or watermarks, generous negative space for Meta overlay clarity.`,
    customPrompt?.trim()
      ? `Additional User Creative Direction: ${customPrompt.trim()}.`
      : "",
  ].filter(Boolean);

  return lines.join(" ");
}

import { generateCreativeImage } from "@/lib/creatives/geminiProvider";

async function generateImageWithGemini(
  prompt: string,
  aspectRatio: CreativeAspectRatio,
  apiKey: string,
  model: string
): Promise<{ buffer: Buffer; mimeType: string; extension: "png" | "jpg" | "webp" }> {
  const imageProvider = (process.env.AI_IMAGE_PROVIDER?.trim() || "gemini").toLowerCase();
  if (imageProvider === "cloudflare") {
    const cf = await generateCreativeImage(prompt, aspectRatio);
    const extension: "png" | "jpg" | "webp" = cf.mimeType.includes("jpeg") || cf.mimeType.includes("jpg")
      ? "jpg"
      : cf.mimeType.includes("webp")
        ? "webp"
        : "png";
    return { buffer: cf.buffer, mimeType: cf.mimeType, extension };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    if (model.toLowerCase().includes("imagen")) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:predict?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: {
            sampleCount: 1,
            aspectRatio,
          },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(
          `Gemini Imagen returned HTTP ${res.status}: ${errBody.slice(0, 220)}`
        );
      }

      const data = (await res.json()) as {
        predictions?: Array<{
          bytesBase64Encoded?: string;
          mimeType?: string;
        }>;
      };
      const first = data.predictions?.[0];
      if (!first?.bytesBase64Encoded) {
        throw new Error("Gemini Imagen returned no image bytes.");
      }

      const mime = first.mimeType || "image/png";
      const extension: "png" | "jpg" | "webp" =
        mime.includes("jpeg") || mime.includes("jpg")
          ? "jpg"
          : mime.includes("webp")
            ? "webp"
            : "png";

      return {
        buffer: Buffer.from(first.bytesBase64Encoded, "base64"),
        mimeType: mime,
        extension,
      };
    }

    // Gemini native image generation model (e.g. gemini-2.0-flash-exp-image-generation)
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Gemini image generation returned HTTP ${res.status}: ${errBody.slice(0, 220)}`
      );
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string };
          }>;
        };
      }>;
    };

    const imagePart = json.candidates?.[0]?.content?.parts?.find(
      (p) => p.inlineData?.data
    );
    if (!imagePart?.inlineData?.data) {
      throw new Error("Gemini image model did not return image data.");
    }
    const mime = imagePart.inlineData.mimeType || "image/png";
    const extension: "png" | "jpg" | "webp" =
      mime.includes("jpeg") || mime.includes("jpg")
        ? "jpg"
        : mime.includes("webp")
          ? "webp"
          : "png";

    return {
      buffer: Buffer.from(imagePart.inlineData.data, "base64"),
      mimeType: mime,
      extension,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function generateImageWithOpenAI(
  prompt: string,
  aspectRatio: CreativeAspectRatio,
  apiKey: string,
  model: string
): Promise<{ buffer: Buffer; mimeType: string; extension: "png" | "jpg" | "webp" }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  const isGptImage = model.toLowerCase().startsWith("gpt-image");
  const size = isGptImage
    ? aspectRatio === "1:1"
      ? "1024x1024"
      : "1024x1536"
    : aspectRatio === "1:1"
      ? "1024x1024"
      : "1024x1792";

  try {
    const payload: Record<string, unknown> = {
      model,
      prompt,
      n: 1,
      size,
    };
    if (!isGptImage) {
      payload.response_format = "b64_json";
    }

    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `OpenAI Images returned HTTP ${res.status}: ${errBody.slice(0, 220)}`
      );
    }

    const data = (await res.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    };
    const first = data.data?.[0];
    if (first?.b64_json) {
      return {
        buffer: Buffer.from(first.b64_json, "base64"),
        mimeType: "image/png",
        extension: "png",
      };
    }

    if (first?.url) {
      const imgRes = await fetch(first.url, { signal: controller.signal });
      if (!imgRes.ok) {
        throw new Error(`Unable to download generated OpenAI image (${imgRes.status}).`);
      }
      const arr = await imgRes.arrayBuffer();
      const mime = imgRes.headers.get("content-type") || "image/png";
      const extension: "png" | "jpg" | "webp" =
        mime.includes("jpeg") || mime.includes("jpg")
          ? "jpg"
          : mime.includes("webp")
            ? "webp"
            : "png";
      return {
        buffer: Buffer.from(arr),
        mimeType: mime,
        extension,
      };
    }

    throw new Error("OpenAI Images API returned neither b64_json nor image URL.");
  } finally {
    clearTimeout(timer);
  }
}

export async function callConfiguredImageProvider(
  prompt: string,
  aspectRatio: CreativeAspectRatio
): Promise<{
  buffer: Buffer;
  mimeType: string;
  extension: "png" | "jpg" | "webp";
  width: number | null;
  height: number | null;
  provider: "gemini" | "openai";
  model: string;
}> {
  const caps = getCreativeAiCapabilities();
  if (!caps.imageAiConfigured || !caps.provider || !caps.imageModel) {
    const err = new Error(
      "Live AI creative image generation is unavailable because neither GEMINI_API_KEY nor OPENAI_API_KEY is configured on the server."
    ) as Error & { code?: string; status?: number; missingEnvVars?: string[] };
    err.code = "AI_SERVICE_NOT_CONFIGURED";
    err.status = 503;
    err.missingEnvVars = caps.missingEnvVars;
    throw err;
  }

  let raw: { buffer: Buffer; mimeType: string; extension: "png" | "jpg" | "webp" };
  if (caps.provider === "gemini") {
    const key =
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.GOOGLE_AI_API_KEY?.trim() ||
      "";
    raw = await generateImageWithGemini(prompt, aspectRatio, key, caps.imageModel);
  } else {
    const key = process.env.OPENAI_API_KEY?.trim() || "";
    raw = await generateImageWithOpenAI(prompt, aspectRatio, key, caps.imageModel);
  }

  const inspected = inspectImageBuffer(raw.buffer, raw.mimeType);
  return {
    buffer: raw.buffer,
    mimeType: inspected?.mimeType || raw.mimeType,
    extension: inspected?.extension || raw.extension,
    width: inspected?.width ?? null,
    height: inspected?.height ?? null,
    provider: caps.provider,
    model: caps.imageModel,
  };
}

export function deriveConceptsForCreativeGeneration(
  strategy: AiStrategyRecord
): Array<{
  conceptIndex: number;
  conceptNumberLabel: string;
  conceptName: string;
  description: string;
  conceptPlan: CreativeConceptPlan;
}> {
  const struct = strategy.structuredStrategy;
  const allConcepts = struct?.creativeConcepts || [];
  const selectedIndices =
    struct?.selectedConceptIndices && struct.selectedConceptIndices.length > 0
      ? struct.selectedConceptIndices
      : allConcepts.map((_, i) => i);

  const chosen = selectedIndices
    .map((idx) => ({ idx, plan: allConcepts[idx] }))
    .filter((item): item is { idx: number; plan: CreativeConceptPlan } =>
      Boolean(item.plan)
    );

  const list =
    chosen.length > 0
      ? chosen.slice(0, 3)
      : allConcepts.slice(0, 3).map((plan, idx) => ({ idx, plan }));

  if (list.length > 0) {
    return list.map((item, position) => ({
      conceptIndex: item.idx,
      conceptNumberLabel: `Concept ${String(position + 1).padStart(2, "0")}`,
      conceptName: item.plan.title,
      description:
        item.plan.visualDirection ||
        item.plan.hookText ||
        `Creative direction formatted for ${item.plan.format}.`,
      conceptPlan: item.plan,
    }));
  }

  // Fallback derived strictly from the user's saved business brief (never generic demo copy)
  const fallbackName = `${strategy.title} Direction`;
  const fallbackPlan: CreativeConceptPlan = {
    title: fallbackName,
    format: "Single Image",
    hookText: struct?.selectedHeadline || strategy.title,
    visualDirection: `Clean commercial visual for ${strategy.businessDescription}`,
  };
  return [
    {
      conceptIndex: 0,
      conceptNumberLabel: "Concept 01",
      conceptName: fallbackPlan.title,
      description: fallbackPlan.visualDirection,
      conceptPlan: fallbackPlan,
    },
  ];
}

export async function generateStrategyCreativeAssets(params: {
  strategy: AiStrategyRecord;
  userId: string;
  format: CreativeFormat;
  placement: string;
  customPrompt?: string;
}): Promise<
  | {
      ok: true;
      assets: CreativeAssetRecord[];
      format: CreativeFormat;
      placement: string;
    }
  | CreativeAiErrorResult
> {
  const caps = getCreativeAiCapabilities();
  const validPlacement = resolveValidPlacementForFormat(
    params.format,
    params.placement
  );
  const aspectRatio = formatToAspectRatio(params.format);
  const concepts = deriveConceptsForCreativeGeneration(params.strategy);
  const existingCount = Array.isArray(params.strategy.creativeAssets)
    ? params.strategy.creativeAssets.length
    : 0;

  const generatedAssets: CreativeAssetRecord[] = [];
  const errors: string[] = [];
  const ctaLabel =
    params.strategy.structuredStrategy?.selectedCta ||
    params.strategy.structuredStrategy?.ctaSuggestions?.[0] ||
    "Get Quote";

  for (let i = 0; i < concepts.length; i++) {
    const c = concepts[i];
    const numberIndex = existingCount + i + 1;
    const conceptNumberLabel = `Concept ${String(numberIndex).padStart(2, "0")}`;
    const promptUsed = buildCreativeConceptPrompt({
      strategy: params.strategy,
      concept: c.conceptPlan,
      format: params.format,
      placement: validPlacement,
      customPrompt: params.customPrompt,
    });
    const now = new Date().toISOString();
    const assetId = `crt_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

    if (!caps.imageAiConfigured) {
      const rendered = renderDemoCreativePng({
        aspectRatio,
        conceptIndex: i,
        conceptLabel: conceptNumberLabel,
        conceptTitle: c.conceptName,
        businessTitle: params.strategy.title,
        ctaLabel,
        variantSeed: existingCount,
      });
      const imageUrl = saveCreativeBufferToDisk({
        strategyId: params.strategy.id,
        buffer: rendered.buffer,
        extension: "png",
      });
      generatedAssets.push({
        id: assetId,
        strategyId: params.strategy.id,
        organizationId: params.strategy.organizationId,
        userId: params.userId,
        conceptIndex: c.conceptIndex,
        conceptNumberLabel,
        conceptName: c.conceptName,
        description: c.description,
        imageUrl,
        mimeType: "image/png",
        width: rendered.width,
        height: rendered.height,
        aspectRatio,
        placement: validPlacement,
        source: "ai",
        status: "ready",
        promptUsed,
        provider: "advista-demo",
        model: "local-demo-engine",
        errorMessage: null,
        previousVersions: [],
        createdAt: now,
        updatedAt: now,
      });
      continue;
    }

    try {
      const img = await callConfiguredImageProvider(promptUsed, aspectRatio);
      const imageUrl = saveCreativeBufferToDisk({
        strategyId: params.strategy.id,
        buffer: img.buffer,
        extension: img.extension,
      });

      generatedAssets.push({
        id: assetId,
        strategyId: params.strategy.id,
        organizationId: params.strategy.organizationId,
        userId: params.userId,
        conceptIndex: c.conceptIndex,
        conceptNumberLabel,
        conceptName: c.conceptName,
        description: c.description,
        imageUrl,
        mimeType: img.mimeType,
        width: img.width,
        height: img.height,
        aspectRatio,
        placement: validPlacement,
        source: "ai",
        status: "ready",
        promptUsed,
        provider: img.provider,
        model: img.model,
        errorMessage: null,
        previousVersions: [],
        createdAt: now,
        updatedAt: now,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate creative image.";
      errors.push(msg);
      generatedAssets.push({
        id: assetId,
        strategyId: params.strategy.id,
        organizationId: params.strategy.organizationId,
        userId: params.userId,
        conceptIndex: c.conceptIndex,
        conceptNumberLabel,
        conceptName: c.conceptName,
        description: c.description,
        imageUrl: null,
        mimeType: null,
        width: null,
        height: null,
        aspectRatio,
        placement: validPlacement,
        source: "ai",
        status: "failed",
        promptUsed,
        provider: caps.provider,
        model: caps.imageModel,
        errorMessage: msg,
        previousVersions: [],
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const readyCount = generatedAssets.filter((a) => a.status === "ready").length;
  if (readyCount === 0) {
    return {
      ok: false,
      status: 502,
      code: "AI_IMAGE_GENERATION_FAILED",
      message:
        errors[0] ||
        "The configured AI image provider did not return any creatives. Please check your API key quota or upload a creative manually.",
    };
  }

  return {
    ok: true,
    assets: generatedAssets,
    format: params.format,
    placement: validPlacement,
  };
}

export async function regenerateSingleCreativeImage(params: {
  strategy: AiStrategyRecord;
  asset: CreativeAssetRecord;
  format: CreativeFormat;
  placement: string;
  customPrompt?: string;
}): Promise<
  | { ok: true; updatedAsset: CreativeAssetRecord }
  | CreativeAiErrorResult
> {
  const caps = getCreativeAiCapabilities();
  const struct = params.strategy.structuredStrategy;
  const matchedConcept: CreativeConceptPlan =
    (typeof params.asset.conceptIndex === "number"
      ? struct?.creativeConcepts?.[params.asset.conceptIndex]
      : undefined) || {
      title: params.asset.conceptName,
      format: "Single Image",
      hookText: struct?.selectedHeadline || params.strategy.title,
      visualDirection: params.asset.description,
    };

  const validPlacement = resolveValidPlacementForFormat(
    params.format,
    params.placement
  );
  const aspectRatio = formatToAspectRatio(params.format);
  const promptUsed = buildCreativeConceptPrompt({
    strategy: params.strategy,
    concept: matchedConcept,
    format: params.format,
    placement: validPlacement,
    customPrompt:
      params.customPrompt ||
      "Create a fresh photographic composition distinct from earlier versions while staying aligned with the concept.",
  });

  if (!caps.imageAiConfigured) {
    const previousVersions = params.asset.imageUrl
      ? [
          {
            imageUrl: params.asset.imageUrl,
            aspectRatio: params.asset.aspectRatio,
            width: params.asset.width ?? null,
            height: params.asset.height ?? null,
            mimeType: params.asset.mimeType ?? null,
            promptUsed: params.asset.promptUsed ?? null,
            provider: params.asset.provider ?? null,
            model: params.asset.model ?? null,
            savedAt: params.asset.updatedAt,
          },
          ...(params.asset.previousVersions || []),
        ].slice(0, 8)
      : params.asset.previousVersions || [];

    const rendered = renderDemoCreativePng({
      aspectRatio,
      conceptIndex: params.asset.conceptIndex ?? 0,
      conceptLabel: params.asset.conceptNumberLabel,
      conceptTitle: params.asset.conceptName,
      businessTitle: params.strategy.title,
      ctaLabel: struct?.selectedCta || struct?.ctaSuggestions?.[0] || "Get Quote",
      variantSeed: (params.asset.previousVersions?.length || 0) + 1,
    });
    const imageUrl = saveCreativeBufferToDisk({
      strategyId: params.strategy.id,
      buffer: rendered.buffer,
      extension: "png",
    });

    return {
      ok: true,
      updatedAsset: {
        ...params.asset,
        imageUrl,
        mimeType: "image/png",
        width: rendered.width,
        height: rendered.height,
        aspectRatio,
        placement: validPlacement,
        status: "ready",
        promptUsed,
        provider: "advista-demo",
        model: "local-demo-engine",
        errorMessage: null,
        previousVersions,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  try {
    const img = await callConfiguredImageProvider(promptUsed, aspectRatio);
    const imageUrl = saveCreativeBufferToDisk({
      strategyId: params.strategy.id,
      buffer: img.buffer,
      extension: img.extension,
    });

    const previousVersions = params.asset.imageUrl
      ? [
          {
            imageUrl: params.asset.imageUrl,
            aspectRatio: params.asset.aspectRatio,
            width: params.asset.width ?? null,
            height: params.asset.height ?? null,
            mimeType: params.asset.mimeType ?? null,
            promptUsed: params.asset.promptUsed ?? null,
            provider: params.asset.provider ?? null,
            model: params.asset.model ?? null,
            savedAt: params.asset.updatedAt,
          },
          ...(params.asset.previousVersions || []),
        ].slice(0, 8)
      : params.asset.previousVersions || [];

    return {
      ok: true,
      updatedAsset: {
        ...params.asset,
        imageUrl,
        mimeType: img.mimeType,
        width: img.width,
        height: img.height,
        aspectRatio,
        placement: validPlacement,
        status: "ready",
        promptUsed,
        provider: img.provider,
        model: img.model,
        errorMessage: null,
        previousVersions,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to regenerate creative.";
    return {
      ok: false,
      status: 502,
      code: "AI_REGENERATE_FAILED",
      message: msg,
    };
  }
}

export async function generateAdCopyVariationsWithAi(params: {
  strategy: AiStrategyRecord;
  toneOrFocus?: string;
}): Promise<
  | { ok: true; variations: CopyVariationOption[] }
  | CreativeAiErrorResult
> {
  const caps = getCreativeAiCapabilities();
  const destination =
    params.strategy.structuredStrategy?.leadGenerationApproach?.recommendedChannel ||
    null;
  const supportedCtas = getSupportedCtasForObjective(
    params.strategy.goal,
    destination
  );

  if (!caps.copyAiConfigured || !caps.provider || !caps.copyModel) {
    const loc =
      params.strategy.targetLocation.displayName ||
      params.strategy.targetLocation.rawText ||
      "your area";
    const city = loc.split(",")[0]?.trim() || loc;
    const baseTitle = params.strategy.title;
    const now = Date.now();
    return {
      ok: true,
      variations: [
        {
          id: `cvar_${now}_0`,
          angle: "Local Proof & Trust",
          primaryText: `Trusted ${baseTitle} specialists across ${city}. Get transparent pricing and speak with our experienced team today.`,
          headline: `Trusted ${baseTitle} in ${city}`,
          cta: supportedCtas[0] || "Learn More",
        },
        {
          id: `cvar_${now}_1`,
          angle: "Fast Consultation Hook",
          primaryText: `Planning your next project in ${city}? Book a quick consultation and receive a customized plan from ${baseTitle} pros.`,
          headline: `Book a Free ${city} Consultation`,
          cta: supportedCtas[1] || supportedCtas[0] || "Learn More",
        },
        {
          id: `cvar_${now}_2`,
          angle: "Direct Action Offer",
          primaryText: `Dependable results, clear timelines, and local support in ${loc}. Tap below to get started in under a minute.`,
          headline: `Request Your Estimate Today`,
          cta: supportedCtas[2] || supportedCtas[0] || "Learn More",
        },
      ],
    };
  }

  const prompt = [
    `Generate exactly 3 distinct Meta ad copy variations as strict JSON for this business strategy:`,
    `Title: ${params.strategy.title}`,
    `Business: ${params.strategy.businessDescription}`,
    `Primary Goal: ${params.strategy.goal}`,
    `Location: ${params.strategy.targetLocation.displayName || params.strategy.targetLocation.rawText}`,
    `Supported CTAs (MUST pick only from this list): ${supportedCtas.join(", ")}`,
    params.toneOrFocus?.trim()
      ? `Direction: ${params.toneOrFocus.trim()}`
      : "",
    `Return ONLY JSON matching: { "variations": [{ "angle": "Trust & Proof", "primaryText": "...", "headline": "...", "cta": "..." }] }`,
    `Keep headline concise (<= 40 characters ideally) and primaryText punchy for Meta feeds.`,
  ]
    .filter(Boolean)
    .join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    let rawText = "";
    if (caps.provider === "gemini") {
      const key =
        process.env.GEMINI_API_KEY?.trim() ||
        process.env.GOOGLE_AI_API_KEY?.trim() ||
        "";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          caps.copyModel
        )}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.7,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        }
      );
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return {
          ok: false,
          status: 502,
          code: "AI_COPY_FAILED",
          message: `Gemini copy generation failed (HTTP ${res.status}): ${body.slice(0, 180)}`,
        };
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("\n")
          .trim() || "";
    } else {
      const key = process.env.OPENAI_API_KEY?.trim() || "";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: caps.copyModel,
          temperature: 0.7,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return {
          ok: false,
          status: 502,
          code: "AI_COPY_FAILED",
          message: `OpenAI copy generation failed (HTTP ${res.status}): ${body.slice(0, 180)}`,
        };
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = data.choices?.[0]?.message?.content?.trim() || "";
    }

    const cleaned = rawText
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/i, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const parsed = JSON.parse(
      start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned
    ) as {
      variations?: Array<{
        angle?: string;
        primaryText?: string;
        headline?: string;
        cta?: string;
      }>;
    };

    const items = Array.isArray(parsed.variations) ? parsed.variations : [];
    const variations: CopyVariationOption[] = items
      .filter((v) => v.primaryText && v.headline)
      .slice(0, 3)
      .map((v, idx) => ({
        id: `cvar_${Date.now()}_${idx}`,
        angle: (v.angle || `Variation ${idx + 1}`).trim(),
        primaryText: (v.primaryText || "").trim(),
        headline: (v.headline || "").trim(),
        cta:
          v.cta && supportedCtas.includes(v.cta.trim())
            ? v.cta.trim()
            : supportedCtas[0],
      }));

    if (variations.length === 0) {
      return {
        ok: false,
        status: 502,
        code: "AI_COPY_EMPTY",
        message: "AI model returned no valid ad copy variations.",
      };
    }

    return { ok: true, variations };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      code: "AI_COPY_ERROR",
      message:
        err instanceof Error ? err.message : "Failed to generate ad copy variations.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildCreativeStudioPayload(strategy: AiStrategyRecord) {
  const studio = strategy.creativeStudio || {
    format: "Square 1:1" as CreativeFormat,
    placement: "Facebook & Instagram Feed",
    selectedAssetId:
      strategy.creativeAssets?.find((a) => a.status === "ready")?.id || null,
    copyVariations: [],
    updatedAt: strategy.updatedAt,
  };
  const validPlacement = resolveValidPlacementForFormat(
    studio.format,
    studio.placement
  );
  const destination =
    strategy.structuredStrategy?.leadGenerationApproach?.recommendedChannel ||
    null;
  const supportedCtas = getSupportedCtasForObjective(strategy.goal, destination);

  return {
    creativeStudio: {
      ...studio,
      placement: validPlacement,
    },
    assets: Array.isArray(strategy.creativeAssets) ? strategy.creativeAssets : [],
    supportedCtas,
    capabilities: getCreativeAiCapabilities(),
  };
}
