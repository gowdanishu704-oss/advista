import { GoogleGenAI } from "@google/genai";
import {
  CreativeConcept,
  GenerateCreativesRequest,
  MAX_CLOUDFLARE_PROMPT_LENGTH,
  TARGET_IMAGE_PROMPT_LENGTH,
} from "./types";

export class GeminiProviderError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.includes("replace_with_")) {
    throw new GeminiProviderError(
      "API_KEY_MISSING",
      "GEMINI_API_KEY is not configured on the server.",
      503
    );
  }

  return {
    ai: new GoogleGenAI({ apiKey }),
    textModel: process.env.GEMINI_TEXT_MODEL?.trim() || "gemini-3.1-flash-lite",
    imageModel: process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image",
  };
}

function mapGeminiError(err: unknown): GeminiProviderError {
  if (err instanceof GeminiProviderError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes("401") || lower.includes("403") || lower.includes("api key not valid")) {
    return new GeminiProviderError("INVALID_API_KEY", "Invalid or unauthorized Gemini API key.", 401);
  }
  if (lower.includes("404") || lower.includes("not found")) {
    return new GeminiProviderError("MODEL_UNAVAILABLE", "Configured Gemini model is unavailable.", 502);
  }
  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate limit")) {
    return new GeminiProviderError("QUOTA_EXCEEDED", "Gemini API quota or rate limit exceeded.", 429);
  }
  if (lower.includes("safety") || lower.includes("blocked")) {
    return new GeminiProviderError("GENERATION_BLOCKED", "Generation was blocked by safety filters.", 422);
  }
  return new GeminiProviderError("GEMINI_API_ERROR", msg || "Gemini API request failed.", 502);
}

export async function generateAdConcepts(
  input: GenerateCreativesRequest,
  count: number
): Promise<CreativeConcept[]> {
  const { ai, textModel } = getGeminiConfig();

  const prompt = `You are an expert performance advertising creative director.
Generate ${count} distinct, high-converting social media advertising concepts for the following business.
Return ONLY a valid JSON array of ${count} objects with these exact keys:
"title", "headline", "primaryText", "description", "cta", "keywords" (string[]), "imagePrompt".

Rules:
- Do NOT invent certifications, phone numbers, emails, prices, discounts, or guarantees.
- Each "imagePrompt" must be a concise, high-impact visual prompt (target 1200-${TARGET_IMAGE_PROMPT_LENGTH} characters, strictly under ${MAX_CLOUDFLARE_PROMPT_LENGTH} characters) describing a clean, premium, photo-realistic 1:1 social media advertisement visual directly relevant to the business, with clean composition and space for a headline/CTA, no distorted logos, and no unnecessary text.

Business Name: ${input.businessName || "Client Business"}
Business Description: ${input.businessDescription}
Products/Services: ${input.productsOrServices || "Not specified"}
Objective: ${input.objective || "LEADS"}
Target Audience: ${input.audience || "General relevant audience"}
Location: ${input.location || "Not specified"}
Keywords: ${(input.keywords || []).join(", ") || "None"}
Preferred Style: ${input.preferredStyle || "Modern, clean, professional"}`;

  try {
    console.info(`[Gemini] Text request using model: ${textModel}`);
    const response = await ai.models.generateContent({
      model: textModel,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.7,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new GeminiProviderError(
        "EMPTY_TEXT_RESPONSE",
        "Gemini returned an empty concept response.",
        502
      );
    }

    const parsed = JSON.parse(rawText) as CreativeConcept[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new GeminiProviderError(
        "INVALID_CONCEPT_FORMAT",
        "Gemini returned invalid concept JSON.",
        502
      );
    }

    return parsed.slice(0, count);
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export async function generateCreativeImage(
  imagePrompt: string,
  aspectRatio: string = "1:1"
): Promise<{ buffer: Buffer; mimeType: string; model: string }> {
  const imageProvider = (process.env.AI_IMAGE_PROVIDER?.trim() || "gemini").toLowerCase();

  if (imageProvider === "cloudflare") {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
    const cfModel =
      process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || "@cf/black-forest-labs/flux-1-schnell";

    if (!accountId || !apiToken) {
      throw new GeminiProviderError(
        "CLOUDFLARE_NOT_CONFIGURED",
        "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required when AI_IMAGE_PROVIDER=cloudflare.",
        503
      );
    }

    const rawPrompt = `${imagePrompt}. High-resolution commercial social media ad photography.`;
    const safePrompt = Array.from(rawPrompt).slice(0, MAX_CLOUDFLARE_PROMPT_LENGTH).join("");
    console.info(
      `[Cloudflare] IMAGE_PROVIDER=cloudflare IMAGE_MODEL=${cfModel} OPTIMIZED_PROMPT_LENGTH=${rawPrompt.length} CF_OUTBOUND_LENGTH=${safePrompt.length} (${aspectRatio})`
    );
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
      accountId
    )}/ai/run/${cfModel}`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: safePrompt,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new GeminiProviderError(
        "CLOUDFLARE_API_ERROR",
        `Cloudflare Workers AI returned HTTP ${res.status}: ${errText.slice(0, 300)}`,
        res.status >= 400 && res.status < 600 ? res.status : 502
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const json = await res.json();
      const b64 = json?.result?.image;
      if (!b64) {
        throw new GeminiProviderError(
          "EMPTY_IMAGE_RESPONSE",
          "Cloudflare Workers AI returned no image data.",
          502
        );
      }
      return { buffer: Buffer.from(b64, "base64"), mimeType: "image/png", model: cfModel };
    }

    const arrayBuf = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      mimeType: contentType.startsWith("image/") ? contentType.split(";")[0] : "image/png",
      model: cfModel,
    };
  }

  const { ai, imageModel } = getGeminiConfig();

  try {
    console.info(`[Gemini] Image request using model: ${imageModel} (${aspectRatio})`);
    const response = await ai.models.generateContent({
      model: imageModel,
      contents: `${imagePrompt}\nAspect ratio: ${aspectRatio}. High-resolution commercial social media ad photography.`,
      config: {
        responseModalities: ["IMAGE"],
      },
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const inlinePart = parts.find((p) => p.inlineData?.data);

    if (!inlinePart?.inlineData?.data) {
      throw new GeminiProviderError("EMPTY_IMAGE_RESPONSE", "Gemini returned no image data.", 502);
    }

    const mimeType = inlinePart.inlineData.mimeType || "image/png";
    const buffer = Buffer.from(inlinePart.inlineData.data, "base64");
    return { buffer, mimeType, model: imageModel };
  } catch (err) {
    throw mapGeminiError(err);
  }
}
