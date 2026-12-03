import { NextResponse } from "next/server";
import { validateSession, changePassword, AUTH_COOKIE_NAME } from "@/lib/authStore";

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
        { error: { code: "UNAUTHORIZED", message: "Authentication required to update password" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { currentPassword, newPassword, confirmNewPassword } = body;

    if (!currentPassword || typeof currentPassword !== "string") {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Current password is required" } },
        { status: 400 }
      );
    }

    if (!newPassword || typeof newPassword !== "string") {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "New password is required" } },
        { status: 400 }
      );
    }

    if (newPassword.length < 12) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "New password must be at least 12 characters long" } },
        { status: 400 }
      );
    }

    if (newPassword !== confirmNewPassword) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "New password and confirmation do not match" } },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "New password must be different from current password" } },
        { status: 400 }
      );
    }

    try {
      changePassword(sessionData.user.id, currentPassword, newPassword);
      return NextResponse.json({
        success: true,
        message: "Password updated successfully",
      });
    } catch (err: any) {
      if (err.message === "INVALID_CURRENT_PASSWORD") {
        return NextResponse.json(
          { error: { code: "INVALID_CURRENT_PASSWORD", message: "The current password you entered is incorrect" } },
          { status: 400 }
        );
      }
      if (err.message === "PASSWORD_TOO_SHORT") {
        return NextResponse.json(
          { error: { code: "PASSWORD_TOO_SHORT", message: "New password must be at least 12 characters long" } },
          { status: 400 }
        );
      }
      if (err.message === "PASSWORD_IDENTICAL") {
        return NextResponse.json(
          { error: { code: "PASSWORD_IDENTICAL", message: "New password must be different from current password" } },
          { status: 400 }
        );
      }
      throw err;
    }
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update password" } },
      { status: 500 }
    );
  }
}
