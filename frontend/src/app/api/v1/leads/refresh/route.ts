import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { getConnectedAccounts } from "@/lib/connectionsStore";
import { isDemoAccountUser, recordLeadSyncAttempt } from "@/lib/leadsStore";

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const { user } = sessionData;
    const isDemo = isDemoAccountUser(user.id, user.email);
    const connectedAccounts = getConnectedAccounts(user.id).filter(
      (acc) => acc.status === "connected"
    );

    const liveMetaConfigured = Boolean(process.env.META_PAGE_ACCESS_TOKEN);
    const liveGoogleConfigured = Boolean(process.env.GOOGLE_ADS_DEVELOPER_TOKEN);
    const liveSyncConfigured = liveMetaConfigured || liveGoogleConfigured;

    const missingIntegrations: string[] = [];
    if (!liveMetaConfigured) {
      missingIntegrations.push("Meta Lead Ads Webhook (META_PAGE_ACCESS_TOKEN / leads_retrieval)");
    }
    if (!liveGoogleConfigured) {
      missingIntegrations.push("Google Ads Lead Form Webhook (GOOGLE_ADS_DEVELOPER_TOKEN)");
    }

    const lastSyncedAt = recordLeadSyncAttempt(user.id);

    if (isDemo) {
      return NextResponse.json({
        success: true,
        mode: "demo",
        liveSyncConfigured: false,
        lastSyncedAt,
        connectedChannels: connectedAccounts.map((c) => c.channelTitle),
        missingIntegrations,
        message:
          "Demo sample leads refreshed. Live Meta/Google lead synchronization is disabled in the isolated demo sandbox.",
      });
    }

    if (connectedAccounts.length === 0) {
      return NextResponse.json({
        success: true,
        mode: "disconnected",
        liveSyncConfigured: false,
        lastSyncedAt,
        connectedChannels: [],
        missingIntegrations,
        message:
          "Lead list reloaded from storage. Connect an ad account in Settings → Account Connections to enable platform synchronization.",
      });
    }

    if (!liveSyncConfigured) {
      return NextResponse.json({
        success: true,
        mode: "integration_missing",
        liveSyncConfigured: false,
        lastSyncedAt,
        connectedChannels: connectedAccounts.map((c) => c.channelTitle),
        missingIntegrations,
        message:
          "Lead list refreshed from local storage. Live Meta/Google webhook credentials are not configured on this server, so no external leads were pulled.",
      });
    }

    return NextResponse.json({
      success: true,
      mode: "synced",
      liveSyncConfigured: true,
      lastSyncedAt,
      connectedChannels: connectedAccounts.map((c) => c.channelTitle),
      missingIntegrations,
      message: "Leads refreshed and synchronization timestamp recorded.",
    });
  } catch (error) {
    console.error("POST /api/v1/leads/refresh error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to refresh leads" } },
      { status: 500 }
    );
  }
}
