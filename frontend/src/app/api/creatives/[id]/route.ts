import { NextResponse } from "next/server";
import { apiError, getRequestId } from "@/lib/apiResponse";
import { getCreativeMetadata, readCreativeFileBuffer } from "@/lib/creatives/mediaStorage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = getRequestId(request);
  const { id } = await context.params;
  const record = getCreativeMetadata(id);
  if (!record) {
    return apiError("NOT_FOUND", "Creative not found", 404, requestId);
  }

  const buffer = readCreativeFileBuffer(record);
  if (!buffer) {
    return apiError("NOT_FOUND", "Creative file missing on disk", 404, requestId);
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": record.mimeType,
      "Cache-Control": "private, max-age=3600",
      "X-Request-Id": requestId,
    },
  });
}
