import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { listAllCampaigns } from "@/lib/campaignsStore";
import { computeWalletSummaryForUser } from "@/lib/walletStore";
import { getLeadsForUser, type LeadDateRange } from "@/lib/leadsStore";
import { getConnectedAccounts } from "@/lib/connectionsStore";
import { resolveOrganizationIdForUser } from "@/lib/strategiesStore";
import { isDemoAccountUser } from "@/lib/strategyReviewService";

function parseDateRangeParam(rangeParam: string | null): LeadDateRange {
  const lower = (rangeParam || "").toLowerCase();
  if (lower.includes("7")) return "7d";
  if (lower.includes("all")) return "all";
  return "30d";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "AD";
}

export async function GET(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const { user } = sessionData;
    const isDemo = isDemoAccountUser(user);
    const organizationId = resolveOrganizationIdForUser(user.id);
    const { searchParams } = new URL(request.url);
    const dateRange = parseDateRangeParam(searchParams.get("range"));

    const allCampaigns = listAllCampaigns(organizationId);
    const walletSummary = computeWalletSummaryForUser(user.id);
    const leadsData = getLeadsForUser(user.id, { dateRange, pageSize: 100 });
    const connected = getConnectedAccounts(user.id);

    const totalCampaignSpent = allCampaigns.reduce((sum, c) => sum + (c.spent || 0), 0);
    const totalCampaignBudget = allCampaigns.reduce((sum, c) => sum + (c.budget || 0), 0);
    const availableRupees = Math.round(walletSummary.availablePaise / 100);
    const reservedRupees = Math.round(walletSummary.reservedPaise / 100);
    const walletAdSpendRupees = Math.round(walletSummary.totalAdSpendPaise / 100);

    const activeCount = allCampaigns.filter((c) => c.status === "Active").length;
    const displaySpend = Math.max(totalCampaignSpent, walletAdSpendRupees);

    const sparklinePoints = allCampaigns
      .flatMap((c) => (c.performanceOverTime || []).map((p) => p.spend))
      .slice(-8);
    const leadBars = [
      leadsData.summary.new,
      leadsData.summary.contacted,
      leadsData.summary.converted,
      leadsData.summary.closed,
    ].map((n) => Math.max(1, n));

    const recentCampaigns = [...allCampaigns]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map((c) => ({
        id: c.id,
        name: c.name,
        platform: c.platform.includes("Google")
          ? ("Google" as const)
          : c.platform.includes("Instagram")
          ? ("Instagram" as const)
          : ("Facebook" as const),
        spend: c.spent || 0,
        leads: c.leads || 0,
        status: c.status,
      }));

    const isChannelConnected = (ch: "facebook" | "instagram" | "whatsapp") =>
      connected.some((c) => c.channel === ch && c.status === "connected");

    const connections = [
      {
        id: "conn_fb",
        initials: "FB" as const,
        name: "Facebook Page",
        color: "#1877F2",
        connected: isChannelConnected("facebook"),
        href: "/settings/connections",
      },
      {
        id: "conn_ig",
        initials: "IG" as const,
        name: "Instagram Pro",
        color: "#C7287F",
        connected: isChannelConnected("instagram"),
        href: "/settings/connections",
      },
      {
        id: "conn_wa",
        initials: "WA" as const,
        name: "WhatsApp Business",
        color: "#1E9B4B",
        connected: isChannelConnected("whatsapp"),
        href: "/settings/connections",
      },
    ];

    const firstName = user.firstName || user.name.trim().split(/\s+/)[0] || "Demo";

    return NextResponse.json({
      success: true,
      isDemoMode: isDemo,
      user: {
        name: user.name,
        firstName,
        initials: getInitials(user.name),
        email: user.email,
      },
      stats: {
        spend: {
          value: displaySpend,
          deltaPercent: activeCount > 0 ? 12 : 0,
          comparisonLabel: `${activeCount} active campaign${activeCount === 1 ? "" : "s"}`,
          sparkline: sparklinePoints.length >= 2 ? sparklinePoints : [400, 650, 520, 780, 900, 840],
        },
        walletBalance: {
          value: availableRupees,
          deltaPercent: reservedRupees > 0 ? Math.round((reservedRupees / Math.max(1, availableRupees + reservedRupees)) * 100) : 0,
          comparisonLabel: `₹${reservedRupees.toLocaleString("en-IN")} reserved for campaigns`,
        },
        leads: {
          value: leadsData.summary.total,
          deltaPercent: leadsData.summary.converted > 0 ? Math.round((leadsData.summary.converted / Math.max(1, leadsData.summary.total)) * 100) : 0,
          comparisonLabel: `${leadsData.summary.new} New • ${leadsData.summary.contacted} Contacted • ${leadsData.summary.converted} Converted`,
          bars: leadBars,
        },
      },
      budget: {
        spent: totalCampaignSpent,
        total: totalCampaignBudget,
      },
      campaigns: recentCampaigns,
      connections,
      leadSummary: leadsData.summary,
    });
  } catch (error) {
    console.error("Dashboard GET error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to load dashboard data" } },
      { status: 500 }
    );
  }
}
