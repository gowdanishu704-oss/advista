"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdvistaLogo } from "@/components/brand/AdvistaLogo";
import {
  Home,
  Megaphone,
  Sparkles,
  Users,
  BarChart3,
  CreditCard,
} from "lucide-react";

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className = "" }: SidebarProps) {
  const pathname = usePathname();

  const navItems = [
    {
      label: "Home",
      href: "/app",
      icon: Home,
      exact: true,
    },
    {
      label: "Campaigns",
      href: "/app/campaigns",
      icon: Megaphone,
      exact: true,
    },
    {
      label: "Campaign Builder",
      href: "/app/campaigns/new",
      icon: Sparkles,
      exact: false,
    },
    {
      label: "Leads",
      href: "/app/leads",
      icon: Users,
      exact: false,
    },
    {
      label: "Reports",
      href: "/app/reports",
      icon: BarChart3,
      exact: false,
    },
    {
      label: "Billing",
      href: "/app/billing",
      icon: CreditCard,
      exact: false,
    },
  ];

  const isItemActive = (href: string, exact: boolean) => {
    if (exact) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={`w-64 shrink-0 min-h-screen bg-[#F7F5EF] border-r border-[#E1E5DF] flex flex-col justify-between py-6 px-4 ${className}`}
    >
      <div>
        {/* Brand Logo */}
        <div className="px-2 mb-10 pt-1">
          <Link href="/app" className="inline-block hover:opacity-90 transition-opacity">
            <AdvistaLogo size="md" variant="sage" />
          </Link>
        </div>

        {/* Navigation list */}
        <nav className="space-y-1.5" aria-label="Main Navigation">
          {navItems.map((item) => {
            const active = isItemActive(item.href, item.exact);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3.5 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  active
                    ? "bg-[#A8BDB0]/50 text-[#293B34] font-semibold shadow-xs"
                    : "text-[#293B34]/80 hover:bg-[#EAE5DC]/60 hover:text-[#293B34]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    active ? "text-[#293B34]" : "text-[#293B34]/70"
                  }`}
                  strokeWidth={active ? 2.2 : 1.8}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer subtle brand notes */}
      <div className="px-4 py-3 bg-[#EFE9DF]/60 rounded-xl border border-[#E1E5DF]/70 text-xs text-[#293B34]/70">
        <p className="font-medium text-[#293B34]">ADVISTA Platform</p>
        <p className="text-[11px] text-[#293B34]/60 mt-0.5">Automated AI Growth</p>
      </div>
    </aside>
  );
}
