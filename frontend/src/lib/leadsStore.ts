import fs from "fs";
import path from "path";

export type LeadStatus = "New" | "Contacted" | "Converted" | "Closed";
export type LeadSource = "Facebook" | "Instagram" | "Google" | "WhatsApp";
export type LeadPlatform = "Meta Ads" | "Google Ads";
export type LeadDateRange = "7d" | "30d" | "90d" | "all";

export type LeadActivityType =
  | "lead_received"
  | "lead_assigned"
  | "status_updated"
  | "note_added"
  | "lead_converted"
  | "lead_closed";

export interface LeadActivityItem {
  id: string;
  leadId?: string;
  type: LeadActivityType;
  description: string;
  timestamp: string;
  actorId?: string | null;
  actorName?: string | null;
  source?: LeadSource;
  previousStatus?: LeadStatus;
  newStatus?: LeadStatus;
  noteContent?: string;
}

export interface LeadNote {
  id: string;
  leadId: string;
  userId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface LeadRecord {
  id: string;
  leadCode: string;
  userId: string;
  isDemoSample?: boolean;
  externalLeadId: string;
  name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  campaignId: string;
  campaignName: string;
  leadFormName: string | null;
  platform: LeadPlatform;
  source: LeadSource;
  platformSubmissionStatus: "Submitted" | "Delivered" | "Synced";
  status: LeadStatus;
  statusHistory: LeadStatus[];
  assignedTo: string | null;
  receivedAt: string;
  updatedAt: string;
  notes: LeadNote[];
  activities: LeadActivityItem[];
}

interface PersistedLeadsState {
  leads: LeadRecord[];
  lastSyncedByUser: Record<string, string>;
}

export const ALLOWED_STATUS_TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  New: ["Contacted", "Converted", "Closed"],
  Contacted: ["Converted", "Closed"],
  Converted: ["Closed"],
  Closed: ["Contacted"],
};

const DEMO_USER_ID = "usr_demo_client_dev";

const SEED_LEADS: LeadRecord[] = [
  // =========================================================================
  // Isolated Demo Account Sample Leads (usr_demo_client_dev)
  // =========================================================================
  {
    id: "lead_demo_1",
    leadCode: "LEAD-1048",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_fb_1001",
    name: "Priya Sharma",
    email: "priya@example.com",
    phone: "+91 9811103210",
    location: "Bengaluru, Karnataka",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    leadFormName: "Summer Leads Form",
    platform: "Meta Ads",
    source: "Facebook",
    platformSubmissionStatus: "Submitted",
    status: "New",
    statusHistory: ["New"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-30T10:42:00Z",
    updatedAt: "2026-11-30T10:45:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_1_recv",
        type: "lead_received",
        description: "Lead received from Facebook",
        timestamp: "2026-11-30T10:42:00Z",
        source: "Facebook",
      },
      {
        id: "act_demo_1_assign",
        type: "lead_assigned",
        description: "Assigned to Demo Client",
        timestamp: "2026-11-30T10:45:00Z",
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_2",
    leadCode: "LEAD-1047",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_ig_1002",
    name: "Rahul Mehta",
    email: "rahul@example.com",
    phone: "+91 9722201082",
    location: "Mumbai, Maharashtra",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    leadFormName: "New Arrivals Inquiry Form",
    platform: "Meta Ads",
    source: "Instagram",
    platformSubmissionStatus: "Submitted",
    status: "Contacted",
    statusHistory: ["New", "Contacted"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-29T15:40:00Z",
    updatedAt: "2026-11-29T18:10:00Z",
    notes: [
      {
        id: "note_demo_1",
        leadId: "lead_demo_2",
        userId: DEMO_USER_ID,
        authorName: "Demo Client",
        content: "Called and shared catalog PDF over email. Follow up scheduled for Friday.",
        createdAt: "2026-11-29T18:10:00Z",
      },
    ],
    activities: [
      {
        id: "act_demo_2_recv",
        type: "lead_received",
        description: "Lead received from Instagram",
        timestamp: "2026-11-29T15:40:00Z",
        source: "Instagram",
      },
      {
        id: "act_demo_2_assign",
        type: "lead_assigned",
        description: "Assigned to Demo Client",
        timestamp: "2026-11-29T15:45:00Z",
        actorName: "Demo Client",
      },
      {
        id: "act_demo_2_status",
        type: "status_updated",
        description: "Status changed to Contacted",
        previousStatus: "New",
        newStatus: "Contacted",
        timestamp: "2026-11-29T17:50:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
      {
        id: "act_demo_2_note",
        type: "note_added",
        description: "Follow-up note added",
        noteContent: "Called and shared catalog PDF over email. Follow up scheduled for Friday.",
        timestamp: "2026-11-29T18:10:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_3",
    leadCode: "LEAD-1046",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_gg_1003",
    name: "Aisha Khan",
    email: "aisha@example.com",
    phone: "+91 9933306745",
    location: "New Delhi, Delhi",
    campaignId: "cmp_3",
    campaignName: "Festive Offer",
    leadFormName: "Festive Campaign Form",
    platform: "Google Ads",
    source: "Google",
    platformSubmissionStatus: "Delivered",
    status: "Converted",
    statusHistory: ["New", "Contacted", "Converted"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-28T11:20:00Z",
    updatedAt: "2026-11-29T09:05:00Z",
    notes: [
      {
        id: "note_demo_2",
        leadId: "lead_demo_3",
        userId: DEMO_USER_ID,
        authorName: "Demo Client",
        content: "Booked onboarding package after demo walkthrough.",
        createdAt: "2026-11-29T09:05:00Z",
      },
    ],
    activities: [
      {
        id: "act_demo_3_recv",
        type: "lead_received",
        description: "Lead received from Google",
        timestamp: "2026-11-28T11:20:00Z",
        source: "Google",
      },
      {
        id: "act_demo_3_status1",
        type: "status_updated",
        description: "Status changed to Contacted",
        previousStatus: "New",
        newStatus: "Contacted",
        timestamp: "2026-11-28T15:00:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
      {
        id: "act_demo_3_conv",
        type: "lead_converted",
        description: "Lead converted",
        previousStatus: "Contacted",
        newStatus: "Converted",
        timestamp: "2026-11-29T08:40:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
      {
        id: "act_demo_3_note",
        type: "note_added",
        description: "Follow-up note added",
        noteContent: "Booked onboarding package after demo walkthrough.",
        timestamp: "2026-11-29T09:05:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_4",
    leadCode: "LEAD-1045",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_fb_1004",
    name: "Arjun Rao",
    email: "arjun@example.com",
    phone: "+91 9644408890",
    location: "Hyderabad, Telangana",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    leadFormName: "Summer Leads Form",
    platform: "Meta Ads",
    source: "Facebook",
    platformSubmissionStatus: "Submitted",
    status: "New",
    statusHistory: ["New"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-28T09:05:00Z",
    updatedAt: "2026-11-28T09:05:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_4_recv",
        type: "lead_received",
        description: "Lead received from Facebook",
        timestamp: "2026-11-28T09:05:00Z",
        source: "Facebook",
      },
    ],
  },
  {
    id: "lead_demo_5",
    leadCode: "LEAD-1044",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_ig_1005",
    name: "Kavya Nair",
    email: "kavya.nair@example.com",
    phone: "+91 9845007712",
    location: "Kochi, Kerala",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    leadFormName: "New Arrivals Inquiry Form",
    platform: "Meta Ads",
    source: "Instagram",
    platformSubmissionStatus: "Submitted",
    status: "Contacted",
    statusHistory: ["New", "Contacted"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-26T14:30:00Z",
    updatedAt: "2026-11-27T11:00:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_5_recv",
        type: "lead_received",
        description: "Lead received from Instagram",
        timestamp: "2026-11-26T14:30:00Z",
        source: "Instagram",
      },
      {
        id: "act_demo_5_status",
        type: "status_updated",
        description: "Status changed to Contacted",
        previousStatus: "New",
        newStatus: "Contacted",
        timestamp: "2026-11-27T11:00:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_6",
    leadCode: "LEAD-1043",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_gg_1006",
    name: "Vikram Desai",
    email: "vikram.d@example.com",
    phone: null,
    location: "Ahmedabad, Gujarat",
    campaignId: "cmp_3",
    campaignName: "Festive Offer",
    leadFormName: "Festive Campaign Form",
    platform: "Google Ads",
    source: "Google",
    platformSubmissionStatus: "Delivered",
    status: "New",
    statusHistory: ["New"],
    assignedTo: null,
    receivedAt: "2026-11-25T16:45:00Z",
    updatedAt: "2026-11-25T16:45:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_6_recv",
        type: "lead_received",
        description: "Lead received from Google",
        timestamp: "2026-11-25T16:45:00Z",
        source: "Google",
      },
    ],
  },
  {
    id: "lead_demo_7",
    leadCode: "LEAD-1042",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_fb_1007",
    name: "Meera Iyer",
    email: null,
    phone: "+91 9880104431",
    location: "Chennai, Tamil Nadu",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    leadFormName: "Summer Leads Form",
    platform: "Meta Ads",
    source: "Facebook",
    platformSubmissionStatus: "Submitted",
    status: "Converted",
    statusHistory: ["New", "Contacted", "Converted"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-20T08:50:00Z",
    updatedAt: "2026-11-22T12:15:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_7_recv",
        type: "lead_received",
        description: "Lead received from Facebook",
        timestamp: "2026-11-20T08:50:00Z",
        source: "Facebook",
      },
      {
        id: "act_demo_7_conv",
        type: "lead_converted",
        description: "Lead converted",
        previousStatus: "Contacted",
        newStatus: "Converted",
        timestamp: "2026-11-22T12:15:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_8",
    leadCode: "LEAD-1041",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_ig_1008",
    name: "Siddharth Joshi",
    email: "siddharth@example.com",
    phone: "+91 9900203344",
    location: "Pune, Maharashtra",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    leadFormName: "New Arrivals Inquiry Form",
    platform: "Meta Ads",
    source: "Instagram",
    platformSubmissionStatus: "Submitted",
    status: "Closed",
    statusHistory: ["New", "Contacted", "Closed"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-15T13:10:00Z",
    updatedAt: "2026-11-18T10:20:00Z",
    notes: [
      {
        id: "note_demo_3",
        leadId: "lead_demo_8",
        userId: DEMO_USER_ID,
        authorName: "Demo Client",
        content: "Not looking for seasonal inventory until Q1 next year.",
        createdAt: "2026-11-18T10:20:00Z",
      },
    ],
    activities: [
      {
        id: "act_demo_8_recv",
        type: "lead_received",
        description: "Lead received from Instagram",
        timestamp: "2026-11-15T13:10:00Z",
        source: "Instagram",
      },
      {
        id: "act_demo_8_note",
        type: "note_added",
        description: "Follow-up note added",
        noteContent: "Not looking for seasonal inventory until Q1 next year.",
        timestamp: "2026-11-18T10:15:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
      {
        id: "act_demo_8_closed",
        type: "lead_closed",
        description: "Lead closed",
        previousStatus: "Contacted",
        newStatus: "Closed",
        timestamp: "2026-11-18T10:20:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_9",
    leadCode: "LEAD-1040",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_gg_1009",
    name: "Ananya Verma",
    email: "ananya.v@example.com",
    phone: "+91 9711509988",
    location: "Jaipur, Rajasthan",
    campaignId: "cmp_3",
    campaignName: "Festive Offer",
    leadFormName: "Festive Campaign Form",
    platform: "Google Ads",
    source: "Google",
    platformSubmissionStatus: "Delivered",
    status: "Contacted",
    statusHistory: ["New", "Contacted"],
    assignedTo: "Demo Client",
    receivedAt: "2026-11-10T10:00:00Z",
    updatedAt: "2026-11-12T15:30:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_9_recv",
        type: "lead_received",
        description: "Lead received from Google",
        timestamp: "2026-11-10T10:00:00Z",
        source: "Google",
      },
      {
        id: "act_demo_9_status",
        type: "status_updated",
        description: "Status changed to Contacted",
        previousStatus: "New",
        newStatus: "Contacted",
        timestamp: "2026-11-12T15:30:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },
  {
    id: "lead_demo_10",
    leadCode: "LEAD-1039",
    userId: DEMO_USER_ID,
    isDemoSample: true,
    externalLeadId: "demo_ext_fb_1010",
    name: "Rohan Kapoor",
    email: "rohan.k@example.com",
    phone: "+91 9820005521",
    location: "Chandigarh",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    leadFormName: "Summer Leads Form",
    platform: "Meta Ads",
    source: "Facebook",
    platformSubmissionStatus: "Submitted",
    status: "Converted",
    statusHistory: ["New", "Contacted", "Converted"],
    assignedTo: "Demo Client",
    receivedAt: "2026-10-18T09:15:00Z",
    updatedAt: "2026-10-20T14:00:00Z",
    notes: [],
    activities: [
      {
        id: "act_demo_10_recv",
        type: "lead_received",
        description: "Lead received from Facebook",
        timestamp: "2026-10-18T09:15:00Z",
        source: "Facebook",
      },
      {
        id: "act_demo_10_conv",
        type: "lead_converted",
        description: "Lead converted",
        previousStatus: "Contacted",
        newStatus: "Converted",
        timestamp: "2026-10-20T14:00:00Z",
        actorId: DEMO_USER_ID,
        actorName: "Demo Client",
      },
    ],
  },

  // =========================================================================
  // Client Records for usr_demo_102 (Isolated from demo sandbox & other clients)
  // =========================================================================
  {
    id: "lead_c102_1",
    leadCode: "LEAD-2011",
    userId: "usr_demo_102",
    isDemoSample: false,
    externalLeadId: "meta_lf_908112",
    name: "Neha Kulkarni",
    email: "neha.kulkarni@acmecorp.in",
    phone: "+91 9822004512",
    location: "Pune, Maharashtra",
    campaignId: "cmp_1",
    campaignName: "Summer Sale",
    leadFormName: "Summer Leads Form",
    platform: "Meta Ads",
    source: "Facebook",
    platformSubmissionStatus: "Submitted",
    status: "New",
    statusHistory: ["New"],
    assignedTo: "Alex Sharma",
    receivedAt: "2026-11-30T08:45:00Z",
    updatedAt: "2026-11-30T08:45:00Z",
    notes: [],
    activities: [
      {
        id: "act_c102_1_recv",
        type: "lead_received",
        description: "Lead received from Facebook",
        timestamp: "2026-11-30T08:45:00Z",
        source: "Facebook",
      },
    ],
  },
  {
    id: "lead_c102_2",
    leadCode: "LEAD-2010",
    userId: "usr_demo_102",
    isDemoSample: false,
    externalLeadId: "meta_lf_908113",
    name: "Devansh Malhotra",
    email: "devansh@horizonretail.in",
    phone: "+91 9818007721",
    location: "Gurugram, Haryana",
    campaignId: "cmp_2",
    campaignName: "New Arrivals",
    leadFormName: "Instagram Product Interest",
    platform: "Meta Ads",
    source: "Instagram",
    platformSubmissionStatus: "Submitted",
    status: "Contacted",
    statusHistory: ["New", "Contacted"],
    assignedTo: "Alex Sharma",
    receivedAt: "2026-11-27T12:20:00Z",
    updatedAt: "2026-11-28T09:15:00Z",
    notes: [],
    activities: [
      {
        id: "act_c102_2_recv",
        type: "lead_received",
        description: "Lead received from Instagram",
        timestamp: "2026-11-27T12:20:00Z",
        source: "Instagram",
      },
      {
        id: "act_c102_2_status",
        type: "status_updated",
        description: "Status changed to Contacted",
        previousStatus: "New",
        newStatus: "Contacted",
        timestamp: "2026-11-28T09:15:00Z",
        actorId: "usr_demo_102",
        actorName: "Alex Sharma",
      },
    ],
  },
];

const SEED_BY_ID = new Map<string, LeadRecord>(SEED_LEADS.map((s) => [s.id, s]));

function normalizeLeadRecord(lead: LeadRecord): LeadRecord {
  const seed = SEED_BY_ID.get(lead.id);
  const statusHistory: LeadStatus[] =
    Array.isArray(lead.statusHistory) && lead.statusHistory.length > 0
      ? lead.statusHistory
      : lead.status === "New"
        ? ["New"]
        : ["New", lead.status];

  let activities: LeadActivityItem[] =
    Array.isArray(lead.activities) && lead.activities.length > 0
      ? lead.activities.map((act) => {
          const matchingNote =
            act.type === "note_added" && !act.noteContent
              ? (lead.notes || []).find((n) => n.createdAt === act.timestamp)
              : undefined;
          return {
            ...act,
            leadId: act.leadId || lead.id,
            noteContent: act.noteContent || matchingNote?.content,
          };
        })
      : [
          {
            id: `act_${lead.id}_recv`,
            leadId: lead.id,
            type: "lead_received",
            description: `Lead received from ${lead.source}`,
            timestamp: lead.receivedAt,
            source: lead.source,
          },
          ...(lead.notes || []).map((n) => ({
            id: `act_note_${n.id}`,
            leadId: lead.id,
            type: "note_added" as const,
            description: "Follow-up note added",
            noteContent: n.content,
            timestamp: n.createdAt,
            actorId: n.userId,
            actorName: n.authorName,
          })),
        ];

  activities = [...activities].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  return {
    ...lead,
    leadCode: lead.leadCode || seed?.leadCode || lead.id.toUpperCase(),
    location: lead.location !== undefined ? lead.location : (seed?.location ?? null),
    leadFormName:
      lead.leadFormName !== undefined ? lead.leadFormName : (seed?.leadFormName ?? null),
    assignedTo:
      lead.assignedTo !== undefined ? lead.assignedTo : (seed?.assignedTo ?? null),
    statusHistory,
    notes: [...(lead.notes || [])],
    activities,
  };
}

function resolveStorePath(): string {
  const cwd = process.cwd();
  const inFrontend =
    fs.existsSync(path.join(cwd, "package.json")) &&
    !fs.existsSync(path.join(cwd, "frontend", "package.json"));
  return inFrontend
    ? path.join(cwd, ".advista-leads.json")
    : path.join(cwd, "frontend", ".advista-leads.json");
}

let memoryState: PersistedLeadsState | null = null;

function loadState(): PersistedLeadsState {
  if (memoryState) return memoryState;

  const storePath = resolveStorePath();
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as PersistedLeadsState;
      if (parsed && Array.isArray(parsed.leads)) {
        memoryState = {
          leads: parsed.leads.map(normalizeLeadRecord),
          lastSyncedByUser: parsed.lastSyncedByUser || {},
        };
        return memoryState;
      }
    }
  } catch {
    // Fall back to seed state
  }

  memoryState = {
    leads: SEED_LEADS.map(normalizeLeadRecord),
    lastSyncedByUser: {
      [DEMO_USER_ID]: "2026-11-30T10:45:00Z",
      usr_demo_102: "2026-11-30T10:00:00Z",
    },
  };
  saveState(memoryState);
  return memoryState;
}

function saveState(state: PersistedLeadsState): void {
  memoryState = state;
  try {
    const storePath = resolveStorePath();
    fs.writeFileSync(storePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Read-only filesystem fallback: keep in-memory state
  }
}

export function maskPhoneNumber(phone: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(\+\d{1,3}[\s-]?)?(.*)$/);
  const prefix = match?.[1] ? match[1].trim() : "";
  const restDigits = (match?.[2] || trimmed).replace(/\D/g, "");

  if (restDigits.length >= 6) {
    const firstTwo = restDigits.slice(0, 2);
    const lastFour = restDigits.slice(-4);
    return prefix ? `${prefix} ${firstTwo}****${lastFour}` : `${firstTwo}****${lastFour}`;
  }

  if (restDigits.length >= 4) {
    return `${prefix ? prefix + " " : ""}****${restDigits.slice(-2)}`;
  }

  return trimmed;
}

export interface LeadQueryOptions {
  search?: string;
  campaignId?: string;
  source?: string;
  status?: string;
  dateRange?: LeadDateRange;
  page?: number;
  pageSize?: number;
}

function isWithinDateRange(isoDate: string, range: LeadDateRange): boolean {
  if (range === "all") return true;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return true;

  const daysMap: Record<Exclude<LeadDateRange, "all">, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
  };
  const cutoff = Date.now() - daysMap[range] * 24 * 60 * 60 * 1000;
  return ts >= cutoff;
}

export function getLeadsForUser(userId: string, options: LeadQueryOptions = {}) {
  const state = loadState();
  const userLeads = state.leads
    .filter((l) => l.userId === userId)
    .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());

  const dateRange: LeadDateRange = options.dateRange || "30d";
  const scopedByDate = userLeads.filter((l) => isWithinDateRange(l.receivedAt, dateRange));

  const summary = {
    total: scopedByDate.length,
    new: scopedByDate.filter((l) => l.status === "New").length,
    contacted: scopedByDate.filter((l) => l.status === "Contacted").length,
    converted: scopedByDate.filter((l) => l.status === "Converted").length,
    closed: scopedByDate.filter((l) => l.status === "Closed").length,
  };

  let filtered = [...scopedByDate];

  if (options.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    const digitsQuery = q.replace(/\D/g, "");
    filtered = filtered.filter((l) => {
      const nameMatch = l.name.toLowerCase().includes(q);
      const emailMatch = l.email ? l.email.toLowerCase().includes(q) : false;
      const phoneMatch = l.phone
        ? l.phone.toLowerCase().includes(q) ||
          (digitsQuery.length > 0 && l.phone.replace(/\D/g, "").includes(digitsQuery))
        : false;
      return nameMatch || emailMatch || phoneMatch;
    });
  }

  if (options.campaignId && options.campaignId !== "all") {
    filtered = filtered.filter((l) => l.campaignId === options.campaignId);
  }

  if (options.source && options.source !== "all") {
    filtered = filtered.filter(
      (l) => l.source.toLowerCase() === options.source!.toLowerCase()
    );
  }

  if (options.status && options.status !== "all") {
    filtered = filtered.filter(
      (l) => l.status.toLowerCase() === options.status!.toLowerCase()
    );
  }

  const pageSize = Math.max(1, Math.min(100, options.pageSize || 4));
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const page = Math.max(1, Math.min(totalPages, options.page || 1));
  const start = (page - 1) * pageSize;
  const paged = filtered.slice(start, start + pageSize);

  const campaignMap = new Map<string, string>();
  for (const lead of userLeads) {
    if (lead.campaignId && lead.campaignName) {
      campaignMap.set(lead.campaignId, lead.campaignName);
    }
  }

  return {
    allUserLeadsCount: userLeads.length,
    filteredLeads: filtered,
    pagedLeads: paged,
    pagination: {
      page,
      pageSize,
      totalFiltered,
      totalPages,
    },
    summary,
    campaigns: Array.from(campaignMap.entries()).map(([id, name]) => ({ id, name })),
    lastSyncedAt: state.lastSyncedByUser[userId] || null,
  };
}

export function getLeadByIdForUser(userId: string, leadId: string): LeadRecord | null {
  const state = loadState();
  const lead = state.leads.find((l) => l.id === leadId && l.userId === userId);
  return lead ? normalizeLeadRecord(lead) : null;
}

export function getLeadActivityForUser(userId: string, leadId: string): {
  lead: LeadRecord;
  activitiesNewestFirst: LeadActivityItem[];
} | null {
  const lead = getLeadByIdForUser(userId, leadId);
  if (!lead) return null;

  const activitiesNewestFirst = [...lead.activities].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return { lead, activitiesNewestFirst };
}

export function isStatusTransitionAllowed(current: LeadStatus, next: LeadStatus): boolean {
  if (current === next) return false;
  return ALLOWED_STATUS_TRANSITIONS[current]?.includes(next) ?? false;
}

export function updateLeadStatusForUser(
  userId: string,
  leadId: string,
  nextStatus: LeadStatus,
  actorName?: string
): { lead: LeadRecord } | { error: string; statusCode: number } {
  const state = loadState();
  const index = state.leads.findIndex((l) => l.id === leadId && l.userId === userId);
  if (index === -1) {
    return { error: "Lead not found or access denied", statusCode: 404 };
  }

  const current = normalizeLeadRecord(state.leads[index]);
  if (!isStatusTransitionAllowed(current.status, nextStatus)) {
    return {
      error: `Cannot change lead status from ${current.status} to ${nextStatus}.`,
      statusCode: 400,
    };
  }

  const now = new Date().toISOString();
  const nextHistory = [...current.statusHistory];
  if (nextHistory[nextHistory.length - 1] !== nextStatus) {
    nextHistory.push(nextStatus);
  }

  let activityType: LeadActivityType = "status_updated";
  let description = `Status changed to ${nextStatus}`;
  if (nextStatus === "Converted") {
    activityType = "lead_converted";
    description = "Lead converted";
  } else if (nextStatus === "Closed") {
    activityType = "lead_closed";
    description = "Lead closed";
  }

  const newActivity: LeadActivityItem = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    leadId: current.id,
    type: activityType,
    description,
    previousStatus: current.status,
    newStatus: nextStatus,
    timestamp: now,
    actorId: userId,
    actorName: actorName || null,
  };

  const updated: LeadRecord = {
    ...current,
    status: nextStatus,
    statusHistory: nextHistory,
    updatedAt: now,
    activities: [...current.activities, newActivity],
  };

  const nextLeads = [...state.leads];
  nextLeads[index] = updated;
  saveState({ ...state, leads: nextLeads });
  return { lead: normalizeLeadRecord(updated) };
}

export function addLeadNoteForUser(
  userId: string,
  leadId: string,
  authorName: string,
  content: string
): { lead: LeadRecord; note: LeadNote } | null {
  const state = loadState();
  const index = state.leads.findIndex((l) => l.id === leadId && l.userId === userId);
  if (index === -1) return null;

  const current = normalizeLeadRecord(state.leads[index]);
  const now = new Date().toISOString();

  const note: LeadNote = {
    id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    leadId,
    userId,
    authorName,
    content: content.trim(),
    createdAt: now,
  };

  const noteActivity: LeadActivityItem = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    leadId: current.id,
    type: "note_added",
    description: "Follow-up note added",
    noteContent: note.content,
    timestamp: now,
    actorId: userId,
    actorName: authorName,
  };

  const updated: LeadRecord = {
    ...current,
    updatedAt: now,
    notes: [note, ...current.notes],
    activities: [...current.activities, noteActivity],
  };

  const nextLeads = [...state.leads];
  nextLeads[index] = updated;
  saveState({ ...state, leads: nextLeads });
  return { lead: normalizeLeadRecord(updated), note };
}

export function ingestLeadEvent(
  userId: string,
  payload: {
    externalLeadId: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    location?: string | null;
    campaignId: string;
    campaignName: string;
    leadFormName?: string | null;
    platform: LeadPlatform;
    source: LeadSource;
    receivedAt?: string;
    isDemoSample?: boolean;
  }
): { lead: LeadRecord; duplicate: boolean } {
  const state = loadState();
  const existing = state.leads.find(
    (l) => l.userId === userId && l.externalLeadId === payload.externalLeadId
  );

  if (existing) {
    return { lead: normalizeLeadRecord(existing), duplicate: true };
  }

  const now = payload.receivedAt || new Date().toISOString();
  const numericSuffix = Math.floor(3000 + Math.random() * 6999);
  const newLead: LeadRecord = {
    id: `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    leadCode: `LEAD-${numericSuffix}`,
    userId,
    isDemoSample: payload.isDemoSample ?? userId === DEMO_USER_ID,
    externalLeadId: payload.externalLeadId,
    name: payload.name.trim(),
    email: payload.email ? payload.email.trim() : null,
    phone: payload.phone ? payload.phone.trim() : null,
    location: payload.location ? payload.location.trim() : null,
    campaignId: payload.campaignId,
    campaignName: payload.campaignName,
    leadFormName: payload.leadFormName ? payload.leadFormName.trim() : null,
    platform: payload.platform,
    source: payload.source,
    platformSubmissionStatus: "Submitted",
    status: "New",
    statusHistory: ["New"],
    assignedTo: null,
    receivedAt: now,
    updatedAt: now,
    notes: [],
    activities: [
      {
        id: `act_${Date.now()}_recv`,
        type: "lead_received",
        description: `Lead received from ${payload.source}`,
        timestamp: now,
        source: payload.source,
      },
    ],
  };

  saveState({
    ...state,
    leads: [newLead, ...state.leads],
  });

  return { lead: newLead, duplicate: false };
}

export function recordLeadSyncAttempt(userId: string): string {
  const state = loadState();
  const timestamp = new Date().toISOString();
  saveState({
    ...state,
    lastSyncedByUser: {
      ...state.lastSyncedByUser,
      [userId]: timestamp,
    },
  });
  return timestamp;
}

export function isDemoAccountUser(userId: string, email?: string): boolean {
  return userId === DEMO_USER_ID || email?.toLowerCase() === "demo@advista.com";
}

export function resetLeadsForUser(userId: string): void {
  const state = loadState();
  const otherLeads = state.leads.filter((l) => l.userId !== userId);
  const seededUserLeads = SEED_LEADS.filter((l) => l.userId === userId).map((l) =>
    normalizeLeadRecord(l)
  );
  saveState({
    ...state,
    leads: [...seededUserLeads, ...otherLeads],
  });
}
