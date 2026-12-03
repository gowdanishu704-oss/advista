import { NextResponse } from "next/server";
import { registerUser, createSession, AUTH_COOKIE_NAME } from "@/lib/authStore";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { name, email, password } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Full name is required" } },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "A valid email address is required" } },
        { status: 400 }
      );
    }

    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Password must be at least 6 characters" } },
        { status: 400 }
      );
    }

    let newUser;
    try {
      newUser = registerUser(name, email, password);
    } catch (err: any) {
      if (err?.message === "EMAIL_ALREADY_EXISTS") {
        return NextResponse.json(
          { error: { code: "EMAIL_EXISTS", message: "An account with this email address already exists" } },
          { status: 409 }
        );
      }
      throw err;
    }

    const session = createSession(newUser.id);

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
        },
        token: session.token,
      },
      { status: 201 }
    );

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: session.token,
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("Register route error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Internal server error" } },
      { status: 500 }
    );
  }
}
