"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Sparkles, Megaphone, Users, Wallet, Link2 } from "lucide-react";

export interface ClientNotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "campaign" | "lead" | "wallet" | "connection" | "ai";
  targetUrl: string;
  isRead: boolean;
  createdAt: string;
}

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function NotificationTypeIcon({ type }: { type: ClientNotificationItem["type"] }) {
  switch (type) {
    case "lead":
      return <Users className="w-3.5 h-3.5 text-[#0867E8]" />;
    case "wallet":
      return <Wallet className="w-3.5 h-3.5 text-[#16865C]" />;
    case "connection":
      return <Link2 className="w-3.5 h-3.5 text-[#B7791F]" />;
    case "ai":
      return <Sparkles className="w-3.5 h-3.5 text-[#0867E8]" />;
    default:
      return <Megaphone className="w-3.5 h-3.5 text-[#0867E8]" />;
  }
}

export function NotificationBell({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ClientNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setItems(data.notifications);
        setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : data.notifications.filter((n: ClientNotificationItem) => !n.isRead).length);
      }
    } catch {
      // Ignore network poll failures cleanly
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    const onRefresh = () => {
      void fetchNotifications();
    };
    window.addEventListener("advista_notifications_updated", onRefresh);
    window.addEventListener("advista_user_updated", onRefresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("advista_notifications_updated", onRefresh);
      window.removeEventListener("advista_user_updated", onRefresh);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.notifications || []);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = async (item: ClientNotificationItem) => {
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      fetch("/api/v1/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => null);
    }
    setOpen(false);
    if (item.targetUrl) {
      router.push(item.targetUrl);
    }
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        data-testid="notification-bell-button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchNotifications();
        }}
        className="relative w-[42px] h-[42px] sm:w-[44px] sm:h-[44px] bg-white border border-[#D9E2EF] rounded-[12px] inline-flex items-center justify-center text-[#0B1A3E] hover:bg-[#E9F2FF]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2 cursor-pointer"
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0867E8] text-white text-[10px] font-bold flex items-center justify-center shadow-xs"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          data-testid="notification-dropdown"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E3E8F2] rounded-[16px] shadow-[0_12px_28px_rgba(8,26,59,0.12)] z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E3E8F2] bg-[#F5F6FC]">
            <div className="flex items-center gap-2">
              <span className="font-display text-[14px] font-bold text-[#0B1A3E]">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E9F2FF] text-[#0867E8]">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0867E8] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
              <Link
                href="/settings/notifications"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold text-[#687184] hover:text-[#0B1A3E]"
              >
                Preferences
              </Link>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#E3E8F2]">
            {items.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-[#687184]">
                No notifications yet. Activity alerts from campaigns, leads, and your wallet appear here.
              </div>
            ) : (
              items.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#F5F6FC] transition-colors cursor-pointer ${
                    item.isRead ? "bg-white" : "bg-[#E9F2FF]/35"
                  }`}
                >
                  <span className="mt-0.5 w-7 h-7 rounded-[9px] bg-[#E9F2FF] flex items-center justify-center shrink-0">
                    <NotificationTypeIcon type={item.type} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-[13px] text-[#0B1A3E] leading-snug ${item.isRead ? "font-medium" : "font-semibold"}`}>
                        {item.title}
                      </p>
                      <span className="text-[11px] text-[#687184] shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#687184] mt-0.5 line-clamp-2">
                      {item.message}
                    </p>
                  </div>
                  {!item.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#0867E8] mt-1.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
