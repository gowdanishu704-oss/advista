import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import {
  inspectImageBuffer,
  saveCreativeBufferToDisk,
} from "@/lib/aiCreativeService";
import { newBuilderId, updateBuilderDraft } from "@/lib/builderDraftsStore";
import { builderDraftResponse, resolveBuilderDraftRequest } from "@/lib/builderDraftApi";

type Ctx = { params: Promise<{ draftId: string }> };

const MAX_BYTES = 50 * 1024 * 1024;
const RAW_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "image/svg+xml": "svg",
};

/**
 * Uploads the client's own creative (image, SVG or MP4/MOV) to persistent storage
 * and adds it to the draft beside AI creatives. The upload becomes the selection.
 */
export async function POST(request: Request, context: Ctx) {
  const { draftId } = await context.params;
  const ctx = resolveBuilderDraftRequest(request, draftId);
  if (!ctx.ok) return ctx.response;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "No file provided." } },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: { code: "FILE_TOO_LARGE", message: "File is too large. Maximum size is 50MB." } },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const inspected = inspectImageBuffer(buffer, file.type);
  let imageUrl: string;
  let mimeType: string;
  let width: number | null = null;
  let height: number | null = null;

  if (inspected) {
    imageUrl = saveCreativeBufferToDisk({
      strategyId: `builder_${draftId}`,
      buffer,
      extension: inspected.extension,
    });
    mimeType = inspected.mimeType;
    width = inspected.width;
    height = inspected.height;
  } else {
    const ext = RAW_TYPES[(file.type || "").toLowerCase()];
    const looksLikeSvg = ext === "svg" && buffer.toString("utf8", 0, 512).includes("<svg");
    const looksLikeVideo = (ext === "mp4" || ext === "mov") && buffer.toString("ascii", 4, 8) === "ftyp";
    if (!looksLikeSvg && !looksLikeVideo) {
      return NextResponse.json(
        {
          error: {
            code: "UNSUPPORTED_FILE_TYPE",
            message: "Unsupported file. Please upload JPG, PNG, WebP, SVG, or MP4.",
          },
        },
        { status: 400 }
      );
    }
    const safeId = draftId.replace(/[^a-zA-Z0-9_-]/g, "");
    const cwd = process.cwd();
    const frontendRoot =
      fs.existsSync(path.join(cwd, "package.json")) && !fs.existsSync(path.join(cwd, "frontend", "package.json"))
        ? cwd
        : path.join(cwd, "frontend");
    const dir = path.join(frontendRoot, "public", "uploads", "creatives", `builder_${safeId}`);
    fs.mkdirSync(dir, { recursive: true });
    const fileName = `upl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.writeFileSync(path.join(dir, fileName), buffer);
    imageUrl = `/uploads/creatives/builder_${safeId}/${fileName}`;
    mimeType = file.type;
  }

  const now = new Date().toISOString();
  const assetId = newBuilderId("bca");
  const displayName = (file.name || "Your creative").slice(0, 80);
  const updated = updateBuilderDraft(draftId, ctx.organizationId, (d) => ({
    ...d,
    selectedAssetId: assetId,
    creatives: [
      ...d.creatives,
      {
        id: assetId,
        draftId,
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        source: "upload",
        generationMode: "upload",
        batchId: null,
        title: "Your upload",
        description: displayName,
        headline: "",
        primaryText: "",
        visualDirection: "",
        imageUrl,
        mimeType,
        width,
        height,
        fileName: displayName,
        status: "ready",
        errorMessage: null,
        provider: null,
        model: null,
        promptUsed: null,
        previousVersions: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
  }));

  return builderDraftResponse(updated!, { asset: { id: assetId, url: imageUrl, type: mimeType } }, 201);
}
