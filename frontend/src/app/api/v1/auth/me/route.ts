import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";

export async function GET(request: Request) {
  try {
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

    if (!token) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "No active authentication session found" } },
        { status: 401 }
      );
    }

    const sessionData = validateSession(token);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "SESSION_EXPIRED", message: "Session expired or invalid" } },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: sessionData.user.id,
        name: sessionData.user.name,
        firstName: sessionData.user.firstName || sessionData.user.name.split(" ")[0] || "",
        lastName: sessionData.user.lastName || sessionData.user.name.split(" ").slice(1).join(" ") || "",
        email: sessionData.user.email,
        phone: sessionData.user.phone || "",
        avatarUrl: sessionData.user.avatarUrl || "",
        role: sessionData.user.role,
        createdAt: sessionData.user.createdAt,
      },
    });
  } catch (error) {
    console.error("Auth me error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Internal server error" } },
      { status: 500 }
    );
  }
}
