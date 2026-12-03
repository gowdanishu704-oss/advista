import React from "react";

interface AdvistaLogoProps {
  className?: string;
  variant?: "white" | "navy" | "cream" | "plum" | "sage";
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}

export function AdvistaLogo({
  className = "",
  variant = "white",
  showSubtitle = true,
}: AdvistaLogoProps) {
  const isWhite = variant === "white" || variant === "cream";
  const textColor = isWhite ? "text-white" : "text-[#0B1A3E]";
  const fillColor = isWhite ? "#FFFFFF" : "#0867E8";
  const subtitleColor = isWhite ? "text-[#B6C7E3]" : "text-[#687184]";

  return (
    <div className={`flex flex-col select-none ${className}`}>
      <div className="flex items-center gap-2.5">
        {/* Geometric Folded/Apex A Symbol */}
        <svg
          width="26"
          height="26"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-hidden="true"
        >
          <path d="M5 28L14.5 4H19L9.5 28H5Z" fill={fillColor} />
          <path d="M27 28L17.5 4H13L22.5 28H27Z" fill={fillColor} />
        </svg>

        <span
          className={`font-bold tracking-[0.22em] text-lg uppercase leading-none ${textColor}`}
        >
          ADVISTA
        </span>
      </div>

      {showSubtitle && (
        <span
          className={`text-[9px] tracking-[0.2em] uppercase font-medium mt-1.5 pl-9 ${subtitleColor}`}
        >
          powered by <strong className="font-bold">TRIGGER10X</strong>
        </span>
      )}
    </div>
  );
}
