import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { getLeadsForUser, LeadDateRange } from "@/lib/leadsStore";

const VALID_DATE_RANGES = new Set<LeadDateRange>(["7d", "30d", "90d", "all"]);

function escapeCsvCell(value: string | null | undefined): string {
  const raw = value == null ? "" : String(value);
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const needsQuotes = /[",\r\n]/.test(formulaSafe);
  if (!needsQuotes) return formulaSafe;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to export leads" } },
        { status: 401 }
      );
    }

    const { user } = sessionData;
    if (user.role !== "client_admin" && user.role !== "campaign_manager") {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "You do not have permission to export lead contact data" } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const campaignId = searchParams.get("campaignId") || "all";
    const source = searchParams.get("source") || "all";
    const status = searchParams.get("status") || "all";
    const rawRange = (searchParams.get("dateRange") || "30d") as LeadDateRange;
    const dateRange: LeadDateRange = VALID_DATE_RANGES.has(rawRange) ? rawRange : "30d";

    const result = getLeadsForUser(user.id, {
      search,
      campaignId,
      source,
      status,
      dateRange,
      page: 1,
      pageSize: 1000,
    });

    const headers = [
      "Lead ID",
      "Name",
      "Email",
      "Phone",
      "Campaign ID",
      "Campaign",
      "Platform",
      "Source",
      "Received Date",
      "Status",
      "Platform Submission Status",
    ];

    const rows = result.filteredLeads.map((lead) =>
      [
        escapeCsvCell(lead.id),
        escapeCsvCell(lead.name),
        escapeCsvCell(lead.email || ""),
        escapeCsvCell(lead.phone || ""),
        escapeCsvCell(lead.campaignId),
        escapeCsvCell(lead.campaignName),
        escapeCsvCell(lead.platform),
        escapeCsvCell(lead.source),
        escapeCsvCell(new Date(lead.receivedAt).toISOString()),
        escapeCsvCell(lead.status),
        escapeCsvCell(lead.platformSubmissionStatus),
      ].join(",")
    );

    const csvContent = [headers.join(","), ...rows].join("\r\n");
    const dateSlug = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="advista-leads-${dateSlug}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/v1/leads/export error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to export leads CSV" } },
      { status: 500 }
    );
  }
}
