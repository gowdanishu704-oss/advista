import { NextRequest, NextResponse } from "next/server";
import { findOrCreateGoogleUser, createSession, AUTH_COOKIE_NAME } from "@/lib/authStore";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const searchParams = request.nextUrl.searchParams;

  const error = searchParams.get("error");
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const devPayload = searchParams.get("dev_payload");

  // Handle cancelled or denied consent
  if (error) {
    const errorMsg = error === "access_denied" ? "Google sign-in was cancelled" : `Google sign-in error: ${error}`;
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errorMsg)}`);
  }

  // Validate state parameter for CSRF protection
  const storedState = request.cookies.get("google_oauth_state")?.value;
  if (!state || (storedState && state !== storedState)) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Authentication state mismatch. Please try again.")}`
    );
  }

  let googleUser: {
    googleId: string;
    email: string;
    name: string;
    avatarUrl?: string;
  } | null = null;

  // 1. Live Google OAuth token exchange if credentials configured
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (code && clientId && clientSecret) {
    try {
      const callbackUrl = `${origin}/api/v1/auth/google/callback`;
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        throw new Error("Failed to exchange Google OAuth code");
      }

      const tokenData = await tokenRes.json();
      const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });

      if (!userRes.ok) {
        throw new Error("Failed to fetch Google user profile");
      }

      const userData = await userRes.json();
      googleUser = {
        googleId: userData.sub,
        email: userData.email,
        name: userData.name || userData.email.split("@")[0],
        avatarUrl: userData.picture,
      };
    } catch (err: unknown) {
      console.error("Google OAuth token exchange error:", err);
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Failed to complete Google authentication. Please try again.")}`
      );
    }
  } else if (devPayload) {
    // 2. Development OAuth sandbox payload
    try {
      const decoded = JSON.parse(Buffer.from(devPayload, "base64url").toString("utf8"));
      if (decoded && decoded.email) {
        googleUser = {
          googleId: decoded.googleId || `g_dev_${Date.now()}`,
          email: decoded.email,
          name: decoded.name || "Google User",
          avatarUrl: decoded.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&auto=format&fit=crop&q=80",
        };
      }
    } catch {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Invalid development authorization payload.")}`
      );
    }
  } else {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Missing authentication parameters from Google.")}`
    );
  }

  if (!googleUser || !googleUser.email) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Could not retrieve verified email from Google.")}`
    );
  }

  // Find or link account in ADVISTA user store
  const user = findOrCreateGoogleUser(googleUser);

  // Establish standard authenticated ADVISTA session
  const session = createSession(user.id, "Chrome on Windows (Google Sign-In)", "India");

  const response = NextResponse.redirect(`${origin}/home`);

  // Match login/register cookie behavior for client bfcache checks
  response.cookies.set(AUTH_COOKIE_NAME, session.token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours
    sameSite: "lax",
  });

  // Clear CSRF state cookie
  response.cookies.delete("google_oauth_state");

  return response;
}
