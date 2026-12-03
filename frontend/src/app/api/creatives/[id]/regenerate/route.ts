import { apiError, apiSuccess, getRequestId } from "@/lib/apiResponse";
import { regenerateCreativeWithGemini } from "@/lib/creatives/creativeService";
import { GeminiProviderError } from "@/lib/creatives/geminiProvider";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = getRequestId(request);
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { improvementPrompt?: string };
    const creative = await regenerateCreativeWithGemini(id, body.improvementPrompt);
    return apiSuccess({ creative }, "Creative regenerated", 200, requestId);
  } catch (error) {
    if (error instanceof GeminiProviderError) {
      return apiError(error.code, error.message, error.status, requestId);
    }
    const msg = error instanceof Error ? error.message : "Regeneration failed";
    if (msg.startsWith("NOT_FOUND:")) {
      return apiError("NOT_FOUND", msg.replace("NOT_FOUND: ", ""), 404, requestId);
    }
    return apiError("REGENERATION_FAILED", msg, 500, requestId);
  }
}
