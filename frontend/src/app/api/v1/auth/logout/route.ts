import { NextResponse } from "next/server";
import { revokeSession, AUTH_COOKIE_NAME } from "@/lib/authStore";

export async function POST(request: Request) {
  try {
    // Extract token from cookie or header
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

    if (token) {
      revokeSession(token);
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "Logged out successfully",
      },
      { status: 200 }
    );

    // Expire cookie immediately
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: "",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error("Logout route error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to logout" } },
      { status: 500 }
    );
  }
}
