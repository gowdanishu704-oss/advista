import { NextResponse } from "next/server";
import { requestPasswordReset } from "@/lib/authStore";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { email } = body;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "A valid email address is required" } },
        { status: 400 }
      );
    }

    const result = requestPasswordReset(email);

    return NextResponse.json(
      {
        success: true,
        message: "Password reset instructions have been sent to your email address.",
        token: result.token, // Returned for testing / demo verification
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Internal server error" } },
      { status: 500 }
    );
  }
}
