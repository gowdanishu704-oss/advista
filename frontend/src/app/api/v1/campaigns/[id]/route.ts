import { NextResponse } from "next/server";
import {
  createCampaignRecord,
  deleteCampaignRecord,
  getCampaignById,
  updateCampaignRecord,
} from "@/lib/campaignsStore";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { resolveOrganizationIdForUser } from "@/lib/strategiesStore";
import {
  computeWalletSummaryForUser,
  releaseUnusedCampaignReservation,
} from "@/lib/walletStore";
import { createNotification } from "@/lib/notificationsStore";
import { isDemoAccountUser } from "@/lib/strategyReviewService";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const organizationId = resolveOrganizationIdForUser(sessionData.user.id);
    const { id } = await params;
    const campaign = getCampaignById(id, organizationId);

    if (!campaign) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: `Campaign ${id} not found` } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      isDemoMode: isDemoAccountUser(sessionData.user),
      data: campaign,
    });
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to fetch campaign" } },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const organizationId = resolveOrganizationIdForUser(sessionData.user.id);
    const isDemo = isDemoAccountUser(sessionData.user);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const current = getCampaignById(id, organizationId);

    if (!current) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: `Campaign ${id} not found` } },
        { status: 404 }
      );
    }

    if (body.action === "duplicate") {
      const newId = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const dupName =
        typeof body.name === "string" && body.name.trim()
          ? body.name.trim()
          : `Copy of ${current.name}`;

      const duplicated = createCampaignRecord({
        ...JSON.parse(JSON.stringify(current)),
        id: newId,
        code: `CAM-${Math.floor(2000 + Math.random() * 7999)}`,
        name: dupName,
        organizationId,
        userId: sessionData.user.id,
        strategyId: undefined,
        walletReservationTxId: undefined,
        isDraftOnly: true,
        status: "Under Review",
        approvalStatus: "In Review",
        spent: 0,
        leads: 0,
        createdAt: new Date().toISOString(),
        lastSynced: "Just now",
        metrics: {
          impressions: 0,
          reach: 0,
          clicks: 0,
          ctr: 0,
          cpc: 0,
          spend: 0,
          leads: 0,
          costPerLead: 0,
        },
        performanceOverTime: [],
        leadTrend: [],
        activities: [
          {
            id: `act_dup_${Date.now()}`,
            event: "Campaign draft duplicated",
            timestamp: "Just now",
            status: "info",
            details: `Created editable replica from "${current.name}". No wallet funds reserved yet.`,
          },
        ],
      });

      return NextResponse.json({
        success: true,
        data: duplicated,
        message: `Duplicated campaign created as "${duplicated.name}" (no funds reserved).`,
      });
    }

    if (body.action === "complete") {
      if (current.status === "Completed") {
        return NextResponse.json({
          success: true,
          data: current,
          releasedRupees: 0,
          walletSummary: computeWalletSummaryForUser(sessionData.user.id),
          message: "Campaign is already completed.",
        });
      }

      const releaseRes = releaseUnusedCampaignReservation(sessionData.user.id, {
        campaignId: current.id,
        campaignName: current.name,
      });

      const releasedRupees = releaseRes.success
        ? Math.round((releaseRes.releasedPaise || 0) / 100)
        : 0;

      const activity = {
        id: `act_comp_${Date.now()}`,
        event: "Campaign completed",
        timestamp: "Just now",
        status: "success" as const,
        details:
          releasedRupees > 0
            ? `Campaign finalized. Unused reservation of ₹${releasedRupees.toLocaleString("en-IN")} released back to available wallet balance.`
            : "Campaign lifecycle marked Completed.",
      };

      const updated = updateCampaignRecord(
        id,
        {
          status: "Completed",
          lastSynced: "Just now",
          activities: [activity, ...(current.activities || [])],
        },
        organizationId
      );

      createNotification(sessionData.user.id, {
        title: `Campaign "${current.name}" Completed`,
        message:
          releasedRupees > 0
            ? `₹${releasedRupees.toLocaleString("en-IN")} unused reserved funds returned to your available balance.`
            : `Campaign "${current.name}" completed.`,
        type: "campaign",
        targetUrl: "/wallet",
        preferenceKey: "campaignStatusChanges",
      });

      return NextResponse.json({
        success: true,
        data: updated,
        releasedRupees,
        walletSummary: releaseRes.summary,
        message:
          releasedRupees > 0
            ? `Campaign completed and ₹${releasedRupees.toLocaleString("en-IN")} released back to your wallet.`
            : `Campaign "${current.name}" marked as completed.`,
      });
    }

    let nextStatus = current.status;
    let activityEvent: {
      id: string;
      event: string;
      timestamp: string;
      status: "info" | "success" | "warning" | "pending";
      details: string;
    } | null = null;

    if (body.action === "pause") {
      nextStatus = "Paused";
      activityEvent = {
        id: `act_pause_${Date.now()}`,
        event: "Campaign paused by user",
        timestamp: "Just now",
        status: "warning",
        details: "Ad delivery paused. Reserved unspent budget remains protected in your wallet.",
      };
    } else if (body.action === "resume") {
      nextStatus = "Active";
      activityEvent = {
        id: `act_resume_${Date.now()}`,
        event: "Campaign resumed",
        timestamp: "Just now",
        status: "success",
        details: isDemo
          ? "Demo delivery resumed and ready for simulation."
          : "Ad impressions delivery resumed on advertising platform.",
      };
    } else if (body.status) {
      nextStatus = body.status;
    } else if (body.action === "edit" || body.name || body.budget || body.dailyBudget) {
      activityEvent = {
        id: `act_edit_${Date.now()}`,
        event: "Campaign settings updated",
        timestamp: "Just now",
        status: "info",
        details: `Updated campaign configuration${body.budget ? ` (budget ₹${Number(body.budget).toLocaleString("en-IN")})` : ""}.`,
      };
    }

    const updated = updateCampaignRecord(
      id,
      {
        status: nextStatus,
        name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : current.name,
        budget:
          typeof body.budget === "number" && body.budget >= current.spent && body.budget > 0
            ? body.budget
            : current.budget,
        dailyBudget:
          typeof body.dailyBudget === "number" && body.dailyBudget > 0
            ? body.dailyBudget
            : current.dailyBudget,
        lastSynced: "Just now",
        activities: activityEvent
          ? [activityEvent, ...(current.activities || [])]
          : current.activities,
      },
      organizationId
    );

    if (body.action === "pause" || body.action === "resume") {
      createNotification(sessionData.user.id, {
        title: `Campaign "${updated?.name || current.name}" ${nextStatus}`,
        message:
          nextStatus === "Paused"
            ? "Delivery paused by user; unused reserved funds remain safe."
            : "Delivery is now Active.",
        type: "campaign",
        targetUrl: `/campaigns/${id}`,
        preferenceKey: "campaignStatusChanges",
      });
    }

    return NextResponse.json({
      success: true,
      data: updated,
      message: `Campaign updated (${updated?.status})`,
    });
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update campaign" } },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const organizationId = resolveOrganizationIdForUser(sessionData.user.id);
    const { id } = await params;
    const current = getCampaignById(id, organizationId);
    if (!current) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: `Campaign ${id} not found` } },
        { status: 404 }
      );
    }

    const releaseRes = releaseUnusedCampaignReservation(sessionData.user.id, {
      campaignId: current.id,
      campaignName: current.name,
      idempotencyKey: `rel_delete_${current.id}`,
    });

    deleteCampaignRecord(id, organizationId);

    return NextResponse.json({
      success: true,
      releasedRupees: releaseRes.success ? Math.round((releaseRes.releasedPaise || 0) / 100) : 0,
      message: `Campaign "${current.name}" deleted.`,
    });
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to delete campaign" } },
      { status: 500 }
    );
  }
}
