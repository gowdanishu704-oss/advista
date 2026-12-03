import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import fs from "fs";
import path from "path";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
  "image/svg+xml",
  "video/mp4",
  "video/quicktime",
];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

function getSessionUser(request: Request) {
  let token: string | undefined;

  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    const match = cookieHeader.match(new RegExp(`(?:^|; )${AUTH_COOKIE_NAME}=([^;]*)`));
    if (match) {
      token = match[1];
    }
  }

  if (!token) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }
  }

  if (!token) return null;
  return validateSession(token);
}

export async function POST(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    // Even if in development/demo mode without strict cookie, allow saving creative assets
    const userId = sessionData?.user?.id || "demo_user";

    const contentType = request.headers.get("content-type") || "";
    let buffer: Buffer;
    let fileName = "";
    let mimeType = "image/png";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json(
          { error: { code: "BAD_REQUEST", message: "No file provided" } },
          { status: 400 }
        );
      }

      mimeType = file.type || "application/octet-stream";
      fileName = file.name || `creative_${Date.now()}.png`;
      const extLower = path.extname(fileName).toLowerCase();
      const allowedExtensions = [".png", ".jpg", ".jpeg", ".webp", ".svg", ".mp4", ".mov"];

      if (
        !ALLOWED_MIME_TYPES.includes(mimeType.toLowerCase()) &&
        !allowedExtensions.includes(extLower)
      ) {
        return NextResponse.json(
          {
            error: {
              code: "UNSUPPORTED_FILE_TYPE",
              message: "Supported formats: PNG, JPG, JPEG, WEBP, SVG, MP4, MOV.",
            },
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: { code: "FILE_TOO_LARGE", message: "File exceeds 50MB maximum size limit" } },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else {
      return NextResponse.json(
        { error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Use multipart/form-data" } },
        { status: 415 }
      );
    }

    // Save to public uploads directory
    const uploadsDir = path.join(process.cwd(), "public", "uploads", "creatives");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const safeExt = path.extname(fileName) || (mimeType.startsWith("video/") ? ".mp4" : ".png");
    const uniqueFileName = `creative_${userId}_${Date.now()}${safeExt}`;
    const filePath = path.join(uploadsDir, uniqueFileName);

    fs.writeFileSync(filePath, buffer);

    const publicUrl = `/uploads/creatives/${uniqueFileName}`;
    const assetId = `ast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    return NextResponse.json({
      success: true,
      asset: {
        id: assetId,
        url: publicUrl,
        name: fileName,
        type: mimeType,
        size: buffer.length,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Creative upload error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to upload creative asset" } },
      { status: 500 }
    );
  }
}
