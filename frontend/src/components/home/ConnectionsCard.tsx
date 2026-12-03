import React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { DashboardConnection } from "@/lib/mock-dashboard";

interface ConnectionsCardProps {
  connections: DashboardConnection[];
}

export function ConnectionsCard({ connections }: ConnectionsCardProps) {
  return (
    <section
      aria-labelledby="account-connections-heading"
      className="min-w-0 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col"
    >
      <h2
        id="account-connections-heading"
        className="font-display text-[18px] font-bold tracking-[-0.02em] text-[#0B1A3E] mb-3"
      >
        Account Connections
      </h2>

      <div className="divide-y divide-[#E3E8F2]">
        {connections.map((conn) => (
          <div
            key={conn.id}
            className="py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[12px] font-bold text-white shrink-0"
                style={{ backgroundColor: conn.color }}
                aria-hidden="true"
              >
                {conn.initials}
              </div>
              <span className="text-[14px] font-semibold text-[#0B1A3E] truncate">
                {conn.name}
              </span>
            </div>

            {conn.connected ? (
              <span className="bg-[#E4F7EC] text-[#16865C] text-[12px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 shrink-0 leading-none">
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>Connected</span>
              </span>
            ) : (
              <Link
                href={conn.href}
                className="h-9 inline-flex items-center justify-center px-4 rounded-full border border-[#0867E8] text-[#0867E8] text-[13px] font-semibold hover:bg-[#E9F2FF] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] focus-visible:ring-offset-2"
              >
                Connect
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
