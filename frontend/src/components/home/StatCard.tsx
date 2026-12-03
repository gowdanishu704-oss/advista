import React from "react";

interface StatCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  deltaPercent: number;
  comparisonLabel?: string;
  variant?: "dark" | "light";
  sparkline?: React.ReactNode;
  bars?: React.ReactNode;
  footer?: React.ReactNode;
}

export function SparklineGraphic({ points }: { points: number[] }) {
  const width = 300;
  const height = 56;
  const paddingTop = 6;
  const paddingBottom = 4;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points.map((val, idx) => {
    const x = points.length > 1 ? (idx / (points.length - 1)) * width : width / 2;
    const y =
      height - paddingBottom - ((val - min) / span) * (height - paddingTop - paddingBottom);
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="w-full h-[40px] block mt-2.5"
      aria-hidden="true"
    >
      <path d={areaPath} fill="#5AA8FA" fillOpacity="0.18" />
      <path
        d={linePath}
        fill="none"
        stroke="#5AA8FA"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MiniBarsGraphic({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);

  return (
    <div
      className="h-[32px] w-full flex items-end gap-2 mt-2.5"
      aria-hidden="true"
    >
      {values.map((val, idx) => {
        const isLast = idx === values.length - 1;
        const heightPct = Math.max(22, Math.round((val / max) * 100));
        return (
          <div
            key={idx}
            style={{ height: `${heightPct}%` }}
            className={`flex-1 rounded-[3px] ${
              isLast ? "bg-[#0867E8]" : "bg-[#CFE0FB]"
            }`}
          />
        );
      })}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  deltaPercent,
  comparisonLabel = "vs previous 7 days",
  variant = "light",
  sparkline,
  bars,
  footer,
}: StatCardProps) {
  const isDark = variant === "dark";

  return (
    <article
      className={`home-kpi-card min-w-0 h-full rounded-[16px] p-[18px] flex flex-col ${
        isDark
          ? "bg-[#0D1B40] text-white shadow-[0_12px_28px_rgba(8,26,59,0.22)]"
          : "bg-white border border-[#E3E8F2] text-[#0B1A3E] shadow-[0_4px_16px_rgba(13,27,64,0.04)]"
      }`}
    >
      {/* Top Label + Icon Chip */}
      <div className="flex items-start justify-between gap-2">
        <span
          className={`min-w-0 text-[13px] min-[1280px]:text-[14px] font-medium leading-snug line-clamp-2 ${
            isDark ? "text-[#B6C7E3]" : "text-[#687184]"
          }`}
        >
          {label}
        </span>
        <div
          className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
            isDark ? "bg-white/[0.12] text-white" : "bg-[#E9F2FF] text-[#0867E8]"
          }`}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>

      {/* Main Number */}
      <div
        className={`metric-value font-display text-[clamp(26px,2.3vw,36px)] font-bold leading-[1.1] tracking-[-0.02em] mt-1.5 tabular-nums whitespace-nowrap ${
          isDark ? "text-white" : "text-[#0B1A3E]"
        }`}
      >
        {value}
      </div>

      {/* Optional Sparkline or Mini Bars */}
      {sparkline}
      {bars}

      {/* Trend Pill */}
      <div className="mt-2.5 flex items-center gap-x-2 gap-y-1 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 text-[13px] font-semibold px-2.5 py-1 rounded-full leading-none ${
            isDark
              ? "bg-white/[0.14] text-white"
              : "bg-[#E4F7EC] text-[#16865C]"
          }`}
        >
          <svg
            width="8"
            height="7"
            viewBox="0 0 8 7"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path d="M4 0L8 7H0L4 0Z" fill="currentColor" />
          </svg>
          <span>+{deltaPercent}%</span>
        </span>
        <span
          className={`text-[12px] min-[1280px]:text-[13px] leading-snug ${
            isDark ? "text-[#B6C7E3]" : "text-[#687184]"
          }`}
        >
          {comparisonLabel}
        </span>
      </div>

      {/* Optional Footer Slot */}
      {footer && <div className="mt-auto pt-3">{footer}</div>}
    </article>
  );
}
