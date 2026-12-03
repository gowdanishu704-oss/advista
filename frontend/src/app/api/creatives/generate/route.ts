import { apiError, apiSuccess, getRequestId } from "@/lib/apiResponse";
import { generateCreativesWithGemini } from "@/lib/creatives/creativeService";
import { GeminiProviderError } from "@/lib/creatives/geminiProvider";
import {
  GenerateCreativesRequest,
  MAX_CUSTOMER_PROMPT_LENGTH,
} from "@/lib/creatives/types";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  try {
    const body = (await request.json().catch(() => ({}))) as Partial<GenerateCreativesRequest>;
    const businessDescription = (body.businessDescription || "").trim();

    if (!businessDescription || businessDescription.length < 10) {
      return apiError(
        "VALIDATION_ERROR",
        "businessDescription is required and must be at least 10 characters.",
        400,
        requestId
      );
    }

    if (businessDescription.length > MAX_CUSTOMER_PROMPT_LENGTH) {
      return apiError(
        "VALIDATION_ERROR",
        `businessDescription must not exceed ${MAX_CUSTOMER_PROMPT_LENGTH.toLocaleString("en-IN")} characters.`,
        400,
        requestId
      );
    }

    const result = await generateCreativesWithGemini({
      campaignDraftId: body.campaignDraftId,
      businessName: body.businessName,
      businessDescription,
      productsOrServices: body.productsOrServices,
      objective: body.objective || "LEADS",
      keywords: Array.isArray(body.keywords) ? body.keywords.slice(0, 15) : [],
      location: body.location,
      audience: body.audience,
      preferredStyle: body.preferredStyle,
      aspectRatio: body.aspectRatio || "1:1",
      count: body.count ?? 3,
    });

    return apiSuccess(result, "Creatives generated", 200, requestId);
  } catch (error) {
    if (error instanceof GeminiProviderError) {
      return apiError(error.code, error.message, error.status, requestId);
    }
    const msg = error instanceof Error ? error.message : "Failed to generate creatives";
    if (msg.startsWith("DUPLICATE_REQUEST:")) {
      return apiError("DUPLICATE_REQUEST", msg.replace("DUPLICATE_REQUEST: ", ""), 409, requestId);
    }
    return apiError("GENERATION_FAILED", msg, 500, requestId);
  }
}
