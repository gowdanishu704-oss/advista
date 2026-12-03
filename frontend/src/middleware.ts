import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const AUTH_COOKIE_NAME = "advista_session";

// Protected application routes requiring active authentication
const PROTECTED_PREFIXES = [
  "/home",
  "/dashboard",
  "/app",
  "/campaign-builder",
  "/ai-strategies",
  "/campaigns",
  "/leads",
  "/wallet",
  "/settings",
];

// Auth routes that should redirect to /home if already authenticated
const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(AUTH_COOKIE_NAME);
  const isAuthenticated = !!sessionCookie?.value;

  // 1. Root route "/" handling:
  // If authenticated, redirect to /home, otherwise render/redirect to /login
  if (pathname === "/") {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    // Allow root page to render login
    return NextResponse.next();
  }

  // 2. Protect authenticated dashboard routes:
  const isProtectedRoute = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtectedRoute) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);

      const redirectResponse = NextResponse.redirect(loginUrl);

      // Disable browser caching so Back button cannot display protected pages
      redirectResponse.headers.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0"
      );
      redirectResponse.headers.set("Pragma", "no-cache");
      redirectResponse.headers.set("Expires", "0");

      return redirectResponse;
    }

    // Set cache headers on protected pages to prevent stale caching
    const response = NextResponse.next();
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0"
    );
    return response;
  }

  // 3. Prevent authenticated users from accessing login/register,
  // unless an explicit re-authentication redirect (`?redirect=...`) was triggered by an expired/invalidated session:
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route);
  const isReauth =
    pathname === "/login" &&
    (request.nextUrl.searchParams.has("redirect") ||
      request.nextUrl.searchParams.get("reauth") === "1");
  if (isAuthRoute && isAuthenticated && !isReauth) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - api routes (they handle their own auth responses)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
