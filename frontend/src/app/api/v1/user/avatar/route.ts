import { NextResponse } from "next/server";
import { validateSession, updateUserProfile, AUTH_COOKIE_NAME } from "@/lib/authStore";
import fs from "fs";
import path from "path";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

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
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to upload photo" } },
        { status: 401 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let buffer: Buffer;
    let ext = "png";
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

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: { code: "FILE_TOO_LARGE", message: "File exceeds 5MB size limit" } },
          { status: 400 }
        );
      }

      mimeType = file.type || "image/jpeg";
      if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        return NextResponse.json(
          { error: { code: "INVALID_FORMAT", message: "Only JPG, PNG and WebP formats are allowed" } },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);

      if (mimeType === "image/jpeg") ext = "jpg";
      else if (mimeType === "image/webp") ext = "webp";
      else ext = "png";
    } else {
      // JSON body with base64 dataUrl
      const body = await request.json().catch(() => ({}));
      const { dataUrl } = body;

      if (!dataUrl || typeof dataUrl !== "string") {
        return NextResponse.json(
          { error: { code: "BAD_REQUEST", message: "Valid image file or dataUrl required" } },
          { status: 400 }
        );
      }

      const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json(
          { error: { code: "INVALID_FORMAT", message: "Invalid image encoding" } },
          { status: 400 }
        );
      }

      mimeType = match[1];
      if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        return NextResponse.json(
          { error: { code: "INVALID_FORMAT", message: "Only JPG, PNG and WebP formats are allowed" } },
          { status: 400 }
        );
      }

      buffer = Buffer.from(match[2], "base64");
      if (buffer.length > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: { code: "FILE_TOO_LARGE", message: "File exceeds 5MB limit" } },
          { status: 400 }
        );
      }

      if (mimeType === "image/jpeg") ext = "jpg";
      else if (mimeType === "image/webp") ext = "webp";
      else ext = "png";
    }

    // Ensure uploads directory exists
    const uploadsDir = path.join(process.cwd(), "public", "uploads", "avatars");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const filename = `avatar_${sessionData.user.id}_${Date.now()}.${ext}`;
    const filePath = path.join(uploadsDir, filename);
    fs.writeFileSync(filePath, buffer);

    const avatarUrl = `/uploads/avatars/${filename}`;

    // Update user profile in authStore
    const updatedUser = updateUserProfile(sessionData.user.id, { avatarUrl });

    return NextResponse.json({
      success: true,
      avatarUrl,
      message: "Profile photo uploaded successfully",
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        avatarUrl: updatedUser.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Avatar upload error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to upload profile photo" } },
      { status: 500 }
    );
  }
}
