import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import {
  getBusinessProfileByUserId,
  updateBusinessProfile,
  SUPPORTED_INDUSTRIES,
  SUPPORTED_COUNTRIES,
} from "@/lib/businessStore";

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
        { error: { code: "UNAUTHORIZED", message: "Authentication required to view business profile" } },
        { status: 401 }
      );
    }

    const business = getBusinessProfileByUserId(sessionData.user.id);
    return NextResponse.json({
      success: true,
      business,
    });
  } catch (error) {
    console.error("GET business profile error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve business profile" } },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to update business profile" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      businessName,
      industry,
      businessEmail,
      businessPhone,
      website,
      country,
      addressLine1,
      city,
      state,
      postalCode,
    } = body;

    // 1. Business Name validation
    if (!businessName || typeof businessName !== "string" || businessName.trim().length < 2) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Business name is required (at least 2 characters)" } },
        { status: 400 }
      );
    }

    // 2. Industry validation
    if (!industry || typeof industry !== "string" || industry.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please select an industry category" } },
        { status: 400 }
      );
    }

    // 3. Business Email validation
    if (!businessEmail || typeof businessEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please provide a valid business email address" } },
        { status: 400 }
      );
    }

    // 4. Business Phone validation
    if (!businessPhone || typeof businessPhone !== "string" || businessPhone.trim().length < 6) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please enter a valid business phone number" } },
        { status: 400 }
      );
    }

    // 5. Website validation (optional, but validate when provided)
    if (website && typeof website === "string" && website.trim().length > 0) {
      const urlCandidate = website.trim().startsWith("http") ? website.trim() : `https://${website.trim()}`;
      try {
        new URL(urlCandidate);
      } catch {
        return NextResponse.json(
          { error: { code: "VALIDATION_ERROR", message: "Please enter a valid website URL (e.g. www.alexmarketing.in)" } },
          { status: 400 }
        );
      }
    }

    // 6. Country validation
    if (!country || typeof country !== "string" || country.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Country is required" } },
        { status: 400 }
      );
    }

    // 7. Address Line 1 validation
    if (!addressLine1 || typeof addressLine1 !== "string" || addressLine1.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Address Line 1 is required" } },
        { status: 400 }
      );
    }

    // 8. City validation
    if (!city || typeof city !== "string" || city.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "City is required" } },
        { status: 400 }
      );
    }

    // 9. State validation
    if (!state || typeof state !== "string" || state.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "State / Province is required" } },
        { status: 400 }
      );
    }

    // 10. Postal Code validation
    if (!postalCode || typeof postalCode !== "string" || postalCode.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Postal Code is required" } },
        { status: 400 }
      );
    }

    // Update in store
    const updated = updateBusinessProfile(sessionData.user.id, {
      businessName: businessName.trim(),
      industry: industry.trim(),
      businessEmail: businessEmail.trim().toLowerCase(),
      businessPhone: businessPhone.trim(),
      website: (website || "").trim(),
      country: country.trim(),
      addressLine1: addressLine1.trim(),
      city: city.trim(),
      state: state.trim(),
      postalCode: postalCode.trim(),
    });

    return NextResponse.json({
      success: true,
      message: "Business details saved successfully",
      business: updated,
    });
  } catch (error) {
    console.error("PUT business profile error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update business profile" } },
      { status: 500 }
    );
  }
}
