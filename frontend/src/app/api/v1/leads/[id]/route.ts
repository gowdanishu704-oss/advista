import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { INITIAL_CAMPAIGNS } from "@/lib/campaignsData";
import {
  ALLOWED_STATUS_TRANSITIONS,
  getLeadByIdForUser,
  isDemoAccountUser,
  LeadStatus,
  maskPhoneNumber,
  updateLeadStatusForUser,
} from "@/lib/leadsStore";

const VALID_STATUSES: LeadStatus[] = ["New", "Contacted", "Converted", "Closed"];

function maskEmailAddress(email: string | null): string | null {
  if (!email || !email.includes("@")) return email;
  const [local, domain] = email.split("@");
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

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
    const lead = getLeadByIdForUser(sessionData.user.id, id);
    if (!lead) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Lead not found or access denied" } },
        { status: 404 }
      );
    }

    const canViewFullContact = sessionData.user.role !== "viewer";
    const campaignKnown = INITIAL_CAMPAIGNS.some((c) => c.id === lead.campaignId);

    return NextResponse.json({
      success: true,
      isDemoAccount: isDemoAccountUser(sessionData.user.id, sessionData.user.email),
      allowedTransitions: ALLOWED_STATUS_TRANSITIONS[lead.status] || [],
      canViewCampaign: canViewFullContact && campaignKnown,
      lead: {
        ...lead,
        email: canViewFullContact ? lead.email : maskEmailAddress(lead.email),
        phone: canViewFullContact ? lead.phone : null,
        maskedPhone: maskPhoneNumber(lead.phone),
        contactRestricted: !canViewFullContact,
      },
    });
  } catch (error) {
    console.error("GET /api/v1/leads/[id] error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve lead details" } },
      { status: 500 }
    );
  }
}

export async function PATCH(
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

    if (sessionData.user.role === "viewer") {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Viewer accounts cannot modify lead status" } },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const nextStatus = body?.status as LeadStatus;

    if (!VALID_STATUSES.includes(nextStatus)) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Status must be New, Contacted, Converted, or Closed",
          },
        },
        { status: 400 }
      );
    }

    const result = updateLeadStatusForUser(
      sessionData.user.id,
      id,
      nextStatus,
      sessionData.user.name
    );

    if ("error" in result) {
      return NextResponse.json(
        { error: { code: result.statusCode === 404 ? "NOT_FOUND" : "INVALID_TRANSITION", message: result.error } },
        { status: result.statusCode }
      );
    }

    const { lead } = result;
    return NextResponse.json({
      success: true,
      message: `Lead marked as ${nextStatus}`,
      allowedTransitions: ALLOWED_STATUS_TRANSITIONS[lead.status] || [],
      lead: {
        ...lead,
        maskedPhone: maskPhoneNumber(lead.phone),
      },
    });
  } catch (error) {
    console.error("PATCH /api/v1/leads/[id] error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update lead status" } },
      { status: 500 }
    );
  }
}
