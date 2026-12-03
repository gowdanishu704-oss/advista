import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { getConnectedAccounts } from "@/lib/connectionsStore";
import {
  getLeadsForUser,
  ingestLeadEvent,
  isDemoAccountUser,
  LeadDateRange,
  LeadPlatform,
  LeadSource,
  maskPhoneNumber,
} from "@/lib/leadsStore";

const VALID_DATE_RANGES = new Set<LeadDateRange>(["7d", "30d", "90d", "all"]);

export async function GET(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to access Leads Center" } },
        { status: 401 }
      );
    }

    const { user } = sessionData;
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const campaignId = searchParams.get("campaignId") || "all";
    const source = searchParams.get("source") || "all";
    const status = searchParams.get("status") || "all";
    const rawRange = (searchParams.get("dateRange") || "30d") as LeadDateRange;
    const dateRange: LeadDateRange = VALID_DATE_RANGES.has(rawRange) ? rawRange : "30d";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.max(1, Math.min(50, parseInt(searchParams.get("pageSize") || "4", 10) || 4));

    const result = getLeadsForUser(user.id, {
      search,
      campaignId,
      source,
      status,
      dateRange,
      page,
      pageSize,
    });

    const connectedAccounts = getConnectedAccounts(user.id).filter(
      (acc) => acc.status === "connected"
    );
    const isDemo = isDemoAccountUser(user.id, user.email);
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

    const sanitizedLeads = result.pagedLeads.map((lead) => ({
      id: lead.id,
      leadCode: lead.leadCode,
      externalLeadId: lead.externalLeadId,
      isDemoSample: Boolean(lead.isDemoSample),
      name: lead.name,
      email: lead.email,
      maskedPhone: maskPhoneNumber(lead.phone),
      hasPhone: Boolean(lead.phone),
      campaignId: lead.campaignId,
      campaignName: lead.campaignName,
      leadFormName: lead.leadFormName,
      platform: lead.platform,
      source: lead.source,
      platformSubmissionStatus: lead.platformSubmissionStatus,
      status: lead.status,
      receivedAt: lead.receivedAt,
      updatedAt: lead.updatedAt,
      notesCount: lead.notes.length,
      notes: lead.notes,
    }));

    return NextResponse.json({
      success: true,
      leads: sanitizedLeads,
      pagination: result.pagination,
      summary: result.summary,
      allUserLeadsCount: result.allUserLeadsCount,
      filtersMeta: {
        campaigns: result.campaigns,
        sources: ["Facebook", "Instagram", "Google", "WhatsApp"],
        statuses: ["New", "Contacted", "Converted", "Closed"],
      },
      syncStatus: {
        isDemoAccount: isDemo,
        lastSyncedAt: result.lastSyncedAt,
        connectedChannels: connectedAccounts.map((c) => ({
          channel: c.channel,
          channelTitle: c.channelTitle,
          accountName: c.accountName,
        })),
        liveSyncConfigured,
        missingIntegrations,
      },
    });
  } catch (error) {
    console.error("GET /api/v1/leads error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to load leads from server" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      externalLeadId,
      name,
      email,
      phone,
      campaignId,
      campaignName,
      platform,
      source,
      receivedAt,
    } = body;

    if (!externalLeadId || typeof externalLeadId !== "string") {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "externalLeadId is required for duplicate-safe ingestion" } },
        { status: 400 }
      );
    }
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Lead name is required" } },
        { status: 400 }
      );
    }
    if (!campaignId || !campaignName) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Campaign attribution (campaignId and campaignName) is required" } },
        { status: 400 }
      );
    }

    const validPlatforms: LeadPlatform[] = ["Meta Ads", "Google Ads"];
    const validSources: LeadSource[] = ["Facebook", "Instagram", "Google", "WhatsApp"];
    if (!validPlatforms.includes(platform) || !validSources.includes(source)) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Valid platform and source are required" } },
        { status: 400 }
      );
    }

    const { lead, duplicate } = ingestLeadEvent(sessionData.user.id, {
      externalLeadId,
      name,
      email: email || null,
      phone: phone || null,
      campaignId,
      campaignName,
      platform,
      source,
      receivedAt,
    });

    return NextResponse.json(
      {
        success: true,
        duplicate,
        lead,
      },
      { status: duplicate ? 200 : 201 }
    );
  } catch (error) {
    console.error("POST /api/v1/leads error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to ingest lead" } },
      { status: 500 }
    );
  }
}
