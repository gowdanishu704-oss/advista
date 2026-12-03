import { apiError, apiSuccess, getRequestId } from "@/lib/apiResponse";
import { saveCreativeFile } from "@/lib/creatives/mediaStorage";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const campaignDraftId = formData.get("campaignDraftId")?.toString();

    if (!(file instanceof File)) {
      return apiError("VALIDATION_ERROR", "An image file is required.", 400, requestId);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = saveCreativeFile({
      buffer,
      mimeType: file.type,
      meta: {
        campaignDraftId,
        businessDescription: "User uploaded creative",
        provider: "upload",
      },
    });

    return apiSuccess(
      {
        creative: {
          id: saved.id,
          title: file.name,
          headline: "Uploaded Creative",
          primaryText: "",
          description: "User uploaded creative asset",
          cta: "Learn More",
          imageUrl: `/api/creatives/${saved.id}`,
          aspectRatio: "1:1",
          source: "upload",
          status: "ready",
        },
      },
      "Creative uploaded",
      201,
      requestId
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Upload failed";
    return apiError("UPLOAD_FAILED", msg, 400, requestId);
  }
}
