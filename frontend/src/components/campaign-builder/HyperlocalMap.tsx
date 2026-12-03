"use client";

import React, { useState, useRef } from "react";
import { MapPin, Plus, Minus, Loader2 } from "lucide-react";
import type { TargetArea } from "@/lib/geoTargeting";

interface HyperlocalMapProps {
  city: string;
  cityCenter: { lat: number; lng: number };
  areas: TargetArea[];
  radiusKm: number;
  disabled?: boolean;
  onPinDrop: (coords: { lat: number; lng: number }) => Promise<void> | void;
  isResolvingPin?: boolean;
}

const SVG_W = 600;
const SVG_H = 220;

export function HyperlocalMap({
  city,
  cityCenter,
  areas,
  radiusKm,
  disabled = false,
  onPinDrop,
  isResolvingPin = false,
}: HyperlocalMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Determine center: prioritize latest area if outside city center, else cityCenter
  const mapCenter =
    areas.length > 0
      ? {
          lat:
            areas.reduce((acc, a) => acc + a.lat, 0) / areas.length,
          lng:
            areas.reduce((acc, a) => acc + a.lng, 0) / areas.length,
        }
      : cityCenter;

  // Adjust vertical coverage so 25 km radius circles remain comfortably visible
  const baseSpanKm = Math.max(28, radiusKm * 2.6);
  const verticalSpanKm = baseSpanKm / zoomLevel;
  const horizontalSpanKm = verticalSpanKm * (SVG_W / SVG_H);

  const kmPerDegLat = 111.32;
  const kmPerDegLng = Math.max(
    18,
    111.32 * Math.cos((mapCenter.lat * Math.PI) / 180)
  );

  const projectPoint = (lat: number, lng: number) => {
    const dxKm = (lng - mapCenter.lng) * kmPerDegLng;
    const dyKm = (lat - mapCenter.lat) * kmPerDegLat;
    const x = SVG_W / 2 + (dxKm / horizontalSpanKm) * SVG_W;
    const y = SVG_H / 2 - (dyKm / verticalSpanKm) * SVG_H;
    return { x, y };
  };

  const radiusPx = (radiusKm / verticalSpanKm) * SVG_H;

  const handleMapClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || isResolvingPin || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = 0.5 - (e.clientY - rect.top) / rect.height;

    const dxKm = normX * horizontalSpanKm;
    const dyKm = normY * verticalSpanKm;

    const clickedLat = Number((mapCenter.lat + dyKm / kmPerDegLat).toFixed(6));
    const clickedLng = Number((mapCenter.lng + dxKm / kmPerDegLng).toFixed(6));

    await onPinDrop({ lat: clickedLat, lng: clickedLng });
  };

  return (
    <div className="rounded-[14px] border border-[#E3E8F2] bg-[#F5F6FC] overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#E3E8F2] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B1A3E]">
          <MapPin className="w-3.5 h-3.5 text-[#0867E8]" />
          <span>
            {city ? `Drop a pin in ${city}` : "Interactive area coverage map"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[#687184] mr-1">
            Click map to pin
          </span>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out map"
            className="w-7 h-7 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0B1A3E] flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in map"
            className="w-7 h-7 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] text-[#0B1A3E] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={
          city
            ? `Interactive map of ${city}. Click or press Enter to drop a targeting pin.`
            : "Interactive area targeting map"
        }
        onClick={handleMapClick}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled && !isResolvingPin) {
            e.preventDefault();
            void onPinDrop({
              lat: Number((mapCenter.lat + (Math.random() - 0.5) * 0.015).toFixed(6)),
              lng: Number((mapCenter.lng + (Math.random() - 0.5) * 0.015).toFixed(6)),
            });
          }
        }}
        className={`relative w-full h-48 sm:h-52 select-none overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] ${
          disabled
            ? "opacity-60 cursor-not-allowed"
            : "cursor-crosshair"
        }`}
      >
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          preserveAspectRatio="none"
          className="w-full h-full block bg-[#EEF4FC]"
          aria-hidden="true"
        >
          {/* Grid lines */}
          <defs>
            <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#DCE6F5"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width={SVG_W} height={SVG_H} fill="url(#map-grid)" />

          {/* Subtle arterial guidelines centered on city */}
          <line x1={0} y1={SVG_H / 2} x2={SVG_W} y2={SVG_H / 2} stroke="#D5E2F4" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1={SVG_W / 2} y1={0} x2={SVG_W / 2} y2={SVG_H} stroke="#D5E2F4" strokeWidth="1.5" strokeDasharray="4 4" />

          {/* City center fallback indicator when no areas pinned */}
          {areas.length === 0 && city && (
            <g transform={`translate(${SVG_W / 2}, ${SVG_H / 2})`}>
              <circle r={42} fill="#0867E8" fillOpacity={0.07} stroke="#0867E8" strokeOpacity={0.28} strokeDasharray="4 3" strokeWidth="1.2" />
              <circle r={4} fill="#0867E8" fillOpacity={0.55} />
            </g>
          )}

          {/* Area radius circles & markers */}
          {areas.map((area, idx) => {
            const { x, y } = projectPoint(area.lat, area.lng);
            const isLive = area.source === "live";
            const fillColor = isLive ? "#16865C" : "#0867E8";
            return (
              <g key={`${area.name}-${idx}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={Math.max(8, radiusPx)}
                  fill={fillColor}
                  fillOpacity={0.14}
                  stroke={fillColor}
                  strokeOpacity={0.7}
                  strokeWidth="1.75"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={5.5}
                  fill={fillColor}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </g>
            );
          })}
        </svg>

        {/* Crisp HTML labels so text never stretches on aspect ratios */}
        {areas.map((area, idx) => {
          const { x, y } = projectPoint(area.lat, area.lng);
          const leftPct = Math.max(6, Math.min(94, (x / SVG_W) * 100));
          const topPct = Math.max(10, Math.min(88, (y / SVG_H) * 100));
          const isLive = area.source === "live";
          return (
            <div
              key={`lbl-${area.name}-${idx}`}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-[145%] px-2 py-0.5 rounded-full text-[10px] font-semibold shadow-xs whitespace-nowrap pointer-events-none border ${
                isLive
                  ? "bg-[#E4F7EC] text-[#16865C] border-[#A7DFC0]"
                  : "bg-white text-[#0B1A3E] border-[#C9DCF9]"
              }`}
            >
              {isLive ? `Live · ${area.name}` : area.name}
            </div>
          );
        })}

        {isResolvingPin && (
          <div className="absolute inset-0 bg-white/55 flex items-center justify-center">
            <div className="px-3 py-1.5 rounded-full bg-white border border-[#E3E8F2] shadow-xs flex items-center gap-1.5 text-xs font-semibold text-[#0B1A3E]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0867E8]" />
              <span>Resolving pin area...</span>
            </div>
          </div>
        )}

        <div className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded bg-white/90 border border-[#E3E8F2] text-[10px] font-medium text-[#687184] pointer-events-none">
          Radius: {radiusKm} km {areas.length > 0 ? `• ${areas.length} ${areas.length === 1 ? "pin" : "pins"}` : ""}
        </div>
      </div>
    </div>
  );
}
