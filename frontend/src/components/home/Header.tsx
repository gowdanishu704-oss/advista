"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Calendar, ChevronDown, Check, Settings, User, LogOut } from "lucide-react";
import { DashboardRangeKey } from "@/lib/mock-dashboard";
import { NotificationBell } from "@/components/layout/NotificationBell";

interface HeaderProps {
  greeting: string;
  userName: string;
  userInitials: string;
  userEmail?: string;
  isDemoMode?: boolean;
  dateRange: DashboardRangeKey;
  onDateRangeChange: (range: DashboardRangeKey) => void;
}

const DATE_RANGES: DashboardRangeKey[] = ["Last 30 days", "Last 7 days", "All Time"];

export function Header({
  greeting,
  userName,
  userInitials,
  userEmail = "alex@example.com",
  isDemoMode = false,
  dateRange,
  onDateRangeChange,
}: HeaderProps) {
  const [rangeOpen, setRangeOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const rangeRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (rangeRef.current && !rangeRef.current.contains(target)) setRangeOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("advista_current_user");
        document.cookie =
          "advista_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      }
      window.location.replace("/login");
    } catch {
      window.location.replace("/login");
    }
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      {/* Greeting */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-[24px] sm:text-[28px] min-[1440px]:text-[30px] font-bold leading-[1.15] tracking-[-0.02em] text-[#0B1A3E]">
            {greeting}, {userName}
          </h1>
          {isDemoMode && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide bg-[#E9F2FF] text-[#0867E8] border border-[#0867E8]/20">
              Demo Mode
            </span>
          )}
        </div>
        <p className="text-sm sm:text-[15px] text-[#687184] mt-1 leading-normal">
          {isDemoMode
            ? "Simulated local workspace for testing campaigns, leads, and wallet flows."
            : "Here's how your advertising is performing."}
        </p>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Date Range Dropdown */}
        <div className="relative" ref={rangeRef}>
          <button
            type="button"
            onClick={() => {
              setRangeOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-haspopup="listbox"
            aria-expanded={rangeOpen}
            className="h-[42px] px-3.5 bg-white border border-[#D9E2EF] rounded-[10px] text-[14px] font-medium text-[#0B1A3E] inline-flex items-center gap-2.5 hover:bg-[#E9F2FF]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2 cursor-pointer"
          >
            <Calendar
              className="w-[16px] h-[16px] text-[#687184] shrink-0"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>{dateRange}</span>
            <ChevronDown
              className="w-[16px] h-[16px] text-[#687184] shrink-0"
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>

          {rangeOpen && (
            <div
              role="listbox"
              aria-label="Select date range"
              className="absolute right-0 mt-2 w-48 bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_12px_28px_rgba(8,26,59,0.12)] py-1.5 z-30"
            >
              {DATE_RANGES.map((option) => {
                const selected = option === dateRange;
                return (
                  <button
                    key={option}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onDateRangeChange(option);
                      setRangeOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 text-left text-[14px] flex items-center justify-between hover:bg-[#F5F6FC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0867E8] ${
                      selected ? "font-semibold text-[#0867E8]" : "font-medium text-[#0B1A3E]"
                    }`}
                  >
                    <span>{option}</span>
                    {selected && (
                      <Check className="w-4 h-4 text-[#0867E8]" strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Persistent Notifications Bell */}
        <NotificationBell />

        {/* User Avatar (mobile uses the shell's top-bar account menu) */}
        <div className="relative hidden lg:block" ref={profileRef}>
          <button
            type="button"
            aria-label="Account menu"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setRangeOpen(false);
            }}
            className="w-[42px] h-[42px] rounded-full bg-[#0867E8] hover:bg-[#0655C4] text-white font-display text-[14px] font-bold inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2 cursor-pointer"
          >
            {userInitials}
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E3E8F2] rounded-[16px] shadow-[0_12px_28px_rgba(8,26,59,0.12)] py-2 z-30">
              <div className="px-4 py-2.5 border-b border-[#E3E8F2]">
                <p className="text-[14px] font-semibold text-[#0B1A3E] truncate">{userName}</p>
                <p className="text-[12px] text-[#687184] truncate">{userEmail}</p>
              </div>
              <div className="py-1">
                <Link
                  href="/settings/profile"
                  onClick={() => setProfileOpen(false)}
                  className="min-h-[44px] px-4 flex items-center gap-2.5 text-[14px] text-[#0B1A3E] hover:bg-[#F5F6FC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0867E8]"
                >
                  <User className="w-4 h-4 text-[#687184]" strokeWidth={1.8} aria-hidden="true" />
                  <span>My Profile</span>
                </Link>
                <Link
                  href="/settings/business"
                  onClick={() => setProfileOpen(false)}
                  className="min-h-[44px] px-4 flex items-center gap-2.5 text-[14px] text-[#0B1A3E] hover:bg-[#F5F6FC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0867E8]"
                >
                  <Settings
                    className="w-4 h-4 text-[#687184]"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span>Settings</span>
                </Link>
              </div>
              <div className="border-t border-[#E3E8F2] pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-[14px] text-[#DC3545] hover:bg-[#FDEBEC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0867E8]"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
