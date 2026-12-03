"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { User, Settings, LogOut, Shield } from "lucide-react";

interface UserProfileDropdownProps {
  className?: string;
  defaultUserName?: string;
  defaultUserEmail?: string;
}

export function UserProfileDropdown({
  className = "",
  defaultUserName = "Alex",
  defaultUserEmail = "alex@example.com",
}: UserProfileDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [userName, setUserName] = useState(defaultUserName);
  const [userEmail, setUserEmail] = useState(defaultUserEmail);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const syncUser = useCallback(async () => {
    try {
      const stored = localStorage.getItem("advista_current_user");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.name) setUserName(parsed.name);
        if (parsed.email) setUserEmail(parsed.email);
        if (parsed.avatarUrl) setUserAvatar(parsed.avatarUrl);
      }
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setUserName(data.user.name || defaultUserName);
          setUserEmail(data.user.email || defaultUserEmail);
          setUserAvatar(data.user.avatarUrl || null);
          localStorage.setItem(
            "advista_current_user",
            JSON.stringify({
              id: data.user.id,
              name: data.user.name,
              firstName: data.user.firstName,
              lastName: data.user.lastName,
              email: data.user.email,
              phone: data.user.phone,
              avatarUrl: data.user.avatarUrl,
              role: data.user.role,
            })
          );
        }
      }
    } catch (e) {
      console.error("Failed to sync user session profile", e);
    }
  }, [defaultUserName, defaultUserEmail]);

  // Load user details from client session & live auth endpoint
  useEffect(() => {
    const timer = setTimeout(() => {
      void syncUser();
    }, 0);
    const handler = () => {
      void syncUser();
    };
    window.addEventListener("advista_user_updated", handler);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("advista_user_updated", handler);
    };
  }, [syncUser]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Compute initials
  const initials = useMemo(() => {
    const parts = userName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return userName.substring(0, 2).toUpperCase() || "AS";
  }, [userName]);

  // Handle Logout
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      // 1. Call backend logout API to invalidate session
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => null);

      // 2. Clear client storage
      if (typeof window !== "undefined") {
        localStorage.removeItem("advista_current_user");
        // Clear cookie client-side as well
        document.cookie = "advista_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      }

      // 3. Replace history location so browser Back cannot re-enter
      window.location.replace("/login");
    } catch {
      window.location.replace("/login");
    }
  };

  return (
    <div
      // A caller-supplied display class (e.g. "hidden lg:inline-block") must win over the default
      className={`relative text-left ${/(^|\s)(hidden|block|flex|inline-flex)(\s|$)/.test(className) ? "" : "inline-block"} ${className}`}
      ref={dropdownRef}
    >
      {/* Profile Avatar Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label="User account menu"
        className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-[#0867E8]/30 transition-all cursor-pointer focus:outline-none"
      >
        <div
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0867E8] hover:bg-[#0655C4] text-white font-bold text-xs sm:text-sm flex items-center justify-center select-none shadow-xs transition-colors overflow-hidden"
          title={`Signed in as ${userName} (${userEmail})`}
        >
          {userAvatar ? (
            <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
      </button>

      {/* Profile Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E3E8F2] rounded-[14px] shadow-[0_12px_28px_rgba(8,26,59,0.12)] z-50 py-2 animate-in fade-in zoom-in-95 origin-top-right">
          {/* Header Info */}
          <div className="px-4 py-3 border-b border-[#E3E8F2] bg-[#F5F6FC] rounded-t-[18px]">
            <p className="text-sm font-bold text-[#0B1A3E] truncate">{userName}</p>
            <p className="text-xs text-[#687184] truncate mt-0.5">{userEmail}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#E4F7EC] text-[#16865C]">
                <Shield className="w-3 h-3" />
                Client Administrator
              </span>
            </div>
          </div>

          {/* Menu Items */}
          <div className="py-1 text-xs sm:text-sm">
            <Link
              href="/settings/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-[#0B1A3E] hover:bg-[#E9F2FF] font-medium transition-colors"
            >
              <User className="w-4 h-4 text-[#0867E8]" />
              <span>My Profile</span>
            </Link>

            <Link
              href="/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-[#0B1A3E] hover:bg-[#E9F2FF] font-medium transition-colors"
            >
              <Settings className="w-4 h-4 text-[#687184]" />
              <span>Account Settings</span>
            </Link>
          </div>

          {/* Logout Section */}
          <div className="pt-1 mt-1 border-t border-[#E3E8F2]">
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#DC3545] hover:bg-[#FDEBEC] transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              <span>{isLoggingOut ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
