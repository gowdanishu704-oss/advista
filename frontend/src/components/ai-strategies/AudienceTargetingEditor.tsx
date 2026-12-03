"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, MapPin, Plus, Search, Sparkles, X } from "lucide-react";
import {
  AGE_RANGE_PRESETS,
  RADIUS_OPTIONS_KM,
  type DestinationCapability,
  type PlacementAvailability,
} from "@/lib/audienceStrategyRules";
import type {
  AudienceLocationTarget,
  AudiencePlacementKey,
  CreativeFormat,
  MetaTargetingOption,
  StrategyAudienceLeadConfig,
} from "@/lib/strategiesStore";

/** Capabilities returned by GET /api/v1/ai-strategies/[id]/audience. */
export interface AudienceCapabilitiesResponse {
  creativeFormat: CreativeFormat;
  metaApiConfigured: boolean;
  advantagePlusAudienceSupported: boolean;
  advantagePlusAudienceNote: string;
  placements: PlacementAvailability[];
  destinations: DestinationCapability[];
  pixelTracking: {
    configured: boolean;
    pixelId: string | null;
    reason?: string;
  };
}

export type AudienceConfigUpdater = (
  updater: (prev: StrategyAudienceLeadConfig) => StrategyAudienceLeadConfig
) => void;

interface LocationSearchSuggestion {
  rawText: string;
  displayName: string;
  city?: string;
  state?: string;
  region?: string;
  countryCode?: string | null;
  locationType?: string | null;
  metaTargetingKey?: string | null;
  status: "validated" | "pending_meta_validation";
}

interface InterestSearchResult {
  label: string;
  category: "interest";
  metaTargetingId: string;
  validationStatus: "validated";
}

/**
 * Location, age, gender, interest and Advantage+ audience editor.
 * Extracted from the former Audience & Lead Strategy screen so the
 * AI Smart Campaigns Advanced Settings reuse the same controls.
 */
export function AudienceTargetingEditor({
  config,
  capabilities,
  fieldErrors,
  updateConfig,
}: {
  config: StrategyAudienceLeadConfig;
  capabilities: AudienceCapabilitiesResponse | null;
  fieldErrors: Record<string, string>;
  updateConfig: AudienceConfigUpdater;
}) {
  // Location search state
  const [locationQuery, setLocationQuery] = useState("");
  const [showLocationBox, setShowLocationBox] = useState(false);
  const [isSearchingLocations, setIsSearchingLocations] = useState(false);
  const [locationResults, setLocationResults] = useState<
    LocationSearchSuggestion[]
  >([]);
  const [locationSearchNotice, setLocationSearchNotice] = useState<
    string | null
  >(null);
  const locationDropdownRef = useRef<HTMLDivElement | null>(null);

  // Age controls
  const [customAgeMode, setCustomAgeMode] = useState(
    () =>
      !AGE_RANGE_PRESETS.some(
        (p) => p.min === config.ageRange.min && p.max === config.ageRange.max
      )
  );

  // Interest search state
  const [showInterestSearch, setShowInterestSearch] = useState(false);
  const [interestQuery, setInterestQuery] = useState("");
  const [isSearchingInterests, setIsSearchingInterests] = useState(false);
  const [interestResults, setInterestResults] = useState<
    InterestSearchResult[]
  >([]);
  const [interestSearchNotice, setInterestSearchNotice] = useState<
    string | null
  >(null);

  // Outside click to close location dropdown
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (
        locationDropdownRef.current &&
        !locationDropdownRef.current.contains(e.target as Node)
      ) {
        setShowLocationBox(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // Debounced Meta location search
  useEffect(() => {
    if (!showLocationBox) return;
    const q = locationQuery.trim();
    if (q.length < 2) return;

    let active = true;
    const timer = setTimeout(() => {
      setIsSearchingLocations(true);
      setLocationSearchNotice(null);
      fetch(`/api/v1/ai-strategies/locations?q=${encodeURIComponent(q)}`, {
        cache: "no-store",
      })
        .then((r) => r.json())
        .then((json) => {
          if (!active) return;
          setLocationResults(Array.isArray(json.results) ? json.results : []);
          if (json.message) {
            setLocationSearchNotice(json.message);
          } else if (Array.isArray(json.results) && json.results.length === 0) {
            setLocationSearchNotice(`No verified Meta locations matched "${q}".`);
          }
        })
        .catch(() => {
          if (active) setLocationSearchNotice("Unable to search locations right now.");
        })
        .finally(() => {
          if (active) setIsSearchingLocations(false);
        });
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [locationQuery, showLocationBox]);

  // Debounced Meta interest search
  useEffect(() => {
    if (!showInterestSearch) return;
    const q = interestQuery.trim();
    if (q.length < 2) return;

    let active = true;
    const timer = setTimeout(() => {
      setIsSearchingInterests(true);
      setInterestSearchNotice(null);
      fetch(`/api/v1/ai-strategies/targeting?q=${encodeURIComponent(q)}`, {
        cache: "no-store",
      })
        .then((r) => r.json())
        .then((json) => {
          if (!active) return;
          setInterestResults(Array.isArray(json.results) ? json.results : []);
          if (json.message) {
            setInterestSearchNotice(json.message);
          } else if (Array.isArray(json.results) && json.results.length === 0) {
            setInterestSearchNotice(`No Meta targeting interests matched "${q}".`);
          }
        })
        .catch(() => {
          if (active) setInterestSearchNotice("Unable to query Meta interests right now.");
        })
        .finally(() => {
          if (active) setIsSearchingInterests(false);
        });
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [interestQuery, showInterestSearch]);

  const handleAddValidatedLocation = (loc: LocationSearchSuggestion) => {
    updateConfig((prev) => {
      const exists = prev.locations.some(
        (l) => l.displayName.toLowerCase() === loc.displayName.toLowerCase()
      );
      if (exists) return prev;
      const radiusSupported =
        loc.locationType !== "country" && loc.locationType !== "region";
      const nextLoc: AudienceLocationTarget = {
        id: `loc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        displayName: loc.displayName,
        city: loc.city,
        state: loc.state,
        region: loc.region,
        countryCode: loc.countryCode ?? null,
        locationType: loc.locationType ?? "city",
        radiusKm: radiusSupported ? 25 : 0,
        radiusSupported,
        metaTargetingKey: loc.metaTargetingKey ?? null,
        validationStatus:
          loc.status === "validated" && loc.metaTargetingKey
            ? "validated"
            : "pending_meta_validation",
      };
      return { ...prev, locations: [...prev.locations, nextLoc] };
    });
    setLocationQuery("");
    setLocationResults([]);
    setShowLocationBox(false);
  };

  const handleAddCustomLocation = () => {
    const clean = locationQuery.trim();
    if (clean.length < 2) return;
    handleAddValidatedLocation({
      rawText: clean,
      displayName: clean,
      locationType: "city",
      metaTargetingKey: null,
      status: "pending_meta_validation",
    });
  };

  const handleAddInterestOption = (opt: MetaTargetingOption) => {
    updateConfig((prev) => {
      const exists = prev.audienceSuggestions.some(
        (s) => s.label.toLowerCase() === opt.label.toLowerCase()
      );
      if (exists) return prev;
      return { ...prev, audienceSuggestions: [...prev.audienceSuggestions, opt] };
    });
    setInterestQuery("");
    setInterestResults([]);
  };

  const selectedAgePresetValue = useMemo(() => {
    if (customAgeMode) return "custom";
    const match = AGE_RANGE_PRESETS.find(
      (p) => p.min === config.ageRange.min && p.max === config.ageRange.max
    );
    return match ? `${match.min}-${match.max}` : "custom";
  }, [config.ageRange, customAgeMode]);

  return (
    <div className="space-y-5">
      {/* Target Locations */}
      <div className="space-y-2.5" ref={locationDropdownRef}>
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="audience-location-search"
            className="text-sm font-semibold text-[#0B1A3E]"
          >
            Target locations
          </label>
          <button
            type="button"
            onClick={() => setShowLocationBox((p) => !p)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0867E8] hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add location</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {config.locations.map((loc) => (
            <div key={loc.id} className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="w-full sm:flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] border border-[#D9E2EF] bg-white">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                  <MapPin className="w-4 h-4 text-[#0867E8] shrink-0" />
                  <span className="text-sm font-medium text-[#0B1A3E] break-words">
                    {loc.displayName}
                  </span>
                  {loc.validationStatus === "validated" ? (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#E4F7EC] text-[#16865C] text-[10px] font-semibold">
                      Verified
                    </span>
                  ) : (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#FFF4D6] text-[#B7791F] text-[10px] font-semibold">
                      Checked at launch
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig((prev) => ({
                      ...prev,
                      locations: prev.locations.filter((item) => item.id !== loc.id),
                    }))
                  }
                  aria-label={`Remove ${loc.displayName}`}
                  className="text-[#687184] hover:text-[#DC3545] p-0.5 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loc.radiusSupported ? (
                <select
                  aria-label={`Radius for ${loc.displayName}`}
                  value={loc.radiusKm}
                  onChange={(e) => {
                    const nextRadius = Number(e.target.value);
                    updateConfig((prev) => ({
                      ...prev,
                      locations: prev.locations.map((item) =>
                        item.id === loc.id ? { ...item, radiusKm: nextRadius } : item
                      ),
                    }));
                  }}
                  className="w-full sm:w-28 shrink-0 px-3 py-2 rounded-[12px] border border-[#D9E2EF] bg-white text-sm font-semibold text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
                >
                  {RADIUS_OPTIONS_KM.map((km) => (
                    <option key={km} value={km}>
                      +{km} km
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  title="Radius targeting applies only to city or local points, not entire regions or countries."
                  className="w-full sm:w-28 shrink-0 px-2.5 py-2 rounded-[12px] border border-[#E3E8F2] bg-[#F5F6FC] text-xs font-medium text-[#687184] text-center"
                >
                  No radius
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="relative">
          <div className="flex items-center gap-2 px-3 py-2 rounded-[12px] border border-[#D9E2EF] bg-[#F5F6FC]/40 focus-within:bg-white focus-within:border-[#0867E8]">
            <Search className="w-4 h-4 text-[#687184] shrink-0" />
            <input
              id="audience-location-search"
              type="text"
              value={locationQuery}
              onFocus={() => setShowLocationBox(true)}
              onChange={(e) => {
                setLocationQuery(e.target.value);
                setShowLocationBox(true);
              }}
              placeholder="Search city, state, or region to add..."
              className="flex-1 bg-transparent text-sm text-[#0B1A3E] placeholder:text-[#687184]/75 focus:outline-none"
            />
            {isSearchingLocations && (
              <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
            )}
          </div>

          {showLocationBox && locationQuery.trim().length >= 2 && (
            <div className="absolute z-20 left-0 right-0 mt-1.5 rounded-[14px] border border-[#E3E8F2] bg-white shadow-[0_14px_32px_rgba(8,26,59,0.12)] p-2 space-y-1 max-h-60 overflow-y-auto">
              {locationResults.map((item) => (
                <button
                  key={`${item.metaTargetingKey}-${item.displayName}`}
                  type="button"
                  onClick={() => handleAddValidatedLocation(item)}
                  className="w-full text-left px-3 py-2 rounded-[10px] hover:bg-[#E9F2FF]/60 flex items-center justify-between gap-2 text-sm text-[#0B1A3E]"
                >
                  <span className="font-medium truncate">{item.displayName}</span>
                  <span className="shrink-0 text-[11px] font-semibold text-[#16865C]">
                    {item.locationType || "city"}
                  </span>
                </button>
              ))}

              {locationSearchNotice && (
                <p className="px-3 py-1.5 text-xs text-[#687184]">{locationSearchNotice}</p>
              )}

              {!capabilities?.metaApiConfigured && (
                <button
                  type="button"
                  onClick={handleAddCustomLocation}
                  className="w-full text-left px-3 py-2 rounded-[10px] bg-[#F5F6FC] hover:bg-[#E9F2FF] text-xs font-semibold text-[#0867E8] flex items-center justify-between"
                >
                  <span>Add &ldquo;{locationQuery.trim()}&rdquo; (checked at launch)</span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {fieldErrors.locations && (
          <p className="text-xs text-[#DC3545]">{fieldErrors.locations}</p>
        )}
      </div>

      {/* Age Range & Gender */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="audience-age-preset"
            className="block text-sm font-semibold text-[#0B1A3E]"
          >
            Age range
          </label>
          <select
            id="audience-age-preset"
            value={selectedAgePresetValue}
            onChange={(e) => {
              const val = e.target.value;
              if (val === "custom") {
                setCustomAgeMode(true);
                return;
              }
              setCustomAgeMode(false);
              const [minStr, maxStr] = val.split("-");
              updateConfig((prev) => ({
                ...prev,
                ageRange: { min: Number(minStr), max: Number(maxStr) },
              }));
            }}
            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm font-medium text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
          >
            {AGE_RANGE_PRESETS.map((p) => (
              <option key={p.label} value={`${p.min}-${p.max}`}>
                {p.label}
              </option>
            ))}
            <option value="custom">
              Custom ({config.ageRange.min}–{config.ageRange.max})
            </option>
          </select>

          {customAgeMode && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="number"
                min={18}
                max={65}
                aria-label="Minimum age"
                value={config.ageRange.min}
                onChange={(e) =>
                  updateConfig((prev) => ({
                    ...prev,
                    ageRange: { ...prev.ageRange, min: Number(e.target.value) },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-[9px] border border-[#D9E2EF] text-sm text-[#0B1A3E]"
              />
              <span className="text-xs text-[#687184]">to</span>
              <input
                type="number"
                min={18}
                max={65}
                aria-label="Maximum age"
                value={config.ageRange.max}
                onChange={(e) =>
                  updateConfig((prev) => ({
                    ...prev,
                    ageRange: { ...prev.ageRange, max: Number(e.target.value) },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-[9px] border border-[#D9E2EF] text-sm text-[#0B1A3E]"
              />
            </div>
          )}

          {fieldErrors.ageRange && (
            <p className="text-xs text-[#DC3545]">{fieldErrors.ageRange}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="audience-gender-select"
            className="block text-sm font-semibold text-[#0B1A3E]"
          >
            Gender
          </label>
          <select
            id="audience-gender-select"
            value={config.gender}
            onChange={(e) =>
              updateConfig((prev) => ({
                ...prev,
                gender: e.target.value as "All" | "Men" | "Women",
              }))
            }
            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#D9E2EF] bg-white text-sm font-medium text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
          >
            <option value="All">All</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
          </select>
        </div>
      </div>

      {/* Audience Suggestions (Interests) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#0B1A3E]">Interests</span>
          <span className="text-[11px] text-[#687184]">
            {config.advantagePlusAudience ? "Used as hints for Meta" : "Targeted interests"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {config.audienceSuggestions.map((opt) => (
            <span
              key={opt.label}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E9F2FF] border border-[#5AA8FA]/40 text-xs font-medium text-[#0B1A3E]"
            >
              <span>{opt.label}</span>
              {opt.validationStatus !== "validated" && (
                <span
                  title="Will be matched with Meta targeting before launch"
                  className="text-[10px] font-semibold text-[#B7791F]"
                >
                  • Checked at launch
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  updateConfig((prev) => ({
                    ...prev,
                    audienceSuggestions: prev.audienceSuggestions.filter(
                      (item) => item.label !== opt.label
                    ),
                  }))
                }
                aria-label={`Remove interest ${opt.label}`}
                className="text-[#687184] hover:text-[#DC3545]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>

        {!showInterestSearch ? (
          <button
            type="button"
            onClick={() => setShowInterestSearch(true)}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline"
          >
            <Plus className="w-4 h-4" />
            <span>Add interests</span>
          </button>
        ) : (
          <div className="rounded-[12px] border border-[#D9E2EF] bg-[#F5F6FC] p-3 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={interestQuery}
                onChange={(e) => setInterestQuery(e.target.value)}
                placeholder="Search interests (e.g., Architecture, Interior Design)"
                className="flex-1 px-3 py-1.5 rounded-[9px] border border-[#D9E2EF] bg-white text-xs sm:text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8]"
              />
              {isSearchingInterests && (
                <Loader2 className="w-4 h-4 animate-spin text-[#0867E8]" />
              )}
              <button
                type="button"
                onClick={() => setShowInterestSearch(false)}
                className="px-2.5 py-1.5 rounded-[9px] border border-[#D9E2EF] bg-white text-xs font-semibold text-[#687184]"
              >
                Done
              </button>
            </div>

            {interestResults.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {interestResults.map((res) => (
                  <button
                    key={res.metaTargetingId}
                    type="button"
                    onClick={() =>
                      handleAddInterestOption({
                        label: res.label,
                        category: "interest",
                        metaTargetingId: res.metaTargetingId,
                        validationStatus: "validated",
                      })
                    }
                    className="px-2.5 py-1 rounded-full bg-white border border-[#16865C]/40 text-xs font-medium text-[#0B1A3E] hover:bg-[#E4F7EC]"
                  >
                    + {res.label}
                  </button>
                ))}
              </div>
            )}

            {interestSearchNotice && (
              <p className="text-[11px] text-[#687184]">{interestSearchNotice}</p>
            )}

            {interestQuery.trim().length >= 2 && !capabilities?.metaApiConfigured && (
              <button
                type="button"
                onClick={() =>
                  handleAddInterestOption({
                    label: interestQuery.trim(),
                    category: "interest",
                    metaTargetingId: null,
                    validationStatus: "requires_meta_api_check",
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1 rounded-[8px] bg-white border border-[#0867E8]/30 text-xs font-semibold text-[#0867E8]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add &ldquo;{interestQuery.trim()}&rdquo;</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Advantage+ Audience Toggle */}
      <div className="pt-3 border-t border-[#E3E8F2]">
        <div className="flex items-start gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={config.advantagePlusAudience}
            aria-label="Let Meta find more people (Advantage+ Audience)"
            onClick={() =>
              updateConfig((prev) => ({
                ...prev,
                advantagePlusAudience: !prev.advantagePlusAudience,
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 mt-0.5 ${
              config.advantagePlusAudience ? "bg-[#0867E8]" : "bg-[#D9E2EF]"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                config.advantagePlusAudience ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-[#0B1A3E]">
                Let Meta find more people (Advantage+ Audience)
              </span>
              <Sparkles className="w-3.5 h-3.5 text-[#0867E8]" />
            </div>
            <p className="text-xs text-[#687184] mt-0.5 leading-relaxed">
              {capabilities?.advantagePlusAudienceNote ||
                "Meta can broaden delivery beyond audience suggestions where permitted, while respecting geographic and minimum age controls."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Automatic vs manual placement editor (extracted from the former Audience & Lead Strategy screen). */
export function PlacementsEditor({
  config,
  capabilities,
  fieldErrors,
  updateConfig,
}: {
  config: StrategyAudienceLeadConfig;
  capabilities: AudienceCapabilitiesResponse | null;
  fieldErrors: Record<string, string>;
  updateConfig: AudienceConfigUpdater;
}) {
  const handleToggleManualPlacement = (key: AudiencePlacementKey) => {
    updateConfig((prev) => {
      const has = prev.manualPlacements.includes(key);
      const next = has
        ? prev.manualPlacements.filter((p) => p !== key)
        : [...prev.manualPlacements, key];
      return { ...prev, manualPlacements: next };
    });
  };

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="radio"
          name="placement-mode"
          checked={config.placementMode === "advantage_plus"}
          onChange={() =>
            updateConfig((prev) => ({ ...prev, placementMode: "advantage_plus" }))
          }
          className="mt-1 w-4 h-4 accent-[#0867E8]"
        />
        <div>
          <p className="text-sm font-bold text-[#0B1A3E]">Automatic (Recommended)</p>
          <p className="text-xs text-[#687184] mt-0.5">
            Let Meta show your ad wherever it performs best on Facebook and Instagram.
          </p>
        </div>
      </label>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="radio"
          name="placement-mode"
          checked={config.placementMode === "manual"}
          onChange={() =>
            updateConfig((prev) => ({ ...prev, placementMode: "manual" }))
          }
          className="mt-1 w-4 h-4 accent-[#0867E8]"
        />
        <div>
          <p className="text-sm font-bold text-[#0B1A3E]">Choose placements myself</p>
          <p className="text-xs text-[#687184] mt-0.5">
            Only placements that fit your{" "}
            <span className="font-semibold text-[#0B1A3E]">
              {capabilities?.creativeFormat || "Square 1:1"}
            </span>{" "}
            ad format can be selected.
          </p>
        </div>
      </label>

      <div
        className={`rounded-[14px] border border-[#E3E8F2] bg-[#F5F6FC]/55 divide-y divide-[#E3E8F2] transition-opacity ${
          config.placementMode === "advantage_plus" ? "opacity-75" : "opacity-100"
        }`}
      >
        {(capabilities?.placements || []).map((pl) => {
          const checked = config.manualPlacements.includes(pl.key);
          const isDisabled = config.placementMode !== "manual" || !pl.eligible;

          return (
            <label
              key={pl.key}
              className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm ${
                isDisabled ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:bg-white/70"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 ${
                    !pl.eligible
                      ? "border-[#D9E2EF] bg-[#E3E8F2]"
                      : checked
                        ? "border-[#0867E8] bg-[#0867E8] text-white"
                        : "border-[#D9E2EF] bg-white"
                  }`}
                >
                  {pl.eligible && checked && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
                <input
                  type="checkbox"
                  className="sr-only"
                  disabled={isDisabled}
                  checked={pl.eligible && checked}
                  onChange={() => handleToggleManualPlacement(pl.key)}
                />
                <span className="font-medium text-[#0B1A3E] truncate">{pl.label}</span>
              </div>

              {!pl.eligible && pl.reason ? (
                <span
                  className="text-[11px] font-medium text-[#B7791F] text-right shrink-0 max-w-[190px] truncate"
                  title={pl.reason}
                >
                  Requires 9:16
                </span>
              ) : !pl.connectionReady ? (
                <span className="text-[11px] text-[#687184] shrink-0">
                  Connect {pl.channel === "facebook" ? "FB" : "IG"}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>

      {fieldErrors.placements && (
        <p className="text-xs text-[#DC3545]">{fieldErrors.placements}</p>
      )}
    </div>
  );
}
