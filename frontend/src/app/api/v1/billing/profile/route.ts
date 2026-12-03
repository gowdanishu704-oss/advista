import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import {
  getBillingProfileByUserId,
  updateBillingProfile,
  getWalletBalanceForUser,
} from "@/lib/billingStore";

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
        { error: { code: "UNAUTHORIZED", message: "Authentication required to view billing profile" } },
        { status: 401 }
      );
    }

    const billing = getBillingProfileByUserId(sessionData.user.id);
    const wallet = getWalletBalanceForUser(sessionData.user.id);

    return NextResponse.json({
      success: true,
      billing,
      wallet,
    });
  } catch (error) {
    console.error("GET billing profile error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve billing profile" } },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to update billing profile" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      billingName,
      billingEmail,
      gstin,
      country,
      addressLine1,
      city,
      state,
      postalCode,
    } = body;

    // 1. Billing Name
    if (!billingName || typeof billingName !== "string" || billingName.trim().length < 2) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Billing name is required (at least 2 characters)" } },
        { status: 400 }
      );
    }

    // 2. Billing Email
    if (!billingEmail || typeof billingEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please provide a valid billing email address" } },
        { status: 400 }
      );
    }

    // 3. GSTIN (Optional, validate format when provided)
    if (gstin && typeof gstin === "string" && gstin.trim().length > 0) {
      const cleanedGST = gstin.trim().toUpperCase();
      // Indian GSTIN format check: 15 chars alphanumeric
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanedGST)) {
        return NextResponse.json(
          { error: { code: "VALIDATION_ERROR", message: "Please enter a valid 15-character GSTIN format (e.g. 29ABCDE1234F1Z5)" } },
          { status: 400 }
        );
      }
    }

    // 4. Country
    if (!country || typeof country !== "string" || country.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Country is required" } },
        { status: 400 }
      );
    }

    // 5. Address Line 1
    if (!addressLine1 || typeof addressLine1 !== "string" || addressLine1.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Address Line 1 is required" } },
        { status: 400 }
      );
    }

    // 6. City
    if (!city || typeof city !== "string" || city.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "City is required" } },
        { status: 400 }
      );
    }

    // 7. State
    if (!state || typeof state !== "string" || state.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "State / Province is required" } },
        { status: 400 }
      );
    }

    // 8. Postal Code
    if (!postalCode || typeof postalCode !== "string" || postalCode.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Postal Code is required" } },
        { status: 400 }
      );
    }

    const updated = updateBillingProfile(sessionData.user.id, {
      billingName: billingName.trim(),
      billingEmail: billingEmail.trim().toLowerCase(),
      gstin: (gstin || "").trim().toUpperCase(),
      country: country.trim(),
      addressLine1: addressLine1.trim(),
      city: city.trim(),
      state: state.trim(),
      postalCode: postalCode.trim(),
    });

    return NextResponse.json({
      success: true,
      message: "Billing details saved successfully",
      billing: updated,
    });
  } catch (error) {
    console.error("PUT billing profile error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update billing profile" } },
      { status: 500 }
    );
  }
}
