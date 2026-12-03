import { NextResponse } from "next/server";
import { validateSession, revokeOtherSessions, AUTH_COOKIE_NAME } from "@/lib/authStore";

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

export async function POST(request: Request) {
  try {
    const sessionInfo = getSessionInfo(request);
    if (!sessionInfo) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to revoke sessions" } },
        { status: 401 }
      );
    }

    const count = revokeOtherSessions(sessionInfo.user.id, sessionInfo.token);
    return NextResponse.json({
      success: true,
      message: count > 0 ? `Signed out ${count} other active session${count > 1 ? "s" : ""}.` : "No other active sessions found.",
      count,
    });
  } catch (error) {
    console.error("Revoke other sessions error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to sign out other sessions" } },
      { status: 500 }
    );
  }
}
