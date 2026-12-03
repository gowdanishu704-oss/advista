export type DashboardRangeKey = "Last 30 days" | "Last 7 days" | "All Time";

export type CampaignPlatform =
  | "Facebook"
  | "Instagram"
  | "WhatsApp"
  | "Google"
  | "Meta Ads"
  | "Google Ads"
  | "Meta + Google";
export type CampaignStatus = "Active" | "Paused" | "Completed" | "Under Review";

export interface DashboardUser {
  name: string;
  firstName: string;
  initials: string;
  email?: string;
}

export interface DashboardStatMetric {
  value: number;
  deltaPercent: number;
  comparisonLabel: string;
  sparkline?: number[];
  bars?: number[];
}

export interface DashboardBudget {
  spent: number;
  total: number;
}

export interface DashboardCampaign {
  id: string;
  name: string;
  platform: CampaignPlatform;
  spend: number;
  leads: number;
  status: CampaignStatus;
}

export interface DashboardConnection {
  id: string;
  initials: "FB" | "IG" | "WA";
  name: string;
  color: string;
  connected: boolean;
  href: string;
}

export interface DashboardData {
  user: DashboardUser;
  stats: {
    spend: DashboardStatMetric;
    walletBalance: DashboardStatMetric;
    leads: DashboardStatMetric;
  };
  budget: DashboardBudget;
  campaigns: DashboardCampaign[];
  connections: DashboardConnection[];
}

const inrFormatter = new Intl.NumberFormat("en-IN");

export function formatINR(amount: number): string {
  return `₹${inrFormatter.format(amount)}`;
}

export function formatNumberIN(value: number): string {
  return inrFormatter.format(value);
}

export function getUserInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "AL";
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export const DEFAULT_USER: DashboardUser = {
  name: "Alex",
  firstName: "Alex",
  initials: "AL",
  email: "alex@example.com",
};

export const DASHBOARD_CONNECTIONS: DashboardConnection[] = [
  {
    id: "conn_fb",
    initials: "FB",
    name: "Facebook Page",
    color: "#1877F2",
    connected: true,
    href: "/settings/connections",
  },
  {
    id: "conn_ig",
    initials: "IG",
    name: "Instagram Account",
    color: "#C7287F",
    connected: true,
    href: "/settings/connections",
  },
  {
    id: "conn_wa",
    initials: "WA",
    name: "WhatsApp Business",
    color: "#1E9B4B",
    connected: false,
    href: "/settings/connections",
  },
];

export const MOCK_DASHBOARD_BY_RANGE: Record<DashboardRangeKey, DashboardData> = {
  "Last 30 days": {
    user: DEFAULT_USER,
    stats: {
      spend: {
        value: 45000,
        deltaPercent: 12,
        comparisonLabel: "vs previous 7 days",
        sparkline: [20, 26, 23, 33, 30, 39, 36, 48, 45, 52],
      },
      walletBalance: {
        value: 15000,
        deltaPercent: 5,
        comparisonLabel: "vs previous 7 days",
      },
      leads: {
        value: 128,
        deltaPercent: 8,
        comparisonLabel: "vs previous 7 days",
        bars: [36, 52, 32, 66, 48, 96],
      },
    },
    budget: {
      spent: 45000,
      total: 60000,
    },
    campaigns: [
      {
        id: "cmp_diwali",
        name: "Diwali Festive Offer",
        platform: "Facebook",
        spend: 18500,
        leads: 52,
        status: "Active",
      },
      {
        id: "cmp_store",
        name: "Store Visit Drive",
        platform: "Instagram",
        spend: 12200,
        leads: 34,
        status: "Active",
      },
      {
        id: "cmp_wa",
        name: "WhatsApp Enquiry Push",
        platform: "WhatsApp",
        spend: 9800,
        leads: 29,
        status: "Paused",
      },
      {
        id: "cmp_launch",
        name: "Product Launch Teaser",
        platform: "Instagram",
        spend: 4500,
        leads: 13,
        status: "Completed",
      },
    ],
    connections: DASHBOARD_CONNECTIONS,
  },
  "Last 7 days": {
    user: DEFAULT_USER,
    stats: {
      spend: {
        value: 12400,
        deltaPercent: 6,
        comparisonLabel: "vs previous 7 days",
        sparkline: [16, 20, 24, 22, 29, 34, 31, 38, 42, 46],
      },
      walletBalance: {
        value: 15000,
        deltaPercent: 5,
        comparisonLabel: "vs previous 7 days",
      },
      leads: {
        value: 36,
        deltaPercent: 4,
        comparisonLabel: "vs previous 7 days",
        bars: [42, 38, 56, 48, 64, 88],
      },
    },
    budget: {
      spent: 12400,
      total: 60000,
    },
    campaigns: [
      {
        id: "cmp_diwali",
        name: "Diwali Festive Offer",
        platform: "Facebook",
        spend: 5800,
        leads: 16,
        status: "Active",
      },
      {
        id: "cmp_store",
        name: "Store Visit Drive",
        platform: "Instagram",
        spend: 4100,
        leads: 12,
        status: "Active",
      },
      {
        id: "cmp_wa",
        name: "WhatsApp Enquiry Push",
        platform: "WhatsApp",
        spend: 2500,
        leads: 8,
        status: "Paused",
      },
      {
        id: "cmp_launch",
        name: "Product Launch Teaser",
        platform: "Instagram",
        spend: 0,
        leads: 0,
        status: "Completed",
      },
    ],
    connections: DASHBOARD_CONNECTIONS,
  },
  "All Time": {
    user: DEFAULT_USER,
    stats: {
      spend: {
        value: 124000,
        deltaPercent: 24,
        comparisonLabel: "vs previous period",
        sparkline: [12, 18, 25, 29, 34, 42, 50, 56, 62, 74],
      },
      walletBalance: {
        value: 15000,
        deltaPercent: 5,
        comparisonLabel: "vs previous 7 days",
      },
      leads: {
        value: 384,
        deltaPercent: 18,
        comparisonLabel: "vs previous period",
        bars: [32, 44, 58, 66, 78, 98],
      },
    },
    budget: {
      spent: 124000,
      total: 150000,
    },
    campaigns: [
      {
        id: "cmp_diwali",
        name: "Diwali Festive Offer",
        platform: "Facebook",
        spend: 48500,
        leads: 146,
        status: "Active",
      },
      {
        id: "cmp_store",
        name: "Store Visit Drive",
        platform: "Instagram",
        spend: 36200,
        leads: 112,
        status: "Active",
      },
      {
        id: "cmp_wa",
        name: "WhatsApp Enquiry Push",
        platform: "WhatsApp",
        spend: 24800,
        leads: 79,
        status: "Paused",
      },
      {
        id: "cmp_launch",
        name: "Product Launch Teaser",
        platform: "Instagram",
        spend: 14500,
        leads: 47,
        status: "Completed",
      },
    ],
    connections: DASHBOARD_CONNECTIONS,
  },
};
