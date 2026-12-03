"use client";

import React from "react";
import { UserProfileDropdown } from "./UserProfileDropdown";
import { NotificationBell } from "./NotificationBell";

interface TopbarProps {
  title?: string;
  subtitle?: string;
  userName?: string;
  className?: string;
  children?: React.ReactNode;
}

export function Topbar({
  title,
  subtitle,
  userName = "Alex",
  className = "",
  children,
}: TopbarProps) {
  return (
    <header className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E3E8F2] mb-6 ${className}`}>
      {title ? (
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B1A3E]">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#687184] mt-1">
              {subtitle}
            </p>
          )}
        </div>
      ) : (
        <div />
      )}

      <div className="flex items-center gap-3 shrink-0">
        {children}
        <NotificationBell />
        <UserProfileDropdown defaultUserName={userName} />
      </div>
    </header>
  );
}
