import { NextResponse } from "next/server";
import { verifyCredentials, createSession, AUTH_COOKIE_NAME } from "@/lib/authStore";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: { code: "INVALID_CREDENTIALS", message: "Email and password are required" } },
        { status: 400 }
      );
    }

    const user = verifyCredentials(email, password);

    if (!user) {
      return NextResponse.json(
        { error: { code: "INVALID_CREDENTIALS", message: "Invalid email address or password" } },
        { status: 401 }
      );
    }

    const session = createSession(user.id);

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        token: session.token,
      },
      { status: 200 }
    );

    // Set authenticated session cookie
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: session.token,
      httpOnly: false, // Accessible to client and server middleware for back-button detection
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60, // 24 hours
    });

    return response;
  } catch (error) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Internal server error" } },
      { status: 500 }
    );
  }
}
