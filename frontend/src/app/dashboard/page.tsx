"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Megaphone, Wallet, Users, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Header } from "@/components/home/Header";
import {
  StatCard,
  SparklineGraphic,
  MiniBarsGraphic,
} from "@/components/home/StatCard";
import { BudgetCard } from "@/components/home/BudgetCard";
import { CreateCampaignCard } from "@/components/home/CreateCampaignCard";
import { CampaignsTable } from "@/components/home/CampaignsTable";
import { ConnectionsCard } from "@/components/home/ConnectionsCard";
import {
  DashboardData,
  DashboardRangeKey,
  formatINR,
  formatNumberIN,
} from "@/lib/mock-dashboard";

function getTimeBasedGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

interface LiveDashboardPayload extends DashboardData {
  isDemoMode?: boolean;
  leadSummary?: {
    total: number;
    new: number;
    contacted: number;
    converted: number;
    closed: number;
  };
}

const EMPTY_DASHBOARD: LiveDashboardPayload = {
  isDemoMode: false,
  user: {
    name: "User",
    firstName: "there",
    initials: "AD",
    email: "",
  },
  stats: {
    spend: { value: 0, deltaPercent: 0, comparisonLabel: "Loading campaigns..." },
    walletBalance: { value: 0, deltaPercent: 0, comparisonLabel: "Loading wallet..." },
    leads: { value: 0, deltaPercent: 0, comparisonLabel: "Loading leads..." },
  },
  budget: { spent: 0, total: 0 },
  campaigns: [],
  connections: [
    { id: "conn_fb", initials: "FB", name: "Facebook Page", color: "#1877F2", connected: false, href: "/settings/connections" },
    { id: "conn_ig", initials: "IG", name: "Instagram Pro", color: "#C7287F", connected: false, href: "/settings/connections" },
    { id: "conn_wa", initials: "WA", name: "WhatsApp Business", color: "#1E9B4B", connected: false, href: "/settings/connections" },
  ],
};

export default function DashboardPage() {
  const [dateRange, setDateRange] = useState<DashboardRangeKey>("Last 30 days");
  const [greeting, setGreeting] = useState("Good morning");
  const [dashboard, setDashboard] = useState<LiveDashboardPayload>(EMPTY_DASHBOARD);
  const [isSimulating, setIsSimulating] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (range: DashboardRangeKey) => {
    try {
      const res = await fetch(
        `/api/v1/dashboard?range=${encodeURIComponent(range)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.success) {
          setDashboard(json);
        }
      }
    } catch {
      // Keep current view cleanly
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setGreeting(getTimeBasedGreeting(new Date().getHours()));
      void fetchDashboard(dateRange);
    }, 0);

    const onRefresh = () => {
      void fetchDashboard(dateRange);
    };
    window.addEventListener("advista_user_updated", onRefresh);
    window.addEventListener("advista_notifications_updated", onRefresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("advista_user_updated", onRefresh);
      window.removeEventListener("advista_notifications_updated", onRefresh);
    };
  }, [dateRange, fetchDashboard]);

  const handleSimulateActivity = async () => {
    setIsSimulating(true);
    setDemoNotice(null);
    try {
      const res = await fetch("/api/v1/demo/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setDemoNotice(json?.error?.message || "Unable to run demo simulation.");
        return;
      }
      await fetchDashboard(dateRange);
      window.dispatchEvent(new Event("advista_notifications_updated"));
      setDemoNotice(
        `Simulated ₹${json.addedSpendRupees?.toLocaleString("en-IN")} spend and ${json.newLeads?.length || 0} lead(s) on "${json.campaign?.name}".`
      );
    } catch {
      setDemoNotice("Failed to run demo simulation.");
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <AppShell>
      <main className="page-container flex flex-col gap-5">
        <Header
          greeting={greeting}
          userName={dashboard.user.firstName}
          userInitials={dashboard.user.initials}
          userEmail={dashboard.user.email}
          isDemoMode={Boolean(dashboard.isDemoMode)}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
        />

        {dashboard.isDemoMode && (
          <div className="rounded-[16px] bg-[#E9F2FF] border border-[#0867E8]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#0B1A3E]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[#0867E8] shrink-0" />
              <span className="line-clamp-2 sm:line-clamp-none">
                {demoNotice || (
                  <>
                    <strong>Demo Mode Active:</strong> Metrics reflect your persistent demo wallet, campaigns, leads, and simulated Meta channel links.
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSimulating}
                onClick={handleSimulateActivity}
                data-testid="home-simulate-activity-btn"
                className="px-3 py-1.5 rounded-[10px] bg-[#0867E8] text-white text-[12px] font-semibold hover:bg-[#0655C4] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSimulating ? "Simulating..." : "Simulate Demo Activity"}
              </button>
              <Link
                href="/settings/business#demo-controls"
                className="px-3 py-1.5 rounded-[10px] bg-white border border-[#D9E2EF] text-[#0B1A3E] text-[12px] font-semibold hover:bg-[#F5F6FC] transition-colors"
              >
                Demo Controls
              </Link>
            </div>
          </div>
        )}

        {/* Row 1: Three Stat Cards */}
        <section aria-label="Key metrics" className="home-kpi-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 items-stretch sm:max-md:[&>*:nth-child(3)]:col-span-2">
          <StatCard
            variant="dark"
            label="Total Ad Spend"
            value={formatINR(dashboard.stats.spend.value)}
            deltaPercent={dashboard.stats.spend.deltaPercent}
            comparisonLabel={dashboard.stats.spend.comparisonLabel}
            icon={<Megaphone className="w-[18px] h-[18px]" strokeWidth={1.8} />}
            sparkline={
              dashboard.stats.spend.sparkline ? (
                <SparklineGraphic points={dashboard.stats.spend.sparkline} />
              ) : null
            }
          />

          <StatCard
            variant="light"
            label="Available Wallet Balance"
            value={formatINR(dashboard.stats.walletBalance.value)}
            deltaPercent={dashboard.stats.walletBalance.deltaPercent}
            comparisonLabel={dashboard.stats.walletBalance.comparisonLabel}
            icon={<Wallet className="w-[18px] h-[18px]" strokeWidth={1.8} />}
            footer={
              <Link
                href="/wallet"
                className="h-10 w-full border border-[#0867E8] text-[#0867E8] bg-white rounded-[10px] font-semibold text-[14px] inline-flex items-center justify-center gap-1.5 hover:bg-[#E9F2FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2"
              >
                <Plus className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span>Add funds</span>
              </Link>
            }
          />

          <StatCard
            variant="light"
            label="Leads Received"
            value={formatNumberIN(dashboard.stats.leads.value)}
            deltaPercent={dashboard.stats.leads.deltaPercent}
            comparisonLabel={dashboard.stats.leads.comparisonLabel}
            icon={<Users className="w-[18px] h-[18px]" strokeWidth={1.8} />}
            bars={
              dashboard.stats.leads.bars ? (
                <MiniBarsGraphic values={dashboard.stats.leads.bars} />
              ) : null
            }
          />
        </section>

        {/* Row 2: Budget Utilization & Create Campaign */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-4">
          <BudgetCard spent={dashboard.budget.spent} total={dashboard.budget.total} />
          <CreateCampaignCard />
        </div>

        {/* Row 3: Recent Campaigns & Account Connections */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
          <CampaignsTable campaigns={dashboard.campaigns} />
          <ConnectionsCard connections={dashboard.connections} />
        </div>
      </main>
    </AppShell>
  );
}
