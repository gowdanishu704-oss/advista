"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { DashboardSidebar } from "./DashboardSidebar";
import { UserProfileDropdown } from "./UserProfileDropdown";

interface AppShellProps {
  children: React.ReactNode;
  className?: string;
  headerSticky?: boolean;
}

export function AppShell({ children, className = "" }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="h-screen h-[100dvh] w-full overflow-hidden flex flex-col lg:flex-row bg-[#F5F6FC] text-[#0B1A3E] font-sans">
      {/* 1. MOBILE TOPBAR (Visible only below 1024px) */}
      <header className="lg:hidden h-16 shrink-0 bg-[#0D1B40] text-white px-4 flex items-center justify-between z-30 border-b border-white/10 select-none">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-[10px] text-[#B6C7E3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/home" className="inline-flex items-center gap-2.5 hover:opacity-95 transition-opacity">
            <span className="w-8 h-8 rounded-[9px] bg-[#0867E8] flex items-center justify-center shrink-0" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                <path d="M12 4L4.5 20H8.1L9.65 16.5H14.35L15.9 20H19.5L12 4ZM10.7 13.7L12 10.4L13.3 13.7H10.7Z" fill="#FFFFFF" />
              </svg>
            </span>
            <span className="font-display text-[17px] font-bold tracking-[0.2em] text-white uppercase">
              ADVISTA
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <UserProfileDropdown />
        </div>
      </header>

      {/* 2. SHARED SIDEBAR (Desktop fixed column + Mobile slide-in drawer) */}
      <DashboardSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* 3. MAIN CONTENT SCROLL AREA (Only part that scrolls) */}
      <div className={`flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden bg-[#F5F6FC] relative ${className}`}>
        {children}
      </div>
    </div>
  );
}
