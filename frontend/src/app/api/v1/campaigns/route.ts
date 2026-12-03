import { NextResponse } from "next/server";
import { CampaignItem } from "@/lib/campaignsData";
import { createCampaignRecord, listAllCampaigns } from "@/lib/campaignsStore";
import { validateAndNormalizeLocationTargeting } from "@/lib/geoTargeting";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { resolveOrganizationIdForUser } from "@/lib/strategiesStore";
import { isDemoAccountUser } from "@/lib/strategyReviewService";
import { createNotification } from "@/lib/notificationsStore";

export async function GET(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const platform = searchParams.get("platform");
    const status = searchParams.get("status");
    const search = searchParams.get("search")?.toLowerCase();

    const serverCampaigns = listAllCampaigns(organizationId);
    let result = [...serverCampaigns];

    if (platform && platform !== "All Platforms" && platform !== "All") {
      result = result.filter((c) => c.platform.toLowerCase().includes(platform.toLowerCase()));
    }

    if (status && status !== "All Statuses" && status !== "All") {
      result = result.filter((c) => c.status.toLowerCase() === status.toLowerCase());
    }

    if (search) {
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.objective.toLowerCase().includes(search) ||
          c.platform.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({
      success: true,
      isDemoMode: isDemo,
      data: result,
      counts: {
        total: serverCampaigns.length,
        active: serverCampaigns.filter((c) => c.status === "Active").length,
        paused: serverCampaigns.filter((c) => c.status === "Paused").length,
        completed: serverCampaigns.filter((c) => c.status === "Completed").length,
        underReview: serverCampaigns.filter((c) => c.status === "Under Review").length,
      },
    });
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to fetch campaigns" } },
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

    const organizationId = resolveOrganizationIdForUser(sessionData.user.id);
    const isDemo = isDemoAccountUser(sessionData.user);

    const body = await request.json().catch(() => ({}));
    if (!body.name || !body.budget) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Campaign name and budget are required" } },
        { status: 400 }
      );
    }

    const platform = body.platform || "Meta Ads";
    const audienceInput = body.audience || {};
    const rawLocation = audienceInput.location || {
      country: audienceInput.country || "India",
      state: audienceInput.state || "Karnataka",
      city: audienceInput.city || "Bengaluru",
      areas: [],
      radiusKm: 3,
    };

    const geoCheck = validateAndNormalizeLocationTargeting(rawLocation, platform);
    if (!geoCheck.valid) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: geoCheck.message } },
        { status: 400 }
      );
    }

    // Do not persist raw live-location coordinates beyond the draft; retain sanitized area labels
    const sanitizedAreas = geoCheck.normalized.areas.map((area) =>
      area.source === "live"
        ? { name: area.name, placeId: area.placeId, lat: 0, lng: 0, source: "live" as const }
        : area
    );

    const isDraftOnly = Boolean(body.isDraftOnly);
    const budgetAmount = Number(body.budget);
    const dailyBudgetAmount =
      typeof body.dailyBudget === "number" && body.dailyBudget > 0
        ? Number(body.dailyBudget)
        : Math.max(200, Math.round(budgetAmount / 14));

    const newCampaign: CampaignItem = {
      id: body.id || `cmp_${Date.now()}`,
      code: body.code || `CAM-${Math.floor(2000 + Math.random() * 7999)}`,
      name: body.name,
      platform,
      platformDisplay:
        platform === "Meta Ads"
          ? "Meta (Facebook & Instagram)"
          : platform === "Google Ads"
          ? "Google Search & Display"
          : "Meta • Google",
      objective: body.objective || "Generate Leads",
      budget: budgetAmount,
      budgetType: body.budgetType || "Lifetime",
      dailyBudget: dailyBudgetAmount,
      metaAllocation: body.metaAllocation,
      googleAllocation: body.googleAllocation,
      spent: 0,
      leads: 0,
      status: isDraftOnly ? "Under Review" : isDemo ? "Active" : "Under Review",
      approvalStatus: isDraftOnly
        ? "In Review"
        : isDemo
        ? "Approved"
        : "Submitted",
      managedAccount: isDemo ? "Demo Account" : "Meta Account",
      lastSynced: "Just now",
      startDate: body.startDate || new Date().toISOString().split("T")[0],
      endDate: body.endDate || new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      createdAt: new Date().toISOString(),
      activities: [
        {
          id: `act_create_${Date.now()}`,
          event: isDemo
            ? "[DEMO] Campaign launched & activated"
            : "Campaign submitted for review",
          timestamp: "Just now",
          status: "success",
          details: isDemo
            ? `Budget of ₹${budgetAmount.toLocaleString("en-IN")} reserved in Demo Wallet. Ready for delivery simulation.`
            : `Submitted to ${platform} for policy review with ₹${budgetAmount.toLocaleString("en-IN")} budget.`,
        },
      ],
      audience: {
        country: audienceInput.country || geoCheck.normalized.country,
        state: audienceInput.state || geoCheck.normalized.state,
        city: audienceInput.city || geoCheck.normalized.city,
        radius:
          geoCheck.normalized.areas.length > 0
            ? `${geoCheck.normalized.radiusKm} km`
            : undefined,
        location: {
          ...geoCheck.normalized,
          areas: sanitizedAreas,
        },
        metaGeoLocations: geoCheck.metaGeoLocations,
        ageMin: Number(audienceInput.ageMin) || 25,
        ageMax: Number(audienceInput.ageMax) || 55,
        gender: audienceInput.gender || "All",
        interests: Array.isArray(audienceInput.interests)
          ? audienceInput.interests
          : ["Marketing", "Business"],
        keywords: Array.isArray(audienceInput.keywords) ? audienceInput.keywords : undefined,
      },
      creative: body.creative || {
        headline: body.name,
        body: "Promote your brand and capture qualified leads with ADVISTA.",
        callToAction: "Learn More",
        destinationUrl: "https://advista.ai",
        placement: "Feed & Search",
        brandName: "ADVISTA Client",
      },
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
    };

    const saved = createCampaignRecord({
      ...newCampaign,
      organizationId,
      userId: sessionData.user.id,
      strategyId: typeof body.strategyId === "string" ? body.strategyId : undefined,
      walletReservationTxId:
        typeof body.walletReservationTxId === "string"
          ? body.walletReservationTxId
          : undefined,
      isDraftOnly,
    });

    if (!isDraftOnly) {
      createNotification(sessionData.user.id, {
        title: isDemo
          ? `[DEMO] Campaign "${saved.name}" Activated`
          : `Campaign "${saved.name}" Submitted`,
        message: `₹${saved.budget.toLocaleString("en-IN")} budget reserved and ready on ${saved.platform}.`,
        type: "campaign",
        targetUrl: `/campaigns/${saved.id}`,
        preferenceKey: "campaignSubmitted",
      });
    }

    return NextResponse.json(
      {
        success: true,
        isDemoMode: isDemo,
        data: saved,
        message: isDemo
          ? "Demo campaign launched and activated for simulation"
          : "Campaign created and submitted for platform review",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to create campaign" } },
      { status: 500 }
    );
  }
}
