"use client";

import React from "react";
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
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/home", icon: Home },
  { label: "Campaign Builder", href: "/campaign-builder", icon: Megaphone },
  { label: "AI Smart Campaigns", href: "/ai-strategies", icon: Sparkles, badge: "AI" },
  { label: "Campaigns", href: "/campaigns", icon: LayoutList },
  { label: "Leads", href: "/leads", icon: Users },
  { label: "Wallet", href: "/wallet", icon: Wallet },
  { label: "Settings", href: "/settings/profile", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full min-[824px]:w-[272px] min-[824px]:shrink-0 min-[824px]:h-full bg-[#0D1B40] px-[18px] pt-[28px] pb-[24px] flex flex-col gap-[28px] select-none">
      {/* Brand Logo Row */}
      <Link
        href="/home"
        className="shrink-0 flex items-center gap-3 rounded-[12px] p-1 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D1B40]"
      >
        <div
          className="w-[40px] h-[40px] rounded-[12px] bg-[#0867E8] flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M12 4L4.5 20H8.1L9.65 16.5H14.35L15.9 20H19.5L12 4ZM10.7 13.7L12 10.4L13.3 13.7H10.7Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>

        <div className="min-w-0">
          <div className="font-display text-[20px] font-bold tracking-[0.2em] text-white leading-tight uppercase">
            ADVISTA
          </div>
          <div className="text-[10px] font-semibold tracking-[0.14em] text-[#B6C7E3] uppercase leading-tight mt-0.5">
            POWERED BY TRIGGER10X
          </div>
        </div>
      </Link>

      {/* Primary Navigation */}
      <nav
        aria-label="Main"
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col gap-[6px]"
      >
        {NAV_ITEMS.map((item) => {
          const isHome =
            item.href === "/home" &&
            (pathname === "/home" || pathname === "/dashboard" || pathname === "/");
          const isBuilder =
            item.href === "/campaign-builder" && pathname?.startsWith("/campaign-builder");
          const isStrategies =
            item.href === "/ai-strategies" && pathname?.startsWith("/ai-strategies");
          const isCampaigns =
            item.href === "/campaigns" && pathname?.startsWith("/campaigns");
          const isLeads =
            item.href === "/leads" && pathname?.startsWith("/leads");
          const isWallet =
            item.href === "/wallet" && pathname?.startsWith("/wallet");
          const isSettings =
            item.label === "Settings" && pathname?.startsWith("/settings");
          const isActive =
            isHome ||
            isBuilder ||
            isStrategies ||
            isCampaigns ||
            isLeads ||
            isWallet ||
            isSettings ||
            pathname === item.href;

          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-[12px] px-[14px] py-[12px] min-h-[44px] rounded-[12px] text-[15px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D1B40] ${
                isActive
                  ? "bg-white text-[#081A3B] font-semibold"
                  : "text-white/95 hover:bg-white/[0.07] font-medium"
              }`}
            >
              <Icon
                className={`w-[20px] h-[20px] shrink-0 ${isActive ? "text-[#081A3B]" : "text-[#B6C7E3]"}`}
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <span className="flex-1 leading-[1.25]">{item.label}</span>
              {item.badge && (
                <span className="ml-auto text-[10px] font-bold bg-[#0867E8] text-white rounded-full px-[8px] py-[3px] leading-none shrink-0">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Pinned Version Footer */}
      <div className="shrink-0 mt-auto border-t border-white/12 pt-[16px] text-[12px] text-[#B6C7E3]">
        Advista · Version 1.0
      </div>
    </aside>
  );
}
