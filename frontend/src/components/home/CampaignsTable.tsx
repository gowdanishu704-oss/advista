import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  DashboardCampaign,
  CampaignPlatform,
  CampaignStatus,
  formatINR,
  formatNumberIN,
} from "@/lib/mock-dashboard";

interface CampaignsTableProps {
  campaigns: DashboardCampaign[];
}

const PLATFORM_DOT_COLOR: Record<CampaignPlatform, string> = {
  Facebook: "#1877F2",
  Instagram: "#C7287F",
  WhatsApp: "#1E9B4B",
  Google: "#EA4335",
  "Meta Ads": "#1877F2",
  "Google Ads": "#EA4335",
  "Meta + Google": "#0867E8",
};

const STATUS_BADGE_CLASS: Record<CampaignStatus, string> = {
  Active: "bg-[#E4F7EC] text-[#16865C]",
  Paused: "bg-[#FFF4D6] text-[#B7791F]",
  Completed: "bg-[#E9F2FF] text-[#687184]",
  "Under Review": "bg-[#E9F2FF] text-[#0867E8]",
};

export function CampaignsTable({ campaigns }: CampaignsTableProps) {
  return (
    <section
      aria-labelledby="recent-campaigns-heading"
      className="min-w-0 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col gap-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="recent-campaigns-heading"
          className="font-display text-[18px] font-bold tracking-[-0.02em] text-[#0B1A3E]"
        >
          Recent Campaigns
        </h2>

        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0867E8] hover:opacity-90 transition-opacity rounded-[8px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2"
        >
          <span>View all campaigns</span>
          <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>

      {/* Horizontally Scrollable Table Inside Card */}
      <div className="overflow-x-auto -mx-1 px-1">
        <div className="min-w-[520px]" role="table" aria-label="Recent Campaigns">
          {/* Table Header */}
          <div
            role="row"
            className="grid grid-cols-[2.2fr_1.3fr_1fr_0.7fr_1.2fr] gap-[12px] items-center bg-[#F5F6FC] rounded-[10px] px-[12px] py-[10px] text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[#687184]"
          >
            <div role="columnheader">Campaign</div>
            <div role="columnheader">Platform</div>
            <div role="columnheader">Spend</div>
            <div role="columnheader">Leads</div>
            <div role="columnheader">Status</div>
          </div>

          {/* Table Rows */}
          <div>
            {campaigns.length === 0 ? (
              <div className="px-[12px] py-8 text-center text-[13px] text-[#687184]">
                No campaigns found yet. Create your first campaign to get started.
              </div>
            ) : (
              campaigns.map((campaign) => (
                <Link
                  key={campaign.id}
                  href={`/campaigns/${campaign.id}`}
                  role="row"
                  className="grid grid-cols-[2.2fr_1.3fr_1fr_0.7fr_1.2fr] gap-[12px] items-center px-[12px] py-3 border-b border-[#E3E8F2] last:border-b-0 text-[14px] text-[#0B1A3E] hover:bg-[#F5F6FC] transition-colors"
                >
                  <div role="cell" className="font-semibold truncate hover:text-[#0867E8]">
                    {campaign.name}
                  </div>

                  <div role="cell" className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-[8px] h-[8px] rounded-full shrink-0"
                      style={{
                        backgroundColor: PLATFORM_DOT_COLOR[campaign.platform] || "#0867E8",
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{campaign.platform}</span>
                  </div>

                  <div role="cell" className="tabular-nums">
                    {formatINR(campaign.spend)}
                  </div>

                  <div role="cell" className="tabular-nums">
                    {formatNumberIN(campaign.leads)}
                  </div>

                  <div role="cell">
                    <span
                      className={`inline-flex items-center justify-center text-[12px] font-semibold px-[10px] py-[4px] rounded-full leading-none whitespace-nowrap ${
                        STATUS_BADGE_CLASS[campaign.status] || "bg-[#E9F2FF] text-[#0867E8]"
                      }`}
                    >
                      {campaign.status}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
