import React from "react";
import { formatINR } from "@/lib/mock-dashboard";

interface BudgetCardProps {
  spent: number;
  total: number;
}

export function BudgetCard({ spent, total }: BudgetCardProps) {
  const remaining = Math.max(0, total - spent);
  const percentage =
    total > 0 ? Math.min(100, Math.round((spent / total) * 100)) : 0;

  return (
    <section
      aria-labelledby="budget-utilization-heading"
      className="min-w-0 bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between gap-4"
    >
      {/* Top Row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2
            id="budget-utilization-heading"
            className="font-display text-[18px] font-bold tracking-[-0.02em] text-[#0B1A3E]"
          >
            Budget Utilization
          </h2>
          <p className="text-[14px] text-[#687184] mt-1">
            {formatINR(spent)} of {formatINR(total)} spent
          </p>
        </div>
        <div className="font-display text-[30px] font-bold tracking-[-0.02em] text-[#0867E8] leading-none shrink-0 tabular-nums">
          {percentage}%
        </div>
      </div>

      {/* Rounded Progress Bar */}
      <div
        role="img"
        aria-label={`${percentage} percent of budget used`}
        className="w-full h-3 rounded-full bg-[#E9F2FF] overflow-hidden"
      >
        <div
          style={{ width: `${percentage}%` }}
          className="h-full rounded-full bg-[#0867E8] transition-all duration-300"
        />
      </div>

      {/* Three Small Stats */}
      <div className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <div className="text-[12px] text-[#687184] font-medium">Spent</div>
          <div className="text-[16px] font-semibold text-[#0B1A3E] mt-0.5">
            {formatINR(spent)}
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#687184] font-medium">Remaining</div>
          <div className="text-[16px] font-semibold text-[#0B1A3E] mt-0.5">
            {formatINR(remaining)}
          </div>
        </div>
        <div>
          <div className="text-[12px] text-[#687184] font-medium">Total budget</div>
          <div className="text-[16px] font-semibold text-[#0B1A3E] mt-0.5">
            {formatINR(total)}
          </div>
        </div>
      </div>
    </section>
  );
}
