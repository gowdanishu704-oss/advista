"use client";

import React, { useMemo, useState } from "react";
import type {
  PerformanceTrendPoint,
  TrendMetricKey,
} from "@/lib/performanceAdvisorService";

interface PerformanceTrendChartProps {
  series: PerformanceTrendPoint[];
  reportingLabel: string;
}

const METRIC_OPTIONS: Array<{ key: TrendMetricKey; label: string }> = [
  { key: "leads", label: "Leads" },
  { key: "reach", label: "Reach" },
  { key: "impressions", label: "Impressions" },
  { key: "clicks", label: "Clicks" },
  { key: "ctr", label: "CTR" },
  { key: "engagement", label: "Engagement" },
  { key: "cpl", label: "Cost per Lead" },
  { key: "spend", label: "Advertising Spend" },
];

function formatMetricValue(metric: TrendMetricKey, value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  if (metric === "spend" || metric === "cpl") {
    return `₹${Math.round(value).toLocaleString("en-IN")}`;
  }
  if (metric === "ctr") {
    return `${value.toFixed(2)}%`;
  }
  return Math.round(value).toLocaleString("en-IN");
}

function formatAxisTick(metric: TrendMetricKey, value: number): string {
  if (metric === "ctr") return `${value.toFixed(1)}%`;
  if (metric === "spend" || metric === "cpl") {
    return value >= 1000
      ? `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
      : `₹${Math.round(value)}`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }
  return String(Math.round(value));
}

export function PerformanceTrendChart({
  series,
  reportingLabel,
}: PerformanceTrendChartProps) {
  const [metric, setMetric] = useState<TrendMetricKey>("leads");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    const svgW = 540;
    const svgH = 220;
    const padLeft = 46;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 34;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    const values = series.map((pt) => {
      const v = pt[metric];
      return typeof v === "number" && Number.isFinite(v) ? v : 0;
    });
    const maxRaw = values.length > 0 ? Math.max(...values) : 0;
    const maxVal = maxRaw > 0 ? maxRaw * 1.15 : 10;

    const coords = series.map((pt, idx) => {
      const val = values[idx];
      const x =
        series.length <= 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (series.length - 1)) * plotW;
      const y = padTop + plotH - (val / maxVal) * plotH;
      return {
        x,
        y,
        val,
        rawVal: pt[metric],
        dateLabel: pt.dateLabel,
        date: pt.date,
      };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(" ");

    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
            padTop + plotH
          ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(
            1
          )} Z`
        : "";

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padTop + plotH - t * plotH,
      value: maxVal * t,
    }));

    return {
      svgW,
      svgH,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      coords,
      linePath,
      areaPath,
      ticks,
    };
  }, [series, metric]);

  const activePoint =
    hoverIdx !== null && chartGeometry.coords[hoverIdx]
      ? chartGeometry.coords[hoverIdx]
      : null;

  return (
    <section className="bg-white border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1A3E]">
            Performance Trend
          </h2>
          <p className="text-[11px] text-[#687184] mt-0.5">
            Daily trend • {reportingLabel}
          </p>
        </div>

        <select
          aria-label="Select performance trend metric"
          value={metric}
          onChange={(e) => {
            setMetric(e.target.value as TrendMetricKey);
            setHoverIdx(null);
          }}
          className="px-3 py-1.5 rounded-[10px] border border-[#D9E2EF] bg-white text-xs sm:text-sm font-semibold text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
        >
          {METRIC_OPTIONS.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {series.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[#D9E2EF] bg-[#F5F6FC] p-8 text-center space-y-1.5">
          <p className="text-sm font-semibold text-[#0B1A3E]">
            No trend data available yet
          </p>
          <p className="text-xs text-[#687184]">
            Daily performance points will render once Meta begins delivering impressions for this campaign.
          </p>
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${chartGeometry.svgW} ${chartGeometry.svgH}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label={`Performance trend chart for ${metric}`}
          >
            <defs>
              <linearGradient
                id="advistaTrendGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#0867E8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#0867E8" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines + Y Labels */}
            {chartGeometry.ticks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={chartGeometry.padLeft}
                  y1={tick.y}
                  x2={chartGeometry.svgW - chartGeometry.padRight}
                  y2={tick.y}
                  stroke="#E3E8F2"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? undefined : "3 3"}
                />
                <text
                  x={chartGeometry.padLeft - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fill="#687184"
                  fontSize="11"
                >
                  {formatAxisTick(metric, tick.value)}
                </text>
              </g>
            ))}

            {/* Area & Line */}
            {chartGeometry.areaPath && (
              <path d={chartGeometry.areaPath} fill="url(#advistaTrendGradient)" />
            )}
            {chartGeometry.linePath && (
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#0867E8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Hover vertical guide */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={chartGeometry.padTop}
                x2={activePoint.x}
                y2={chartGeometry.padTop + chartGeometry.plotH}
                stroke="#5AA8FA"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}

            {/* Interactive Dots + X-axis Dates */}
            {chartGeometry.coords.map((pt, idx) => {
              const step = Math.max(1, Math.floor(chartGeometry.coords.length / 4));
              const showXLabel =
                idx === 0 ||
                idx === chartGeometry.coords.length - 1 ||
                (idx % step === 0 && chartGeometry.coords.length - 1 - idx >= 2);
              const isHovered = hoverIdx === idx;
              return (
                <g key={pt.date + idx}>
                  {showXLabel && (
                    <text
                      x={pt.x}
                      y={chartGeometry.svgH - 8}
                      textAnchor="middle"
                      fill="#687184"
                      fontSize="11"
                    >
                      {pt.dateLabel}
                    </text>
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 5.5 : 3.5}
                    fill={isHovered ? "#0867E8" : "#FFFFFF"}
                    stroke="#0867E8"
                    strokeWidth="2"
                  />
                  {/* Larger invisible hit target for easy hover/tap */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={14}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                    onClick={() => setHoverIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>

          {activePoint && (
            <div className="mt-2 rounded-[10px] border border-[#E3E8F2] bg-[#F5F6FC] px-3 py-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0B1A3E]">
                {activePoint.dateLabel} ({activePoint.date})
              </span>
              <span className="font-bold text-[#0867E8]">
                {METRIC_OPTIONS.find((m) => m.key === metric)?.label}:{" "}
                {formatMetricValue(metric, activePoint.rawVal)}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
