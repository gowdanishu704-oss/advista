"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Briefcase,
  Link2,
  ShieldCheck,
  Bell,
  CreditCard,
} from "lucide-react";

export interface SettingsNavItem {
  name: string;
  href: string;
  icon: React.ElementType;
}

export const SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  { name: "My Profile", href: "/settings/profile", icon: User },
  { name: "Business Profile", href: "/settings/business", icon: Briefcase },
  { name: "Account Connections", href: "/settings/connections", icon: Link2 },
  { name: "Security", href: "/settings/security", icon: ShieldCheck },
  { name: "Notifications", href: "/settings/notifications", icon: Bell },
  { name: "Billing Preferences", href: "/settings/billing", icon: CreditCard },
];

interface SettingsNavProps {
  onBeforeNavigate?: (nextHref: string) => boolean;
}

export function SettingsNav({ onBeforeNavigate }: SettingsNavProps) {
  const pathname = usePathname();
  const stripRef = useRef<HTMLDivElement>(null);

  // On the horizontal (tablet/mobile) tab strip, bring the active tab into view
  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = Math.max(0, active.offsetLeft - 8);
  }, [pathname]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (onBeforeNavigate) {
      const canProceed = onBeforeNavigate(href);
      if (!canProceed) {
        e.preventDefault();
      }
    }
  };

  return (
    <nav
      aria-label="Settings"
      className="w-full min-w-0 lg:w-[216px] min-[1440px]:w-[232px] shrink-0 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-1.5 lg:p-2 shadow-[0_4px_16px_rgba(13,27,64,0.04)] lg:sticky lg:top-4"
    >
      {/* Tablet & mobile: one horizontally scrollable tab row; laptop+: vertical list */}
      <div ref={stripRef} className="relative flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible no-scrollbar">
        {SETTINGS_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href === "/settings/profile" && pathname === "/settings");

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              aria-current={isActive ? "page" : undefined}
              className={`relative shrink-0 flex items-center gap-2.5 px-3 min-h-[40px] rounded-[10px] text-sm whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-[#E9F2FF] text-[#0867E8] font-semibold"
                  : "text-[#0B1A3E] font-medium hover:bg-[#F5F6FC] hover:text-[#0867E8]"
              }`}
            >
              {isActive && (
                <span className="hidden lg:block absolute left-0 top-2 bottom-2 w-1 bg-[#0867E8] rounded-r-full" />
              )}
              <Icon
                aria-hidden="true"
                className={`w-4 h-4 shrink-0 ${isActive ? "text-[#0867E8]" : "text-[#687184]"}`}
              />
              <span className="lg:truncate">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
