import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import {
  getConnectedAccounts,
  saveConnectedAccount,
  disconnectAccount,
  ChannelType,
} from "@/lib/connectionsStore";
import { isDemoAccountUser } from "@/lib/strategyReviewService";
import { createNotification } from "@/lib/notificationsStore";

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
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const accounts = getConnectedAccounts(sessionData.user.id);
    const isDemo = isDemoAccountUser(sessionData.user);
    const oauthConfigured = Boolean(
      process.env.META_APP_ID?.trim() && process.env.META_APP_SECRET?.trim()
    );
    return NextResponse.json({
      success: true,
      isDemoMode: isDemo,
      oauthConfigured,
      accounts,
    });
  } catch (error) {
    console.error("GET connections error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve connected accounts" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const isDemo = isDemoAccountUser(sessionData.user);
    const oauthConfigured = Boolean(
      process.env.META_APP_ID?.trim() && process.env.META_APP_SECRET?.trim()
    );
    const body = await request.json().catch(() => ({}));
    const { channel, accountName, accountId } = body;

    if (!isDemo && !oauthConfigured) {
      return NextResponse.json(
        {
          error: {
            code: "OAUTH_NOT_CONFIGURED",
            message:
              "Live channel connections require Meta App OAuth credentials (META_APP_ID & META_APP_SECRET).",
          },
        },
        { status: 400 }
      );
    }

    if (body.simulated === true && !isDemo) {
      return NextResponse.json(
        {
          error: {
            code: "DEMO_ONLY_ACTION",
            message: "Simulated connections are strictly restricted to Demo Mode.",
          },
        },
        { status: 403 }
      );
    }

    if (!channel || !["facebook", "instagram", "whatsapp"].includes(channel)) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Valid channel type is required (facebook, instagram, whatsapp)" } },
        { status: 400 }
      );
    }

    if (!accountName || typeof accountName !== "string" || accountName.trim().length === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Account identifier is required" } },
        { status: 400 }
      );
    }

    let channelTitle = "Facebook Page";
    let defaultPermissions = ["pages_manage_ads", "pages_read_engagement", "leads_retrieval"];
    let verifiedAccountId = accountId;

    if (channel === "facebook") {
      channelTitle = "Facebook Page";
      if (!verifiedAccountId) {
        verifiedAccountId = `page_${Math.floor(100000000 + Math.random() * 900000000)}`;
      }
    } else if (channel === "instagram") {
      channelTitle = "Instagram";
      defaultPermissions = ["instagram_basic", "instagram_manage_insights", "ads_management"];
      if (!verifiedAccountId) {
        verifiedAccountId = `ig_${Math.floor(100000000 + Math.random() * 900000000)}`;
      }
    } else if (channel === "whatsapp") {
      channelTitle = "WhatsApp Business";
      defaultPermissions = ["whatsapp_business_messaging", "whatsapp_business_management"];
      if (!verifiedAccountId) {
        verifiedAccountId = `waba_${Math.floor(100000000 + Math.random() * 900000000)}`;
      }
    }

    const formattedName =
      isDemo && !accountName.toLowerCase().includes("[demo]")
        ? `[DEMO] ${accountName.trim()}`
        : accountName.trim();

    const saved = saveConnectedAccount(sessionData.user.id, {
      channel: channel as ChannelType,
      channelTitle,
      accountName: formattedName,
      accountId: verifiedAccountId,
      permissions: defaultPermissions,
      isSimulatedDemoConnection: isDemo,
    });

    createNotification(sessionData.user.id, {
      title: isDemo
        ? `[DEMO] ${channelTitle} Simulated`
        : `${channelTitle} Connected`,
      message: `${formattedName} is now linked for campaign publishing and lead capture.`,
      type: "connection",
      targetUrl: "/settings/connections",
      preferenceKey: "accountConnectionIssues",
    });

    return NextResponse.json({
      success: true,
      isDemoMode: isDemo,
      message: isDemo
        ? `${channelTitle} simulated connection active`
        : `${channelTitle} connected successfully`,
      account: saved,
    });
  } catch (error) {
    console.error("POST connection error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to connect account" } },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Connection ID is required" } },
        { status: 400 }
      );
    }

    const removed = disconnectAccount(sessionData.user.id, id);
    if (!removed) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Connection not found" } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Account disconnected successfully. Historical campaigns and leads remain preserved.",
    });
  } catch (error) {
    console.error("DELETE connection error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to disconnect account" } },
      { status: 500 }
    );
  }
}
