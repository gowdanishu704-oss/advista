import { NextResponse } from "next/server";
import { validateSession, updateUserProfile, AUTH_COOKIE_NAME } from "@/lib/authStore";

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

export async function GET(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "No active authenticated session" } },
        { status: 401 }
      );
    }

    const { user } = sessionData;
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        firstName: user.firstName || user.name.split(" ")[0] || "",
        lastName: user.lastName || user.name.split(" ").slice(1).join(" ") || "",
        email: user.email,
        phone: user.phone || "",
        avatarUrl: user.avatarUrl || "",
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("GET user profile error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to fetch profile" } },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to update profile" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { firstName, lastName, email, phone } = body;

    // Field validations
    if (!firstName || typeof firstName !== "string" || firstName.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "First name is required" } },
        { status: 400 }
      );
    }

    if (!lastName || typeof lastName !== "string" || lastName.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Last name is required" } },
        { status: 400 }
      );
    }

    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "A valid email address is required" } },
        { status: 400 }
      );
    }

    // Phone validation (if provided)
    if (phone && typeof phone === "string" && phone.trim().length > 0) {
      // Basic sanity check: must contain at least 6 digits/characters
      const cleaned = phone.replace(/[\s\-\(\)\+]/g, "");
      if (cleaned.length < 6 || cleaned.length > 15 || !/^\d+$/.test(cleaned)) {
        return NextResponse.json(
          { error: { code: "VALIDATION_ERROR", message: "Please enter a valid phone number (e.g. +91 98765 43210)" } },
          { status: 400 }
        );
      }
    }

    try {
      const updatedUser = updateUserProfile(sessionData.user.id, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: (phone || "").trim(),
      });

      return NextResponse.json({
        success: true,
        message: "Profile updated successfully",
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          firstName: updatedUser.firstName,
          lastName: updatedUser.lastName,
          email: updatedUser.email,
          phone: updatedUser.phone,
          avatarUrl: updatedUser.avatarUrl || "",
          role: updatedUser.role,
          updatedAt: updatedUser.updatedAt,
        },
      });
    } catch (err: any) {
      if (err.message === "EMAIL_ALREADY_IN_USE") {
        return NextResponse.json(
          { error: { code: "EMAIL_EXISTS", message: "This email address is already in use by another account" } },
          { status: 409 }
        );
      }
      throw err;
    }
  } catch (error) {
    console.error("PUT user profile error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update profile" } },
      { status: 500 }
    );
  }
}
