import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { INITIAL_CAMPAIGNS } from "@/lib/campaignsData";
import {
  getLeadActivityForUser,
  isDemoAccountUser,
} from "@/lib/leadsStore";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const result = getLeadActivityForUser(sessionData.user.id, id);
    if (!result) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Lead not found or access denied" } },
        { status: 404 }
      );
    }

    const { lead, activitiesNewestFirst } = result;
    const canModify = sessionData.user.role !== "viewer";
    const canViewCampaign =
      canModify && INITIAL_CAMPAIGNS.some((c) => c.id === lead.campaignId);

    return NextResponse.json({
      success: true,
      isDemoAccount: isDemoAccountUser(sessionData.user.id, sessionData.user.email),
      canAddFollowUp: canModify,
      canViewCampaign,
      leadSummary: {
        id: lead.id,
        leadCode: lead.leadCode,
        name: lead.name,
        campaignId: lead.campaignId,
        campaignName: lead.campaignName,
        source: lead.source,
        leadFormName: lead.leadFormName,
        platform: lead.platform,
        status: lead.status,
        receivedAt: lead.receivedAt,
        isDemoSample: Boolean(lead.isDemoSample),
      },
      activities: activitiesNewestFirst,
      notesCount: lead.notes.length,
    });
  } catch (error) {
    console.error("GET /api/v1/leads/[id]/activity error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to load lead activity" } },
      { status: 500 }
    );
  }
}
