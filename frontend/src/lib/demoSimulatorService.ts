import {
  getCampaignById,
  listAllCampaigns,
  resetDemoCampaignsForUser,
  updateCampaignRecord,
  type PersistedCampaignRecord,
} from "@/lib/campaignsStore";
import { ingestLeadEvent, resetLeadsForUser, type LeadRecord } from "@/lib/leadsStore";
import {
  computeWalletSummaryForUser,
  getCampaignReservedBalancePaise,
  recordCampaignAdSpendFromReserve,
  resetWalletForUser,
} from "@/lib/walletStore";
import { resetConnectionsForUser } from "@/lib/connectionsStore";
import { resetBusinessProfileForUser } from "@/lib/businessStore";
import {
  createNotification,
  getNotificationPreferences,
  resetNotificationsForUser,
} from "@/lib/notificationsStore";
import {
  resetStrategiesForOrganization,
  resolveOrganizationIdForUser,
} from "@/lib/strategiesStore";
import { isDemoAccountUser } from "@/lib/strategyReviewService";

const DEMO_NAMES = [
  "Karthik Kulkarni",
  "Sneha Deshpande",
  "Rohan Joshi",
  "Ananya Patil",
  "Vikram Kamat",
  "Priya Shetty",
  "Siddharth Rao",
  "Meera Nair",
];

const DEMO_CITIES = [
  "Hubballi, Karnataka",
  "Bengaluru, Karnataka",
  "Dharwad, Karnataka",
  "Belagavi, Karnataka",
  "Pune, Maharashtra",
];

export interface SimulationOutcome {
  success: true;
  campaign: PersistedCampaignRecord;
  addedSpendRupees: number;
  addedImpressions: number;
  addedReach: number;
  addedClicks: number;
  newLeads: LeadRecord[];
  walletSummary: ReturnType<typeof computeWalletSummaryForUser>;
}

export function simulateDemoCampaignActivity(params: {
  user: { id: string; email: string; name?: string };
  campaignId?: string;
  mode?: "delivery" | "leads" | "both";
}):
  | SimulationOutcome
  | { success: false; statusCode: number; code: string; message: string } {
  if (!isDemoAccountUser(params.user)) {
    return {
      success: false,
      statusCode: 403,
      code: "DEMO_ONLY_ACTION",
      message: "Campaign delivery simulation is strictly available only in Demo Mode.",
    };
  }

  const organizationId = resolveOrganizationIdForUser(params.user.id);
  const allCampaigns = listAllCampaigns(organizationId);

  let target: PersistedCampaignRecord | null = null;
  if (params.campaignId) {
    target = getCampaignById(params.campaignId, organizationId);
    if (!target) {
      return {
        success: false,
        statusCode: 404,
        code: "CAMPAIGN_NOT_FOUND",
        message: "Target campaign not found.",
      };
    }
    if (target.status !== "Active") {
      return {
        success: false,
        statusCode: 409,
        code: "CAMPAIGN_NOT_ACTIVE",
        message: `Cannot simulate delivery or leads because "${target.name}" is ${target.status}. Resume it first to continue simulation.`,
      };
    }
  } else {
    target =
      allCampaigns.find((c) => c.status === "Active" && Boolean(c.strategyId || c.walletReservationTxId)) ||
      allCampaigns.find((c) => c.status === "Active") ||
      null;
    if (!target) {
      return {
        success: false,
        statusCode: 409,
        code: "NO_ACTIVE_CAMPAIGNS",
        message: "No active campaigns available to simulate. Create or resume an active campaign first.",
      };
    }
  }

  const remainingBudgetPaise = Math.max(0, Math.round((target.budget - target.spent) * 100));
  const reservedBalancePaise = getCampaignReservedBalancePaise(params.user.id, target.id);
  const usesWalletReserve = Boolean(target.walletReservationTxId) || reservedBalancePaise > 0;
  const maxSpendCapPaise = usesWalletReserve
    ? Math.min(remainingBudgetPaise, reservedBalancePaise)
    : remainingBudgetPaise;

  if (maxSpendCapPaise < 10000) {
    return {
      success: false,
      statusCode: 409,
      code: "BUDGET_EXHAUSTED",
      message: `Remaining approved budget for "${target.name}" is depleted. Increase budget or complete this campaign.`,
    };
  }

  const suggestedDailyPaise = Math.max(30000, Math.round((target.dailyBudget || 500) * 100));
  const spendDeltaPaise = Math.min(
    maxSpendCapPaise,
    Math.max(25000, Math.min(suggestedDailyPaise, Math.round(maxSpendCapPaise * 0.25) || maxSpendCapPaise))
  );
  const spendDeltaRupees = Math.round(spendDeltaPaise / 100);

  if (usesWalletReserve) {
    const spendRes = recordCampaignAdSpendFromReserve(params.user.id, {
      campaignId: target.id,
      campaignName: target.name,
      amountPaise: spendDeltaPaise,
      description: `[DEMO] Simulated ad delivery spend — ${target.name}`,
    });
    if (!spendRes.success) {
      return {
        success: false,
        statusCode: 409,
        code: spendRes.code,
        message: spendRes.message,
      };
    }
  }

  // Generate consistent delivery metrics
  const clicksDelta = Math.max(14, Math.round(spendDeltaRupees / 8.2));
  const impressionsDelta = Math.max(clicksDelta * 25, Math.round(clicksDelta * 34));
  const reachDelta = Math.max(1, Math.round(impressionsDelta * 0.79));
  const mode = params.mode || "both";
  const leadsToCreate =
    mode === "delivery"
      ? 0
      : Math.max(1, Math.min(3, Math.round(spendDeltaRupees / 320)));

  const createdLeads: LeadRecord[] = [];
  for (let i = 0; i < leadsToCreate; i++) {
    const idx = Math.floor(Math.random() * DEMO_NAMES.length);
    const cityIdx = Math.floor(Math.random() * DEMO_CITIES.length);
    const personName = DEMO_NAMES[(idx + i) % DEMO_NAMES.length];
    const phoneSuffix = Math.floor(1000 + Math.random() * 8999);
    const firstHandle = personName.toLowerCase().replace(/\s+/g, ".");
    const { lead } = ingestLeadEvent(params.user.id, {
      externalLeadId: `demo_sim_${target.id}_${Date.now()}_${i}`,
      name: personName,
      email: `${firstHandle}@demo-lead.advista.com`,
      phone: `+91 98450 ${phoneSuffix}`,
      location: target.audience?.locationDisplay || target.audience?.city || DEMO_CITIES[cityIdx],
      campaignId: target.id,
      campaignName: target.name,
      leadFormName: target.creative?.headline || `${target.name} Instant Form`,
      platform: target.platform.includes("Google") ? "Google Ads" : "Meta Ads",
      source: target.platform.includes("Google")
        ? "Google"
        : target.platform.includes("Instagram")
        ? "Instagram"
        : "Facebook",
      isDemoSample: true,
    });
    createdLeads.push(lead);
  }

  const nextSpent = target.spent + spendDeltaRupees;
  const nextLeadsCount = target.leads + createdLeads.length;
  const prevImpressions = target.metrics?.impressions || 0;
  const prevReach = target.metrics?.reach || 0;
  const prevClicks = target.metrics?.clicks || 0;

  const nextImpressions = prevImpressions + impressionsDelta;
  const nextReach = prevReach + reachDelta;
  const nextClicks = prevClicks + clicksDelta;
  const nextCtr =
    nextImpressions > 0 ? Number(((nextClicks / nextImpressions) * 100).toFixed(2)) : 0;
  const nextCpc = nextClicks > 0 ? Number((nextSpent / nextClicks).toFixed(2)) : 0;
  const nextCostPerLead =
    nextLeadsCount > 0 ? Number((nextSpent / nextLeadsCount).toFixed(2)) : 0;

  const todayIso = new Date().toISOString().split("T")[0];
  const dayLabel = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

  const existingPerf = Array.isArray(target.performanceOverTime)
    ? [...target.performanceOverTime]
    : [];
  existingPerf.push({
    date: todayIso,
    dayLabel,
    spend: spendDeltaRupees,
    leads: createdLeads.length,
  });

  const existingTrend = Array.isArray(target.leadTrend) ? [...target.leadTrend] : [];
  if (existingTrend.length > 0) {
    const last = existingTrend[existingTrend.length - 1];
    existingTrend[existingTrend.length - 1] = {
      ...last,
      leads: last.leads + createdLeads.length,
    };
  } else {
    existingTrend.push({ week: dayLabel, leads: createdLeads.length });
  }

  const placements =
    Array.isArray(target.placementsBreakdown) && target.placementsBreakdown.length > 0
      ? target.placementsBreakdown.map((p, idx) =>
          idx === 0
            ? {
                ...p,
                spend: p.spend + spendDeltaRupees,
                leads: p.leads + createdLeads.length,
              }
            : p
        )
      : [
          {
            id: "plc_fb_sim",
            placement: "Facebook Feed",
            iconType: "facebook" as const,
            spend: Math.round(spendDeltaRupees * 0.6),
            leads: Math.max(1, Math.ceil(createdLeads.length * 0.6)),
          },
          {
            id: "plc_ig_sim",
            placement: "Instagram Feed",
            iconType: "instagram" as const,
            spend: Math.max(0, spendDeltaRupees - Math.round(spendDeltaRupees * 0.6)),
            leads: Math.max(0, createdLeads.length - Math.max(1, Math.ceil(createdLeads.length * 0.6))),
          },
        ];

  const newActivity = {
    id: `act_sim_${Date.now()}`,
    event: "[DEMO] Simulated delivery & lead capture",
    timestamp: new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    status: "success" as const,
    details: `Recorded ₹${spendDeltaRupees.toLocaleString("en-IN")} spend, ${impressionsDelta.toLocaleString("en-IN")} impressions, ${clicksDelta} clicks, and ${createdLeads.length} lead(s).`,
  };

  const updated =
    updateCampaignRecord(
      target.id,
      {
        spent: nextSpent,
        leads: nextLeadsCount,
        lastSynced: "Just now",
        metrics: {
          impressions: nextImpressions,
          reach: nextReach,
          clicks: nextClicks,
          ctr: nextCtr,
          cpc: nextCpc,
          spend: nextSpent,
          leads: nextLeadsCount,
          costPerLead: nextCostPerLead,
        },
        performanceOverTime: existingPerf.slice(-30),
        leadTrend: existingTrend,
        placementsBreakdown: placements,
        activities: [newActivity, ...(target.activities || [])],
      },
      organizationId
    ) || target;

  const walletSummary = computeWalletSummaryForUser(params.user.id);

  if (createdLeads.length > 0) {
    createNotification(params.user.id, {
      title: `[DEMO] ${createdLeads.length} New Lead${createdLeads.length > 1 ? "s" : ""} Captured`,
      message: `${createdLeads[0].name} and ${Math.max(0, createdLeads.length - 1)} more enquiry from "${target.name}".`,
      type: "lead",
      targetUrl: "/leads",
      preferenceKey: "newLeads",
    });
  }

  const prefs = getNotificationPreferences(params.user.id);
  const availableRupees = Math.round(walletSummary.availablePaise / 100);
  if (availableRupees < prefs.lowBalanceThreshold) {
    createNotification(params.user.id, {
      title: "Low Wallet Balance Warning",
      message: `Available wallet balance is ₹${availableRupees.toLocaleString("en-IN")}, below your ₹${prefs.lowBalanceThreshold.toLocaleString("en-IN")} threshold.`,
      type: "wallet",
      targetUrl: "/wallet",
      preferenceKey: "lowWalletBalance",
      dedupeKey: `low_bal_${availableRupees}`,
    });
  }

  return {
    success: true,
    campaign: updated,
    addedSpendRupees: spendDeltaRupees,
    addedImpressions: impressionsDelta,
    addedReach: reachDelta,
    addedClicks: clicksDelta,
    newLeads: createdLeads,
    walletSummary,
  };
}

export function resetAllDemoDataForUser(user: { id: string; email: string }) {
  if (!isDemoAccountUser(user)) {
    return {
      success: false as const,
      statusCode: 403,
      code: "DEMO_ONLY_ACTION",
      message: "Reset Demo Data is only permitted for Demo Mode accounts.",
    };
  }

  const organizationId = resolveOrganizationIdForUser(user.id);
  const walletSummary = resetWalletForUser(user.id);
  resetDemoCampaignsForUser(user.id, organizationId);
  resetLeadsForUser(user.id);
  resetConnectionsForUser(user.id);
  resetNotificationsForUser(user.id);
  resetBusinessProfileForUser(user.id);
  resetStrategiesForOrganization(organizationId);

  return {
    success: true as const,
    walletSummary,
    message: "All Demo Mode campaigns, wallet transactions, leads, strategies, and connections have been restored to clean defaults.",
  };
}
