import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/notificationsStore";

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
        { error: { code: "UNAUTHORIZED", message: "Authentication required to view preferences" } },
        { status: 401 }
      );
    }

    const preferences = getNotificationPreferences(sessionData.user.id);
    return NextResponse.json({
      success: true,
      preferences,
    });
  } catch (error) {
    console.error("GET notification preferences error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve notification preferences" } },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to update preferences" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      campaignSubmitted,
      campaignStatusChanges,
      campaignDeliveryIssues,
      newLeads,
      lowWalletBalance,
      accountConnectionIssues,
      lowBalanceThreshold,
      inAppEnabled,
    } = body;

    // Validate threshold
    const parsedThreshold = Number(lowBalanceThreshold);
    if (isNaN(parsedThreshold) || parsedThreshold < 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Please enter a valid positive threshold amount (e.g. ₹5,000)" } },
        { status: 400 }
      );
    }

    if (parsedThreshold > 10000000) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Threshold amount cannot exceed ₹1,00,00,000" } },
        { status: 400 }
      );
    }

    const updated = updateNotificationPreferences(sessionData.user.id, {
      campaignSubmitted: Boolean(campaignSubmitted),
      campaignStatusChanges: Boolean(campaignStatusChanges),
      campaignDeliveryIssues: Boolean(campaignDeliveryIssues),
      newLeads: Boolean(newLeads),
      lowWalletBalance: Boolean(lowWalletBalance),
      accountConnectionIssues: Boolean(accountConnectionIssues),
      lowBalanceThreshold: parsedThreshold,
      inAppEnabled: inAppEnabled !== undefined ? Boolean(inAppEnabled) : true,
    });

    return NextResponse.json({
      success: true,
      message: "Notification preferences saved successfully",
      preferences: updated,
    });
  } catch (error) {
    console.error("PUT notification preferences error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update notification preferences" } },
      { status: 500 }
    );
  }
}
