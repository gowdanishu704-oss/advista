"use client";

import React, { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { CampaignDetailsContent } from "../page";

export default function CampaignPerformanceRoutePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <main className="page-container flex-1 flex items-center justify-center">
            <div className="text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#0867E8] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-[#687184]">Loading campaign performance...</p>
            </div>
          </main>
        }
      >
        <CampaignDetailsContent initialTab="Performance" />
      </Suspense>
    </AppShell>
  );
}
