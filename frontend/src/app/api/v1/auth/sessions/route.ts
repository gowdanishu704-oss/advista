import { NextResponse } from "next/server";
import { validateSession, getUserSessions, revokeSession, AUTH_COOKIE_NAME } from "@/lib/authStore";

function getSessionInfo(request: Request) {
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
  const sessionData = validateSession(token);
  if (!sessionData) return null;

  return { token, user: sessionData.user };
}

export async function GET(request: Request) {
  try {
    const sessionInfo = getSessionInfo(request);
    if (!sessionInfo) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to view active sessions" } },
        { status: 401 }
      );
    }

    const sessions = getUserSessions(sessionInfo.user.id, sessionInfo.token);
    return NextResponse.json({
      success: true,
      sessions,
    });
  } catch (error) {
    console.error("GET sessions error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve active sessions" } },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const sessionInfo = getSessionInfo(request);
    if (!sessionInfo) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to revoke session" } },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Session ID required" } },
        { status: 400 }
      );
    }

    if (id === sessionInfo.token) {
      return NextResponse.json(
        { error: { code: "CANNOT_REVOKE_CURRENT", message: "Please use the Logout action to sign out of your current session." } },
        { status: 400 }
      );
    }

    const revoked = revokeSession(id);
    if (!revoked) {
      return NextResponse.json(
        { error: { code: "SESSION_NOT_FOUND", message: "Session could not be found or has already expired." } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Session signed out successfully",
    });
  } catch (error) {
    console.error("DELETE session error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to revoke session" } },
      { status: 500 }
    );
  }
}
