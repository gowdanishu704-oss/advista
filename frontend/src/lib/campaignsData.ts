export type PlatformType = "Meta Ads" | "Google Ads" | "Meta + Google";
export type CampaignStatus = "Active" | "Paused" | "Completed" | "Under Review";
export type CampaignObjective = "Lead generation" | "Generate Leads" | "Website Traffic" | "Brand Awareness" | "Sales" | "Messages";

export interface CampaignMetrics {
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number; // in percentage e.g. 3.14
  cpc: number; // in INR e.g. 6.82
  spend: number;
  leads: number;
  costPerLead: number;
}

export interface PlacementBreakdown {
  id: string;
  placement: string;
  iconType: "facebook" | "instagram" | "google";
  spend: number;
  leads: number;
}

export interface WeeklyLeadPoint {
  week: string; // "W1", "W2", "W3", "W4"
  leads: number;
  color?: string;
}

export interface DailyPerformancePoint {
  date: string;
  dayLabel: string;
  spend: number;
  leads: number;
}

import type { CampaignLocationPayload, MetaGeoLocations } from "@/lib/geoTargeting";

export interface CampaignAudience {
  country: string;
  state: string;
  city: string;
  locationDisplay?: string;
  radius?: string;
  location?: CampaignLocationPayload;
  metaGeoLocations?: MetaGeoLocations;
  ageMin: number;
  ageMax: number;
  gender: "All" | "Male" | "Female";
  interests: string[];
  detailedTargetingDisplay?: string;
  placementsDisplay?: string;
  keywords?: string[];
}

export interface CampaignCreative {
  headline: string;
  body: string;
  callToAction: string;
  destinationUrl: string;
  placement: string;
  brandName: string;
  socialHandle?: string;
  pageName?: string;
  imageUrl?: string;
}

export interface CampaignActivity {
  id: string;
  event: string;
  timestamp: string;
  status: "success" | "pending" | "info" | "warning";
  details: string;
}

export interface PeriodAnalytics {
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  costPerLead: number;
  reach: number;
  ctr: number;
  cpc: number;
  placements: PlacementBreakdown[];
  leadTrend: WeeklyLeadPoint[];
  performanceOverTime: DailyPerformancePoint[];
}

export interface CampaignItem {
  id: string;
  code?: string;
  name: string;
  platform: PlatformType;
  platformDisplay?: string;
  objective: CampaignObjective;
  budget: number;
  budgetType: "Lifetime" | "Daily";
  dailyBudget?: number;
  metaAllocation?: number;
  googleAllocation?: number;
  spent: number;
  leads: number;
  status: CampaignStatus;
  approvalStatus?: "Approved" | "In Review" | "Submitted" | "Rejected";
  managedAccount?: string;
  lastSynced?: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  audience: CampaignAudience;
  creative: CampaignCreative;
  metrics: CampaignMetrics;
  activities?: CampaignActivity[];
  placementsBreakdown?: PlacementBreakdown[];
  leadTrend?: WeeklyLeadPoint[];
  performanceOverTime?: DailyPerformancePoint[];
  periodAnalytics?: {
    "Last 7 days"?: PeriodAnalytics;
    "Last 30 days"?: PeriodAnalytics;
    "Last 90 days"?: PeriodAnalytics;
  };
}

export const SUMMER_SALE_PERFORMANCE_POINTS: DailyPerformancePoint[] = [
  { date: "2026-11-01", dayLabel: "1 Nov", spend: 420, leads: 1 },
  { date: "2026-11-03", dayLabel: "3 Nov", spend: 460, leads: 1 },
  { date: "2026-11-05", dayLabel: "5 Nov", spend: 560, leads: 2 },
  { date: "2026-11-07", dayLabel: "7 Nov", spend: 620, leads: 2 },
  { date: "2026-11-09", dayLabel: "9 Nov", spend: 700, leads: 3 },
  { date: "2026-11-11", dayLabel: "11 Nov", spend: 760, leads: 3 },
  { date: "2026-11-13", dayLabel: "13 Nov", spend: 750, leads: 4 },
  { date: "2026-11-14", dayLabel: "14 Nov", spend: 680, leads: 3 },
  { date: "2026-11-16", dayLabel: "16 Nov", spend: 670, leads: 3 },
  { date: "2026-11-17", dayLabel: "17 Nov", spend: 610, leads: 2 },
  { date: "2026-11-18", dayLabel: "18 Nov", spend: 640, leads: 3 },
  { date: "2026-11-19", dayLabel: "19 Nov", spend: 740, leads: 3 },
  { date: "2026-11-20", dayLabel: "20 Nov", spend: 810, leads: 4 },
  { date: "2026-11-21", dayLabel: "21 Nov", spend: 760, leads: 3 },
  { date: "2026-11-23", dayLabel: "23 Nov", spend: 860, leads: 4 },
  { date: "2026-11-25", dayLabel: "25 Nov", spend: 930, leads: 5 },
  { date: "2026-11-26", dayLabel: "26 Nov", spend: 1000, leads: 6 },
  { date: "2026-11-27", dayLabel: "27 Nov", spend: 920, leads: 5 },
  { date: "2026-11-28", dayLabel: "28 Nov", spend: 870, leads: 4 },
  { date: "2026-11-29", dayLabel: "29 Nov", spend: 810, leads: 4 },
  { date: "2026-11-30", dayLabel: "30 Nov", spend: 890, leads: 5 },
  { date: "2026-11-30", dayLabel: "30 Nov", spend: 940, leads: 6 },
];

export const INITIAL_CAMPAIGNS: CampaignItem[] = [
  {
    id: "cmp_1",
    code: "CAM-1042",
    name: "Summer Sale",
    platform: "Meta Ads",
    platformDisplay: "Meta (Facebook & Instagram)",
    objective: "Lead generation",
    budget: 25000,
    budgetType: "Daily",
    dailyBudget: 1000,
    metaAllocation: 25000,
    spent: 18000,
    leads: 56,
    status: "Active",
    approvalStatus: "Approved",
    managedAccount: "Meta Account",
    lastSynced: "5 min ago",
    startDate: "01 Nov 2026",
    endDate: "30 Nov 2026",
    createdAt: "2026-11-01T08:30:00Z",
    audience: {
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      locationDisplay: "Bengaluru, Karnataka + 25 km radius",
      radius: "25 km",
      ageMin: 25,
      ageMax: 45,
      gender: "All",
      interests: ["Home decor", "Online shopping"],
      detailedTargetingDisplay: "Home decor, Online shopping",
      placementsDisplay: "Advantage+ placements",
    },
    creative: {
      headline: "Discover our latest offers",
      body: "Discover our premium seasonal collection tailored for modern spaces. Register today and enjoy an exclusive 10% welcome privilege.",
      callToAction: "Learn More",
      destinationUrl: "https://advista.ai/offers/summer-sale",
      placement: "Instagram & Facebook Feed",
      brandName: "Summer Sale",
      pageName: "Summer Sale",
      socialHandle: "@summersale",
    },
    metrics: {
      impressions: 84200,
      reach: 68400,
      clicks: 2640,
      ctr: 3.14,
      cpc: 6.82,
      spend: 18000,
      leads: 56,
      costPerLead: 321.43,
    },
    placementsBreakdown: [
      {
        id: "plc_1",
        placement: "Facebook Feed",
        iconType: "facebook",
        spend: 9200,
        leads: 31,
      },
      {
        id: "plc_2",
        placement: "Instagram Feed",
        iconType: "instagram",
        spend: 5800,
        leads: 17,
      },
      {
        id: "plc_3",
        placement: "Stories",
        iconType: "instagram",
        spend: 3000,
        leads: 8,
      },
    ],
    leadTrend: [
      { week: "W1", leads: 9, color: "#14B8A6" },
      { week: "W2", leads: 14, color: "#087CF0" },
      { week: "W3", leads: 18, color: "#0866D9" },
      { week: "W4", leads: 15, color: "#0EA5E9" },
    ],
    performanceOverTime: SUMMER_SALE_PERFORMANCE_POINTS,
    periodAnalytics: {
      "Last 30 days": {
        spend: 18000,
        impressions: 84200,
        clicks: 2640,
        leads: 56,
        costPerLead: 321.43,
        reach: 68400,
        ctr: 3.14,
        cpc: 6.82,
        placements: [
          { id: "p1", placement: "Facebook Feed", iconType: "facebook", spend: 9200, leads: 31 },
          { id: "p2", placement: "Instagram Feed", iconType: "instagram", spend: 5800, leads: 17 },
          { id: "p3", placement: "Stories", iconType: "instagram", spend: 3000, leads: 8 },
        ],
        leadTrend: [
          { week: "W1", leads: 9, color: "#14B8A6" },
          { week: "W2", leads: 14, color: "#087CF0" },
          { week: "W3", leads: 18, color: "#0866D9" },
          { week: "W4", leads: 15, color: "#0EA5E9" },
        ],
        performanceOverTime: SUMMER_SALE_PERFORMANCE_POINTS,
      },
      "Last 7 days": {
        spend: 4800,
        impressions: 22400,
        clicks: 710,
        leads: 15,
        costPerLead: 320.00,
        reach: 18200,
        ctr: 3.17,
        cpc: 6.76,
        placements: [
          { id: "p1", placement: "Facebook Feed", iconType: "facebook", spend: 2450, leads: 8 },
          { id: "p2", placement: "Instagram Feed", iconType: "instagram", spend: 1550, leads: 5 },
          { id: "p3", placement: "Stories", iconType: "instagram", spend: 800, leads: 2 },
        ],
        leadTrend: [
          { week: "W1", leads: 0, color: "#14B8A6" },
          { week: "W2", leads: 0, color: "#087CF0" },
          { week: "W3", leads: 7, color: "#0866D9" },
          { week: "W4", leads: 8, color: "#0EA5E9" },
        ],
        performanceOverTime: SUMMER_SALE_PERFORMANCE_POINTS.slice(-7),
      },
      "Last 90 days": {
        spend: 48000,
        impressions: 224000,
        clicks: 7050,
        leads: 149,
        costPerLead: 322.15,
        reach: 182000,
        ctr: 3.15,
        cpc: 6.81,
        placements: [
          { id: "p1", placement: "Facebook Feed", iconType: "facebook", spend: 24800, leads: 82 },
          { id: "p2", placement: "Instagram Feed", iconType: "instagram", spend: 15400, leads: 46 },
          { id: "p3", placement: "Stories", iconType: "instagram", spend: 7800, leads: 21 },
        ],
        leadTrend: [
          { week: "W1", leads: 32, color: "#14B8A6" },
          { week: "W2", leads: 38, color: "#087CF0" },
          { week: "W3", leads: 42, color: "#0866D9" },
          { week: "W4", leads: 37, color: "#0EA5E9" },
        ],
        performanceOverTime: SUMMER_SALE_PERFORMANCE_POINTS,
      },
    },
    activities: [
      {
        id: "act_1",
        event: "Campaign activated",
        timestamp: "01 Nov 2026, 10:30 AM",
        status: "success",
        details: "Live ad delivery started across Meta Facebook & Instagram feeds.",
      },
      {
        id: "act_2",
        event: "Platform review approved",
        timestamp: "01 Nov 2026, 10:15 AM",
        status: "success",
        details: "Meta advertising policy automated review passed successfully with 0 flags.",
      },
      {
        id: "act_3",
        event: "Campaign submitted for review",
        timestamp: "01 Nov 2026, 09:45 AM",
        status: "info",
        details: "Prepaid wallet reservation of ₹25,000 confirmed. Submitted to Meta Business Manager.",
      },
      {
        id: "act_4",
        event: "Campaign created",
        timestamp: "01 Nov 2026, 09:30 AM",
        status: "info",
        details: "Campaign drafted with Advantage+ placements and ₹1,000 daily budget.",
      },
    ],
  },
  {
    id: "cmp_2",
    code: "CAM-1038",
    name: "New Product Launch",
    platform: "Meta Ads",
    platformDisplay: "Meta (Instagram Feed & Reels)",
    objective: "Website Traffic",
    budget: 15000,
    budgetType: "Daily",
    dailyBudget: 500,
    metaAllocation: 15000,
    spent: 12000,
    leads: 38,
    status: "Paused",
    approvalStatus: "Approved",
    managedAccount: "Meta Account",
    lastSynced: "12 min ago",
    startDate: "15 Oct 2026",
    endDate: "15 Nov 2026",
    createdAt: "2026-10-14T11:20:00Z",
    audience: {
      country: "India",
      state: "Maharashtra",
      city: "Mumbai",
      locationDisplay: "Mumbai, Maharashtra + 15 km radius",
      radius: "15 km",
      ageMin: 22,
      ageMax: 45,
      gender: "All",
      interests: ["Tech Gadgets", "Consumer Electronics"],
      detailedTargetingDisplay: "Tech Gadgets, Consumer Electronics",
      placementsDisplay: "Instagram Reels & Feed",
    },
    creative: {
      headline: "The Next Generation Device Is Finally Here",
      body: "Engineered with precision AI features. Experience tomorrow's technology today with complimentary early-bird priority delivery.",
      callToAction: "Learn More",
      destinationUrl: "https://advista.ai/products/next-gen",
      placement: "Instagram Reels & Feed",
      brandName: "New Product Launch",
      pageName: "ADVISTA Tech",
      socialHandle: "@advista.tech",
    },
    metrics: {
      impressions: 96400,
      reach: 65100,
      clicks: 3120,
      ctr: 3.24,
      cpc: 3.85,
      spend: 12000,
      leads: 38,
      costPerLead: 315.79,
    },
    placementsBreakdown: [
      { id: "p2_1", placement: "Instagram Feed", iconType: "instagram", spend: 7400, leads: 24 },
      { id: "p2_2", placement: "Instagram Reels", iconType: "instagram", spend: 4600, leads: 14 },
    ],
    leadTrend: [
      { week: "W1", leads: 7, color: "#14B8A6" },
      { week: "W2", leads: 11, color: "#087CF0" },
      { week: "W3", leads: 12, color: "#0866D9" },
      { week: "W4", leads: 8, color: "#0EA5E9" },
    ],
    activities: [
      {
        id: "act_201",
        event: "Campaign paused by user",
        timestamp: "15 Nov 2026, 06:00 PM",
        status: "warning",
        details: "Ad delivery paused from dashboard. Unspent balance preserved in wallet.",
      },
    ],
  },
  {
    id: "cmp_3",
    code: "CAM-1029",
    name: "Festive Offer",
    platform: "Google Ads",
    platformDisplay: "Google Search & Display",
    objective: "Lead generation",
    budget: 15000,
    budgetType: "Daily",
    dailyBudget: 750,
    googleAllocation: 15000,
    spent: 15000,
    leads: 34,
    status: "Active",
    approvalStatus: "Approved",
    managedAccount: "Google Ads Account",
    lastSynced: "2 min ago",
    startDate: "10 Nov 2026",
    endDate: "28 Nov 2026",
    createdAt: "2026-11-09T14:15:00Z",
    audience: {
      country: "India",
      state: "Delhi NCR",
      city: "New Delhi",
      locationDisplay: "New Delhi, Delhi NCR",
      radius: "All NCR",
      ageMin: 28,
      ageMax: 60,
      gender: "All",
      interests: ["Business Services", "Finance", "Investment"],
      detailedTargetingDisplay: "Finance, Small Business Advisory",
      placementsDisplay: "Google Search & Responsive Display",
      keywords: ["business loan advisory", "festive business credit", "sme financial consulting"],
    },
    creative: {
      headline: "Empower Your Business Growth This Festive Quarter",
      body: "Instant pre-approved growth capital and expert consultation. Connect with an ADVISTA partner within 15 minutes.",
      callToAction: "Get Quote",
      destinationUrl: "https://advista.ai/solutions/festive-credit",
      placement: "Google Search & Display",
      brandName: "Festive Offer",
      pageName: "ADVISTA Finance",
    },
    metrics: {
      impressions: 82000,
      reach: 54000,
      clicks: 2280,
      ctr: 2.78,
      cpc: 6.58,
      spend: 15000,
      leads: 34,
      costPerLead: 441.18,
    },
    placementsBreakdown: [
      { id: "p3_1", placement: "Google Search", iconType: "google", spend: 10500, leads: 26 },
      { id: "p3_2", placement: "Responsive Display", iconType: "google", spend: 4500, leads: 8 },
    ],
    leadTrend: [
      { week: "W1", leads: 6, color: "#14B8A6" },
      { week: "W2", leads: 9, color: "#087CF0" },
      { week: "W3", leads: 11, color: "#0866D9" },
      { week: "W4", leads: 8, color: "#0EA5E9" },
    ],
  },
];

const LOCAL_STORAGE_KEY = "advista_campaigns_list_v3";

export function getStoredCampaigns(): CampaignItem[] {
  if (typeof window === "undefined") {
    return INITIAL_CAMPAIGNS;
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_CAMPAIGNS));
      return INITIAL_CAMPAIGNS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_CAMPAIGNS;
  } catch {
    return INITIAL_CAMPAIGNS;
  }
}

export function saveStoredCampaigns(campaigns: CampaignItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(campaigns));
  } catch (e) {
    console.error("Failed to save campaigns to localStorage", e);
  }
}
