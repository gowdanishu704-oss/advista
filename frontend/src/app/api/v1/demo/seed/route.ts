import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { isDemoAccountUser } from "@/lib/strategyReviewService";
import { resolveOrganizationIdForUser } from "@/lib/strategiesStore";
import { listAllCampaigns, resetDemoCampaignsForUser } from "@/lib/campaignsStore";
import { getLeadsForUser, resetLeadsForUser } from "@/lib/leadsStore";
import { computeWalletSummaryForUser, resetWalletForUser } from "@/lib/walletStore";
import { getConnectedAccounts, resetConnectionsForUser } from "@/lib/connectionsStore";

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    if (!isDemoAccountUser(sessionData.user)) {
      return NextResponse.json(
        { error: { code: "DEMO_ONLY_ACTION", message: "Demo seed endpoint is restricted to Demo Mode." } },
        { status: 403 }
      );
    }

    const organizationId = resolveOrganizationIdForUser(sessionData.user.id);
    const campaigns = listAllCampaigns(organizationId);
    const leads = getLeadsForUser(sessionData.user.id);
    const wallet = computeWalletSummaryForUser(sessionData.user.id);
    const connections = getConnectedAccounts(sessionData.user.id);

    if (campaigns.length === 0) resetDemoCampaignsForUser(sessionData.user.id, organizationId);
    if (leads.allUserLeadsCount === 0) resetLeadsForUser(sessionData.user.id);
    if (wallet.totalPoolPaise === 0) resetWalletForUser(sessionData.user.id);
    if (connections.length === 0) resetConnectionsForUser(sessionData.user.id);

    return NextResponse.json({
      success: true,
      message: "Demo workspace seed verified and initialized.",
    });
  } catch (error) {
    console.error("Demo seed error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to verify demo seed" } },
      { status: 500 }
    );
  }
}
