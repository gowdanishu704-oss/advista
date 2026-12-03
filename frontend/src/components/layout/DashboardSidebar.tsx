"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutList,
  Sparkles,
  Megaphone,
  Users,
  Wallet,
  Settings,
  X,
} from "lucide-react";

interface DashboardSidebarProps {
  className?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const navItems = [
  { label: "Home", href: "/home", icon: Home },
  { label: "Campaign Builder", href: "/campaign-builder", icon: Megaphone },
  { label: "AI Smart Campaigns", href: "/ai-strategies", icon: Sparkles, badge: "AI" },
  { label: "Campaigns", href: "/campaigns", icon: LayoutList },
  { label: "Leads", href: "/leads", icon: Users },
  { label: "Wallet", href: "/wallet", icon: Wallet },
  { label: "Settings", href: "/settings/profile", icon: Settings },
];

function NavLinks({ onItemClick }: { onItemClick?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1" aria-label="Dashboard Navigation">
      {navItems.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href === "/home" &&
            (pathname === "/" || pathname === "/dashboard" || pathname === "/app")) ||
          (item.href === "/campaign-builder" && pathname?.startsWith("/campaign-builder")) ||
          (item.href === "/ai-strategies" && pathname?.startsWith("/ai-strategies")) ||
          (item.href === "/campaigns" && pathname?.startsWith("/campaigns")) ||
          (item.href === "/leads" && pathname?.startsWith("/leads")) ||
          (item.href === "/wallet" && pathname?.startsWith("/wallet")) ||
          (item.label === "Settings" && pathname?.startsWith("/settings"));
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onItemClick}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-2.5 px-3 min-h-[42px] rounded-[10px] text-sm transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] ${
              isActive
                ? "bg-white text-[#081A3B] font-semibold shadow-xs"
                : "text-white/95 hover:bg-white/[0.07] font-medium"
            }`}
          >
            <Icon
              aria-hidden="true"
              className={`w-[19px] h-[19px] shrink-0 ${
                isActive ? "text-[#081A3B]" : "text-[#B6C7E3]"
              }`}
              strokeWidth={1.85}
            />
            <span className="flex-1 min-w-0 truncate leading-tight" title={item.label}>{item.label}</span>
            {item.badge && (
              <span className="ml-auto text-[10px] font-bold bg-[#0867E8] text-white rounded-full px-1.5 py-[3px] leading-none shrink-0">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardSidebar({
  className = "",
  mobileOpen = false,
  onCloseMobile,
}: DashboardSidebarProps) {
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted && typeof document !== "undefined" && !document.cookie.includes("advista_session")) {
        window.location.replace("/login");
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const sidebarContent = (
    <>
      {/* Brand Header */}
      <div className="shrink-0 mb-5 flex items-center justify-between">
        <Link
          href="/home"
          onClick={onCloseMobile}
          className="flex items-center gap-3 rounded-[12px] p-1 hover:opacity-95 transition-opacity"
        >
          <div
            className="w-[40px] h-[40px] rounded-[12px] bg-[#0867E8] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 4L4.5 20H8.1L9.65 16.5H14.35L15.9 20H19.5L12 4ZM10.7 13.7L12 10.4L13.3 13.7H10.7Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display text-[19px] font-bold tracking-[0.18em] text-white leading-tight uppercase">
              ADVISTA
            </div>
            <div className="text-[10px] font-semibold tracking-[0.12em] text-[#B6C7E3] uppercase leading-tight mt-0.5 whitespace-nowrap">
              POWERED BY TRIGGER10X
            </div>
          </div>
        </Link>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-[#B6C7E3] hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1">
        <Suspense
          fallback={
            <div className="space-y-1.5">
              {navItems.map((item) => (
                <div
                  key={item.href}
                  className="px-3.5 py-2.5 rounded-[12px] text-sm text-[#B6C7E3]"
                >
                  {item.label}
                </div>
              ))}
            </div>
          }
        >
          <NavLinks onItemClick={onCloseMobile} />
        </Suspense>
      </div>

      {/* Pinned Version Footer */}
      <div className="shrink-0 pt-3 mt-auto border-t border-white/12 text-[12px] text-[#B6C7E3] font-medium">
        Advista · Version 1.0
      </div>
    </>
  );

  return (
    <>
      {/* 1. DESKTOP PERMANENT FIXED SIDEBAR (272px wide, #0D1B40) */}
      <aside
        className={`hidden lg:flex w-[248px] min-[1440px]:w-[256px] shrink-0 h-[100dvh] sticky top-0 left-0 bg-[#0D1B40] flex-col justify-between px-3 min-[1440px]:px-4 pt-6 pb-5 text-white z-30 select-none overflow-y-auto no-scrollbar ${className}`}
      >
        {sidebarContent}
      </aside>

      {/* 2. MOBILE DRAWER OVERLAY (Below 1024px) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#081A3B]/65 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          <aside className="relative w-[264px] max-w-[82vw] h-[100dvh] bg-[#0D1B40] flex flex-col justify-between px-4 pt-6 pb-5 text-white shadow-2xl z-50 select-none animate-in slide-in-from-left duration-200 overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
