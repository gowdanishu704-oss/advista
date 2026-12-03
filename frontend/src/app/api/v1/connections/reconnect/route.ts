import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import { reconnectAccount } from "@/lib/connectionsStore";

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
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { id } = body;

    if (!id) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Connection ID is required" } },
        { status: 400 }
      );
    }

    const reconnected = reconnectAccount(sessionData.user.id, id);
    if (!reconnected) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Connection not found" } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `${reconnected.channelTitle} reconnected and synchronized successfully`,
      account: reconnected,
    });
  } catch (error) {
    console.error("Reconnect error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to reconnect account" } },
      { status: 500 }
    );
  }
}
