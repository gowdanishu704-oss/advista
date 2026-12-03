import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const callbackUrl = `${origin}/api/v1/auth/google/callback`;

  // Generate cryptographically secure state for CSRF prevention
  const state = crypto.randomBytes(24).toString("hex");

  // If live Google credentials are provided in environment, use official Google OAuth URL
  if (clientId && process.env.GOOGLE_CLIENT_SECRET) {
    const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    googleAuthUrl.searchParams.set("client_id", clientId);
    googleAuthUrl.searchParams.set("redirect_uri", callbackUrl);
    googleAuthUrl.searchParams.set("response_type", "code");
    googleAuthUrl.searchParams.set("scope", "openid email profile");
    googleAuthUrl.searchParams.set("state", state);
    googleAuthUrl.searchParams.set("access_type", "offline");
    googleAuthUrl.searchParams.set("prompt", "select_account");

    const response = NextResponse.redirect(googleAuthUrl.toString());
    response.cookies.set("google_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 10, // 10 minutes
      sameSite: "lax",
    });
    return response;
  }

  // Development/Local Sandbox OAuth 2.0 Flow
  // Provides interactive Google consent simulation for local testing when GCP credentials are not yet configured
  const devConsentUrl = new URL(`${origin}/api/v1/auth/google/dev-consent`);
  devConsentUrl.searchParams.set("state", state);
  devConsentUrl.searchParams.set("redirect_uri", callbackUrl);

  const response = NextResponse.redirect(devConsentUrl.toString());
  response.cookies.set("google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10,
    sameSite: "lax",
  });
  return response;
}
