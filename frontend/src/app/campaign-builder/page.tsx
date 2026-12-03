"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { useLocations } from "@/lib/useLocations";
import { HyperlocalMap } from "@/components/campaign-builder/HyperlocalMap";
import {
  AiCreativeGenerator,
  CreativeMedia,
  isVideoCreative,
  useBuilderCreativeDraft,
} from "@/components/campaign-builder/AiCreativeGenerator";
import {
  ALLOWED_RADIUS_KM,
  DEFAULT_RADIUS_KM,
  MAX_TARGET_AREAS,
  TargetArea,
  resolveCountryIso,
} from "@/lib/geoTargeting";
import {
  Check,
  Edit2,
  Image as ImageIcon,
  Share2,
  ThumbsUp,
  MessageCircle,
  Megaphone,
  Target,
  Users,
  Coins,
  Calendar as CalendarIcon,
  Upload,
  FileText,
  MapPin,
  Search,
  LocateFixed,
  Loader2,
  AlertCircle,
} from "lucide-react";

function FacebookIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function InstagramIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

export default function CampaignBuilderPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [saveDraftToast, setSaveDraftToast] = useState(false);

  // STEP 1: Platform & Goal
  const [platform, setPlatform] = useState<"Meta Ads" | "Google Ads" | "Both Platforms">("Both Platforms");
  const [objective, setObjective] = useState<string>("Generate Leads");

  // STEP 2: Target Audience
  const [country, setCountry] = useState("India");
  const [stateRegion, setStateRegion] = useState("Karnataka");
  const [city, setCity] = useState("Bengaluru");
  const {
    countries: availableCountries,
    states: availableStates,
    cities: availableCities,
    isLoadingStates,
    isLoadingCities,
    selectCountry,
    selectState,
  } = useLocations({ country, state: stateRegion });
  const [ageMin, setAgeMin] = useState("25");
  const [ageMax, setAgeMax] = useState("55");
  const [gender, setGender] = useState<"All" | "Male" | "Female">("All");
  const [interests, setInterests] = useState<string[]>(["Business", "Technology", "Marketing"]);
  const [newInterest, setNewInterest] = useState("");
  const [googleKeywords, setGoogleKeywords] = useState(
    "digital marketing services, business growth, marketing automation, lead generation"
  );

  // STEP 2: Hyper-local Meta Area Targeting & Live Location
  const [targetAreas, setTargetAreas] = useState<TargetArea[]>([]);
  const [targetRadiusKm, setTargetRadiusKm] = useState<number>(DEFAULT_RADIUS_KM);
  const [areaQuery, setAreaQuery] = useState("");
  const [areaSuggestions, setAreaSuggestions] = useState<TargetArea[]>([]);
  const [isSearchingAreas, setIsSearchingAreas] = useState(false);
  const [showAreaDropdown, setShowAreaDropdown] = useState(false);
  const [highlightedSuggestionIdx, setHighlightedSuggestionIdx] = useState(-1);
  const [cityCenter, setCityCenter] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946,
  });
  const [showDropPinMap, setShowDropPinMap] = useState(true);
  const [isResolvingPin, setIsResolvingPin] = useState(false);
  const [isLocatingUser, setIsLocatingUser] = useState(false);
  const [areaNotice, setAreaNotice] = useState<string | null>(null);
  const [liveLocationError, setLiveLocationError] = useState<string | null>(null);
  const [liveLocationWarning, setLiveLocationWarning] = useState<string | null>(null);
  const areaSearchWrapperRef = useRef<HTMLDivElement>(null);

  // STEP 3: Budget & Dates
  const [campaignName, setCampaignName] = useState("November Lead Campaign");
  const [totalBudget, setTotalBudget] = useState(10000);
  const [metaAllocation, setMetaAllocation] = useState(6000);
  const [googleAllocation, setGoogleAllocation] = useState(4000);
  const [startDate, setStartDate] = useState("05 Dec 2026");
  const [endDate, setEndDate] = useState("19 Dec 2026");
  const [budgetType, setBudgetType] = useState<"Daily" | "Lifetime">("Lifetime");
  const [availableWalletBalance, setAvailableWalletBalance] = useState(15000);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // STEP 4: AI Generate
  const [brandName, setBrandName] = useState("ADVISTA Demo");
  const [productService, setProductService] = useState("Digital marketing services");
  const [sellingPoints, setSellingPoints] = useState(
    "Grow your brand with data-driven campaigns.\nGet more leads and measurable results."
  );
  const [tone, setTone] = useState("Professional");
  const [callToAction, setCallToAction] = useState("Learn More");
  const [destinationUrl, setDestinationUrl] = useState("https://example.com");

  // AI creative generation & persisted creative selection (server-side draft)
  const creativeDraft = useBuilderCreativeDraft();
  const selectedCreative = creativeDraft.selectedCreative;
  const {
    importFromStrategy: importStrategyCreative,
    reset: resetCreativeDraft,
    upload: uploadCreativeToDraft,
  } = creativeDraft;
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [creativeStepError, setCreativeStepError] = useState<string | null>(null);

  // STEP 5: Creative Preview & Custom Uploads
  const [placement, setPlacement] = useState<"Facebook Feed" | "Instagram Feed" | "Stories">("Facebook Feed");
  const [facebookPage, setFacebookPage] = useState("ADVISTA Business");
  const [instagramAccount, setInstagramAccount] = useState("@advista");

  // Custom Creative Upload State (uploads are stored in the server-side draft)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadState, setUploadState] = useState<{
    isUploading: boolean;
    name: string;
    error?: string;
  } | null>(null);

  // STEP 6: Review & Submit
  const [reviewedChecked, setReviewedChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Synchronize budget allocations when totalBudget changes
  const handleTotalBudgetChange = (newTotal: number) => {
    setTotalBudget(newTotal);
    if (platform === "Both Platforms") {
      const meta = Math.round(newTotal * 0.6);
      setMetaAllocation(meta);
      setGoogleAllocation(newTotal - meta);
    } else if (platform === "Meta Ads") {
      setMetaAllocation(newTotal);
      setGoogleAllocation(0);
    } else {
      setMetaAllocation(0);
      setGoogleAllocation(newTotal);
    }
  };

  // Add / Remove interest
  const handleAddInterest = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && newInterest.trim()) {
      e.preventDefault();
      if (!interests.includes(newInterest.trim())) {
        setInterests([...interests, newInterest.trim()]);
      }
      setNewInterest("");
    }
  };

  const handleRemoveInterest = (tag: string) => {
    setInterests(interests.filter((i) => i !== tag));
  };

  // Hyper-local targeting helpers
  const isMetaTargeted = platform === "Meta Ads" || platform === "Both Platforms";

  const resetAreasForLocationChange = () => {
    setTargetAreas([]);
    setAreaQuery("");
    setAreaSuggestions([]);
    setShowAreaDropdown(false);
    setAreaNotice(null);
    setLiveLocationWarning(null);
  };

  const addTargetArea = (candidate: TargetArea) => {
    setAreaNotice(null);
    const trimmedName = candidate.name.trim();
    if (!trimmedName) return;

    setTargetAreas((prev) => {
      const duplicate = prev.some(
        (existing) =>
          (candidate.placeId && existing.placeId && existing.placeId === candidate.placeId) ||
          (existing.name.toLowerCase() === trimmedName.toLowerCase() &&
            existing.source === candidate.source)
      );
      if (duplicate) {
        setAreaNotice(`"${trimmedName}" is already selected.`);
        return prev;
      }
      if (prev.length >= MAX_TARGET_AREAS) {
        setAreaNotice(`Maximum of ${MAX_TARGET_AREAS} areas reached. Remove one to add another.`);
        return prev;
      }
      return [...prev, { ...candidate, name: trimmedName }];
    });
    setAreaQuery("");
    setShowAreaDropdown(false);
    setHighlightedSuggestionIdx(-1);
  };

  const handleRemoveArea = (indexToRemove: number) => {
    setTargetAreas((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setAreaNotice(null);
  };

  const handlePinDrop = async ({ lat, lng }: { lat: number; lng: number }) => {
    if (!city.trim()) return;
    setIsResolvingPin(true);
    setAreaNotice(null);
    try {
      const params = new URLSearchParams({
        mode: "reverse",
        lat: String(lat),
        lng: String(lng),
        country,
        state: stateRegion,
        city,
      });
      const res = await fetch(`/api/v1/locations/areas?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success && json.location) {
        addTargetArea({
          name: json.location.locality || json.location.name,
          placeId: json.location.placeId,
          lat: json.location.lat,
          lng: json.location.lng,
          source: "pin",
        });
      } else {
        setAreaNotice("Unable to resolve dropped pin location. Try searching for an area.");
      }
    } catch {
      setAreaNotice("Network error resolving pinned location.");
    } finally {
      setIsResolvingPin(false);
    }
  };

  const handleUseLiveLocation = () => {
    setLiveLocationError(null);
    setLiveLocationWarning(null);
    setAreaNotice(null);

    const isSecure =
      typeof window !== "undefined" &&
      (window.isSecureContext ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");

    if (
      typeof navigator === "undefined" ||
      !("geolocation" in navigator) ||
      !isSecure
    ) {
      setLiveLocationError("Location access blocked. Search for an area instead.");
      return;
    }

    setIsLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const params = new URLSearchParams({
            mode: "reverse",
            lat: String(latitude),
            lng: String(longitude),
            country,
            state: stateRegion,
            city,
          });
          const res = await fetch(`/api/v1/locations/areas?${params.toString()}`);
          const json = await res.json().catch(() => ({}));

          if (!res.ok || !json?.success || !json.location) {
            setLiveLocationError("Location access blocked. Search for an area instead.");
            return;
          }

          const loc = json.location as {
            locality: string;
            city: string;
            state: string;
            countryName: string;
            lat: number;
            lng: number;
            outsideSelectedCity?: boolean;
          };

          const hasEmptyDropdowns = !country.trim() || !stateRegion.trim() || !city.trim();
          if (hasEmptyDropdowns) {
            if (!country.trim() && loc.countryName) setCountry(loc.countryName);
            if (!stateRegion.trim() && loc.state) setStateRegion(loc.state);
            if (!city.trim() && loc.city) setCity(loc.city);
          } else if (loc.outsideSelectedCity) {
            setLiveLocationWarning(
              `Your live location (${loc.city || loc.locality}) is outside ${city}. Ad targeting will still include this location unless removed.`
            );
          }

          addTargetArea({
            name: loc.locality,
            lat: loc.lat,
            lng: loc.lng,
            source: "live",
          });
        } catch {
          setLiveLocationError("Location access blocked. Search for an area instead.");
        } finally {
          setIsLocatingUser(false);
        }
      },
      () => {
        setLiveLocationError("Location access blocked. Search for an area instead.");
        setIsLocatingUser(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  // Sync city center coordinates when selected city changes
  useEffect(() => {
    if (!city.trim() || !isMetaTargeted) return;
    let active = true;
    const params = new URLSearchParams({ country, state: stateRegion, city });
    fetch(`/api/v1/locations/areas?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && json.cityCenter) {
          setCityCenter({
            lat: Number(json.cityCenter.lat),
            lng: Number(json.cityCenter.lng),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [country, stateRegion, city, isMetaTargeted]);

  // Autocomplete fetch restricted to selected Country & City
  useEffect(() => {
    if (!city.trim() || !isMetaTargeted || !showAreaDropdown) return;
    let active = true;
    const timer = setTimeout(async () => {
      setIsSearchingAreas(true);
      try {
        const params = new URLSearchParams({
          mode: "autocomplete",
          q: areaQuery.trim(),
          country,
          state: stateRegion,
          city,
        });
        const res = await fetch(`/api/v1/locations/areas?${params.toString()}`);
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && json?.success && Array.isArray(json.suggestions)) {
          setAreaSuggestions(json.suggestions);
        }
      } catch {
        if (active) setAreaSuggestions([]);
      } finally {
        if (active) setIsSearchingAreas(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [areaQuery, country, stateRegion, city, isMetaTargeted, showAreaDropdown]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (
        areaSearchWrapperRef.current &&
        !areaSearchWrapperRef.current.contains(e.target as Node)
      ) {
        setShowAreaDropdown(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  // Handle File Selection for Custom Creative
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate supported formats
    const validTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/jpg",
      "image/svg+xml",
      "video/mp4",
      "video/quicktime",
    ];
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const validExts = ["jpg", "jpeg", "png", "webp", "svg", "mp4", "mov"];

    if (!validTypes.includes(file.type.toLowerCase()) && !validExts.includes(ext)) {
      setUploadState({ isUploading: false, name: file.name, error: "Unsupported file type. Please upload JPG, PNG, WebP, SVG, or MP4." });
      return;
    }

    // Size limit check (max 50 MB)
    if (file.size > 50 * 1024 * 1024) {
      setUploadState({ isUploading: false, name: file.name, error: "File is too large. Maximum size is 50MB." });
      return;
    }

    setUploadState({ isUploading: true, name: file.name });
    setCreativeStepError(null);
    const result = await uploadCreativeToDraft(file);
    setUploadState(
      result.ok ? null : { isUploading: false, name: file.name, error: result.message }
    );
  };

  const openFilePicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const openReplaceFilePicker = () => {
    if (replaceFileInputRef.current) {
      replaceFileInputRef.current.value = "";
      replaceFileInputRef.current.click();
    }
  };

  // Save Draft locally
  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        "advista_campaign_builder_draft",
        JSON.stringify({
          currentStep,
          platform,
          objective,
          country,
          stateRegion,
          city,
          targetAreas,
          targetRadiusKm,
          ageMin,
          ageMax,
          gender,
          interests,
          googleKeywords,
          campaignName,
          totalBudget,
          metaAllocation,
          googleAllocation,
          startDate,
          endDate,
          budgetType,
          brandName,
          productService,
          sellingPoints,
          callToAction,
          destinationUrl,
          builderCreativeDraftId: creativeDraft.draft?.id || null,
        })
      );
      setSaveDraftToast(true);
      setTimeout(() => setSaveDraftToast(false), 2500);
    } catch {
      // Local storage fallback
    }
  };

  // Load draft on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (new URLSearchParams(window.location.search).get("strategyId")) {
          return;
        }
        const saved = localStorage.getItem("advista_campaign_builder_draft");
        if (saved) {
          const d = JSON.parse(saved);
          if (d.platform) setPlatform(d.platform);
          if (d.objective) setObjective(d.objective);
          if (typeof d.country === "string") setCountry(d.country);
          if (typeof d.stateRegion === "string") setStateRegion(d.stateRegion);
          if (typeof d.city === "string") setCity(d.city);
          if (Array.isArray(d.targetAreas)) setTargetAreas(d.targetAreas);
          if (typeof d.targetRadiusKm === "number" && d.targetRadiusKm >= 1) {
            setTargetRadiusKm(d.targetRadiusKm);
          }
          if (typeof d.ageMin === "string") setAgeMin(d.ageMin);
          if (typeof d.ageMax === "string") setAgeMax(d.ageMax);
          if (d.gender) setGender(d.gender);
          if (Array.isArray(d.interests)) setInterests(d.interests);
          if (typeof d.googleKeywords === "string") setGoogleKeywords(d.googleKeywords);
          if (d.campaignName) setCampaignName(d.campaignName);
          if (d.totalBudget) setTotalBudget(d.totalBudget);
          if (typeof d.brandName === "string") setBrandName(d.brandName);
          if (typeof d.productService === "string") setProductService(d.productService);
          if (typeof d.sellingPoints === "string") setSellingPoints(d.sellingPoints);
          if (typeof d.callToAction === "string") setCallToAction(d.callToAction);
          if (typeof d.destinationUrl === "string") setDestinationUrl(d.destinationUrl);
        }
      } catch {
        // Ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Hydrate linked campaign draft directly when transferred from AI Smart Campaigns Screen 5 (?strategyId=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const strategyId = params.get("strategyId")?.trim();
    if (!strategyId) return;

    let active = true;
    fetch(`/api/v1/ai-strategies/${encodeURIComponent(strategyId)}/review`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success || !json.strategy) return;
        const st = json.strategy;
        const struct = st.structuredStrategy;
        const aud = json.audienceConfig;
        const bud = json.budgetSchedule;

        setPlatform("Meta Ads");
        setObjective(
          st.goal === "Traffic"
            ? "Website Traffic"
            : st.goal === "Awareness"
              ? "Brand Awareness"
              : "Generate Leads"
        );
        setCampaignName(st.title || "AI Strategy Campaign");

        if (bud) {
          setBudgetType(bud.budgetType === "Daily" ? "Daily" : "Lifetime");
          setTotalBudget(bud.totalBudgetInr || 15000);
          setMetaAllocation(bud.totalBudgetInr || 15000);
          setGoogleAllocation(0);
          if (bud.startDate) setStartDate(bud.startDate);
          if (bud.endDate) setEndDate(bud.endDate);
        }

        if (aud) {
          const firstLoc = aud.locations?.[0];
          if (firstLoc?.state) setStateRegion(firstLoc.state);
          if (firstLoc?.city) setCity(firstLoc.city);
          if (aud.ageRange) {
            setAgeMin(String(aud.ageRange.min || 25));
            setAgeMax(String(aud.ageRange.max || 55));
          }
          setGender(
            aud.gender === "Men"
              ? "Male"
              : aud.gender === "Women"
                ? "Female"
                : "All"
          );
          if (Array.isArray(aud.audienceSuggestions)) {
            setInterests(aud.audienceSuggestions.map((s: { label: string }) => s.label));
          }
          if (aud.selectedDestination === "Website" && aud.website?.url) {
            setDestinationUrl(aud.website.url);
          }
        }

        const primaryCopy = struct?.primaryAdCopy || st.businessDescription;
        const cta =
          struct?.selectedCta || struct?.ctaSuggestions?.[0] || "Learn More";

        setSellingPoints(primaryCopy);
        setCallToAction(cta);
        setBrandName(st.title);
        // Carry the strategy's selected creative into a fresh builder draft
        resetCreativeDraft();
        void importStrategyCreative(strategyId);

        if (params.get("step") === "6") {
          setCurrentStep(6);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [importStrategyCreative, resetCreativeDraft]);

  const steps = [
    { num: 1, label: "Platform & Goal" },
    { num: 2, label: "Audience" },
    { num: 3, label: "Budget & Dates" },
    { num: 4, label: "AI Generate" },
    { num: 5, label: "Creative Preview" },
    { num: 6, label: "Review & Submit" },
  ];

  // Load live available wallet balance for reservation validation
  useEffect(() => {
    let active = true;
    fetch("/api/v1/wallet", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success && data?.summary) {
          setAvailableWalletBalance(Math.round(data.summary.availablePaise / 100));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Submission handler (Atomically reserves funds via Wallet API before campaign creation)
  const handleSubmitCampaign = async () => {
    if (!reviewedChecked) return;
    setSubmitError(null);

    if (totalBudget > availableWalletBalance) {
      setSubmitError(
        `Insufficient wallet balance (Available: ₹${availableWalletBalance.toLocaleString("en-IN")}, Required: ₹${totalBudget.toLocaleString("en-IN")}). Please add funds to continue.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const campaignId = `cmp_${Date.now()}`;
      const campaignLabel = campaignName.trim() || "New AI Campaign";
      const reserveRes = await fetch("/api/v1/wallet/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          campaignName: campaignLabel,
          amountPaise: Math.round(totalBudget * 100),
          idempotencyKey: `resv_${campaignId}`,
        }),
      });

      const reserveData = await reserveRes.json().catch(() => ({}));
      if (!reserveRes.ok || !reserveData?.success) {
        if (reserveData?.summary?.availablePaise !== undefined) {
          setAvailableWalletBalance(Math.round(reserveData.summary.availablePaise / 100));
        }
        setSubmitError(
          reserveData?.error?.message || "Unable to reserve wallet funds for this campaign."
        );
        return;
      }

      if (reserveData?.summary?.availablePaise !== undefined) {
        setAvailableWalletBalance(Math.round(reserveData.summary.availablePaise / 100));
      }

      const countryIso = resolveCountryIso(country)?.code || country || "IN";
      const locationPayload = {
        country: countryIso,
        state: stateRegion,
        city,
        areas: isMetaTargeted ? targetAreas : [],
        radiusKm: isMetaTargeted ? targetRadiusKm : DEFAULT_RADIUS_KM,
      };

      const apiAudience = {
        country,
        state: stateRegion,
        city,
        ageMin: parseInt(ageMin, 10) || 25,
        ageMax: parseInt(ageMax, 10) || 55,
        gender,
        interests,
        keywords: googleKeywords.split(",").map((k) => k.trim()).filter(Boolean),
        location: locationPayload,
      };

      const campRes = await fetch("/api/v1/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: campaignId,
          name: campaignLabel,
          platform: platform === "Both Platforms" ? "Meta + Google" : platform,
          objective,
          budget: totalBudget,
          budgetType,
          dailyBudget:
            budgetType === "Daily"
              ? Math.max(200, Math.round(totalBudget / 14))
              : Math.max(200, Math.round(totalBudget / 14)),
          metaAllocation: platform === "Both Platforms" || platform === "Meta Ads" ? metaAllocation : undefined,
          googleAllocation: platform === "Both Platforms" || platform === "Google Ads" ? googleAllocation : undefined,
          startDate,
          endDate,
          walletReservationTxId: reserveData?.transaction?.id,
          audience: apiAudience,
          creative: {
            headline: selectedCreative?.headline || brandName,
            body: selectedCreative?.primaryText || sellingPoints,
            callToAction,
            destinationUrl,
            placement: `${platform} Feed & Placement`,
            brandName,
            pageName: facebookPage,
            socialHandle: instagramAccount,
            imageUrl: selectedCreative?.imageUrl || undefined,
            assetId: selectedCreative?.id,
            builderDraftId: creativeDraft.draft?.id,
            variationTitle: selectedCreative?.title,
            variationDescription: selectedCreative?.description,
            generationMode: selectedCreative?.generationMode,
            mimeType: selectedCreative?.mimeType || undefined,
          },
        }),
      });
      const campJson = await campRes.json().catch(() => ({}));
      if (!campRes.ok) {
        // Release the atomic reservation if campaign creation validation failed
        await fetch("/api/v1/wallet/release", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            campaignId,
            campaignName: campaignLabel,
            amountPaise: Math.round(totalBudget * 100),
            idempotencyKey: `rel_fail_${campaignId}`,
          }),
        }).catch(() => null);
        setSubmitError(campJson?.error?.message || "Invalid campaign targeting configuration.");
        return;
      }

      window.dispatchEvent(new Event("advista_notifications_updated"));
      setIsSubmitted(true);
    } catch (err) {
      console.error("Failed to reserve funds and persist campaign", err);
      setSubmitError("Network error while reserving campaign funds. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      {/* MAIN BUILDER AREA */}
      <main className="page-container flex-1 min-w-0 flex flex-col justify-between">
        <div>
          {/* HEADER ROW */}
          <header className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1A3E] tracking-tight">
                Campaign Builder
              </h1>
              <p className="text-sm text-[#687184] mt-1 font-normal">
                Create and customize your advertising campaigns step by step.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="h-10 px-4 whitespace-nowrap bg-[#FFFFFF] border border-[#E3E8F2] hover:border-[#0867E8] rounded-lg text-sm font-medium text-[#0B1A3E] transition-colors cursor-pointer"
                >
                  Save Draft
                </button>
                {saveDraftToast && (
                  <div className="absolute right-0 top-12 bg-[#0B1A3E] text-[#FFFFFF] text-xs px-3 py-1.5 rounded shadow-sm whitespace-nowrap z-20">
                    Draft saved successfully
                  </div>
                )}
              </div>
              <NotificationBell />
              <UserProfileDropdown className="hidden lg:inline-block" />
            </div>
          </header>

          {/* PROGRESS INDICATOR STEPPER */}
          <div className="mb-6 px-1 sm:px-4">
            <div className="relative flex items-center justify-between">
              {/* Connecting line */}
              <div className="absolute left-6 right-6 top-4 h-[1.5px] bg-[#E3E8F2] -z-0" />

              {steps.map((s) => {
                const isCompleted = currentStep > s.num;
                const isCurrent = currentStep === s.num;

                return (
                  <div
                    key={s.num}
                    onClick={() => {
                      if (s.num <= currentStep || isCompleted) {
                        setCurrentStep(s.num);
                      }
                    }}
                    className={`flex flex-col items-center relative z-10 ${
                      s.num <= currentStep ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        isCompleted
                          ? "bg-[#0867E8] text-[#FFFFFF]"
                          : isCurrent
                          ? "bg-[#0867E8] text-[#FFFFFF]"
                          : "bg-[#FFFFFF] border border-[#E3E8F2] text-[#687184]"
                      }`}
                    >
                      {isCompleted ? <Check className="w-4 h-4 stroke-[2.5]" /> : s.num}
                    </div>

                    <span
                      className={`text-xs mt-1.5 text-center whitespace-nowrap ${
                        isCurrent ? "" : "hidden md:block"
                      } ${
                        isCurrent || isCompleted
                          ? "font-bold text-[#0B1A3E]"
                          : "font-medium text-[#687184]"
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ============================================================== */}
          {/* STEP 1: CHOOSE YOUR PLATFORM & OBJECTIVE                       */}
          {/* ============================================================== */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#0B1A3E] tracking-tight">
                  Choose your platform & objective
                </h2>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Where should your campaign run?
                </p>
              </div>

              {/* Section 1: Advertising Platforms */}
              <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
                <h3 className="text-base font-bold text-[#0B1A3E] mb-4">
                  Advertising Platforms
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { title: "Meta Ads", sub: "Facebook & Instagram" },
                    { title: "Google Ads", sub: "Google advertising network" },
                    { title: "Both Platforms", sub: "Meta Ads + Google Ads" },
                  ].map((p) => {
                    const isSelected = platform === p.title;
                    return (
                      <button
                        key={p.title}
                        type="button"
                        onClick={() => setPlatform(p.title as typeof platform)}
                        className={`p-5 rounded-lg border text-center transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#E9F2FF] border-[#0867E8]"
                            : "bg-[#FFFFFF] border-[#E3E8F2] hover:border-[#0867E8]"
                        }`}
                      >
                        <div className="text-base font-bold text-[#0B1A3E]">
                          {p.title}
                        </div>
                        {p.sub && (
                          <div className="text-xs text-[#687184] mt-1">
                            {p.sub}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Campaign Objective */}
              <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
                <h3 className="text-base font-bold text-[#0B1A3E] mb-4">
                  Campaign Objective
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    "Generate Leads",
                    "Website Traffic",
                    "Brand Awareness",
                    "Sales",
                    "Engagement",
                    "Messages",
                  ].map((obj) => {
                    const isSelected = objective === obj;
                    return (
                      <button
                        key={obj}
                        type="button"
                        onClick={() => setObjective(obj)}
                        className={`py-4 px-4 rounded-lg border text-center transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#E9F2FF] border-[#0867E8] font-bold text-[#0B1A3E]"
                            : "bg-[#FFFFFF] border-[#E3E8F2] hover:border-[#0867E8] font-medium text-[#0B1A3E]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{obj}</div>
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[#687184] mt-4">
                  Available objectives may vary by platform
                </p>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 2: DEFINE YOUR TARGET AUDIENCE                            */}
          {/* ============================================================== */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#0B1A3E] tracking-tight">
                  Define your target audience
                </h2>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Reach people most likely to respond
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Form (Approx 65%) */}
                <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-5">
                  {/* Location Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="audience-country" className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Country
                      </label>
                      <select
                        id="audience-country"
                        value={country}
                        onChange={(e) => {
                          resetAreasForLocationChange();
                          selectCountry(e.target.value, {
                            onCountry: setCountry,
                            onState: setStateRegion,
                            onCity: setCity,
                          });
                        }}
                        className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                      >
                        <option value="">Select country</option>
                        {!availableCountries.some((c) => c.name === country) && country && (
                          <option value={country}>{country}</option>
                        )}
                        {availableCountries.map((c) => (
                          <option key={c.code} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="audience-state" className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        State
                      </label>
                      <select
                        id="audience-state"
                        value={stateRegion}
                        disabled={isLoadingStates || availableStates.length === 0}
                        onChange={(e) => {
                          resetAreasForLocationChange();
                          selectState(country, e.target.value, {
                            onState: setStateRegion,
                            onCity: setCity,
                          });
                        }}
                        className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8] disabled:bg-gray-50 disabled:text-[#687184]"
                      >
                        <option value="">Select state</option>
                        {isLoadingStates ? (
                          <option value={stateRegion}>
                            {stateRegion || "Loading states..."}
                          </option>
                        ) : availableStates.length === 0 ? (
                          <option value="">No states available</option>
                        ) : (
                          <>
                            {!availableStates.includes(stateRegion) && stateRegion && (
                              <option value={stateRegion}>{stateRegion}</option>
                            )}
                            {availableStates.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="audience-city" className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        City
                      </label>
                      <select
                        id="audience-city"
                        value={city}
                        disabled={isLoadingCities || availableCities.length === 0}
                        onChange={(e) => {
                          resetAreasForLocationChange();
                          setCity(e.target.value);
                        }}
                        className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8] disabled:bg-gray-50 disabled:text-[#687184]"
                      >
                        <option value="">Select city</option>
                        {isLoadingCities ? (
                          <option value={city}>
                            {city || "Loading cities..."}
                          </option>
                        ) : availableCities.length === 0 ? (
                          <option value="">No cities available</option>
                        ) : (
                          <>
                            {!availableCities.includes(city) && city && (
                              <option value={city}>{city}</option>
                            )}
                            {availableCities.map((ct) => (
                              <option key={ct} value={ct}>
                                {ct}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Hyper-local Area Targeting (Meta Ads & Both Platforms ONLY) */}
                  {isMetaTargeted && (
                    <div
                      data-testid="hyperlocal-targeting-block"
                      className="rounded-[14px] border border-[#E3E8F2] bg-[#F5F6FC]/70 p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#0867E8] shrink-0" />
                          <h3 className="text-sm font-bold text-[#0B1A3E]">
                            {city ? `Target areas in ${city}` : "Target areas"}
                          </h3>
                        </div>
                        <span className="text-[11px] font-medium text-[#687184]">
                          {targetAreas.length}/{MAX_TARGET_AREAS} areas
                        </span>
                      </div>

                      {/* 1. Area Autocomplete + Live Location Button */}
                      <div className="space-y-2">
                        <label
                          htmlFor="target-area-search"
                          className="block text-xs font-semibold text-[#0B1A3E]"
                        >
                          Area or locality
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <div ref={areaSearchWrapperRef} className="relative flex-1 min-w-0">
                            <Search className="w-4 h-4 text-[#687184] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="target-area-search"
                              type="text"
                              role="combobox"
                              disabled={!city.trim()}
                              value={areaQuery}
                              onFocus={() => {
                                if (city.trim()) setShowAreaDropdown(true);
                              }}
                              onChange={(e) => {
                                setAreaQuery(e.target.value);
                                setShowAreaDropdown(true);
                                setHighlightedSuggestionIdx(-1);
                              }}
                              onKeyDown={(e) => {
                                if (!showAreaDropdown || areaSuggestions.length === 0) return;
                                if (e.key === "ArrowDown") {
                                  e.preventDefault();
                                  setHighlightedSuggestionIdx((i) =>
                                    Math.min(areaSuggestions.length - 1, i + 1)
                                  );
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  setHighlightedSuggestionIdx((i) => Math.max(0, i - 1));
                                } else if (e.key === "Enter" && highlightedSuggestionIdx >= 0) {
                                  e.preventDefault();
                                  addTargetArea(areaSuggestions[highlightedSuggestionIdx]);
                                } else if (e.key === "Escape") {
                                  setShowAreaDropdown(false);
                                }
                              }}
                              placeholder={
                                city.trim()
                                  ? `Search an area in ${city}`
                                  : "Select a city first"
                              }
                              aria-autocomplete="list"
                              aria-expanded={showAreaDropdown && city.trim().length > 0}
                              aria-controls="area-autocomplete-listbox"
                              className="w-full h-11 pl-9 pr-3 rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] placeholder-[#687184]/65 focus:outline-none focus:border-[#0867E8] disabled:bg-gray-50 disabled:text-[#687184] disabled:cursor-not-allowed"
                            />

                            {showAreaDropdown && city.trim() && (
                              <ul
                                id="area-autocomplete-listbox"
                                role="listbox"
                                aria-label={`Suggested areas in ${city}`}
                                className="absolute left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] shadow-lg z-30 py-1.5"
                              >
                                {isSearchingAreas ? (
                                  <li className="px-3.5 py-2.5 text-xs text-[#687184] flex items-center gap-2">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0867E8]" />
                                    <span>Searching localities in {city}...</span>
                                  </li>
                                ) : areaSuggestions.length === 0 ? (
                                  <li className="px-3.5 py-2.5 text-xs text-[#687184]">
                                    No matching neighbourhoods found in {city}. Try dropping a pin on the map below.
                                  </li>
                                ) : (
                                  areaSuggestions.map((sug, idx) => {
                                    const active = idx === highlightedSuggestionIdx;
                                    return (
                                      <li key={`${sug.placeId || sug.name}-${idx}`} role="option" aria-selected={active}>
                                        <button
                                          type="button"
                                          onClick={() => addTargetArea(sug)}
                                          className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                            active
                                              ? "bg-[#E9F2FF] text-[#0867E8] font-semibold"
                                              : "text-[#0B1A3E] hover:bg-[#E9F2FF]"
                                          }`}
                                        >
                                          <span className="flex items-center gap-2 truncate">
                                            <MapPin className="w-3.5 h-3.5 text-[#0867E8] shrink-0" />
                                            <span className="truncate">{sug.name}</span>
                                          </span>
                                          <span className="text-[11px] text-[#687184] shrink-0">
                                            {city}
                                          </span>
                                        </button>
                                      </li>
                                    );
                                  })
                                )}
                              </ul>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={handleUseLiveLocation}
                            disabled={isLocatingUser}
                            className="h-11 px-3.5 rounded-[14px] border border-[#E3E8F2] bg-[#FFFFFF] hover:bg-[#E9F2FF] hover:border-[#0867E8]/50 text-xs sm:text-sm font-semibold text-[#0867E8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                          >
                            {isLocatingUser ? (
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            ) : (
                              <LocateFixed className="w-4 h-4 shrink-0" />
                            )}
                            <span>{isLocatingUser ? "Locating..." : "Use my live location"}</span>
                          </button>
                        </div>

                        <p className="text-[11px] text-[#687184]">
                          Location is only used while you build this campaign.
                        </p>
                      </div>

                      {/* Live location error / outside-city warning / duplicate notice */}
                      {liveLocationError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 flex items-center gap-2 text-xs text-red-800"
                        >
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                          <span>{liveLocationError}</span>
                        </div>
                      )}

                      {liveLocationWarning && (
                        <div
                          role="status"
                          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 flex items-center gap-2 text-xs text-amber-900"
                        >
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>{liveLocationWarning}</span>
                        </div>
                      )}

                      {areaNotice && (
                        <p className="text-xs font-medium text-[#0867E8]">{areaNotice}</p>
                      )}

                      {/* Selected Area Chips (including green Live Location chips) */}
                      {targetAreas.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {targetAreas.map((area, idx) => {
                            const isLive = area.source === "live";
                            const label = isLive ? `Live location · ${area.name}` : area.name;
                            return (
                              <span
                                key={`${area.name}-${idx}`}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full border ${
                                  isLive
                                    ? "bg-[#E4F7EC] text-[#16865C] border-[#A7DFC0]"
                                    : "bg-[#E9F2FF] text-[#0B1A3E] border-[#C9DCF9]"
                                }`}
                              >
                                <span>{label}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveArea(idx)}
                                  aria-label={`Remove ${label}`}
                                  className="hover:text-red-700 ml-0.5 cursor-pointer font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0867E8] rounded-full px-0.5"
                                >
                                  &times;
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* 2. Radius Selector */}
                      <div className="space-y-2">
                        <span
                          id="radius-selector-label"
                          className="block text-xs font-semibold text-[#0B1A3E]"
                        >
                          Reach around each area
                        </span>
                        <div
                          role="group"
                          aria-labelledby="radius-selector-label"
                          className="flex flex-wrap gap-2"
                        >
                          {ALLOWED_RADIUS_KM.map((km) => {
                            const isSelected = targetRadiusKm === km;
                            return (
                              <button
                                key={km}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => setTargetRadiusKm(km)}
                                className={`min-h-[38px] px-3.5 py-1.5 rounded-[14px] border text-xs font-semibold transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-[#0867E8] border-[#0867E8] text-white shadow-xs"
                                    : "bg-[#FFFFFF] border-[#E3E8F2] text-[#0B1A3E] hover:bg-[#E9F2FF]"
                                }`}
                              >
                                {km} km
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 3. Optional Drop a Pin Map */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#0B1A3E]">
                            Map pin preview
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowDropPinMap((prev) => !prev)}
                            className="text-xs font-semibold text-[#0867E8] hover:underline cursor-pointer"
                          >
                            {showDropPinMap ? "Hide map" : "Drop a pin on map"}
                          </button>
                        </div>

                        {showDropPinMap && (
                          <HyperlocalMap
                            city={city}
                            cityCenter={cityCenter}
                            areas={targetAreas}
                            radiusKm={targetRadiusKm}
                            disabled={!city.trim()}
                            isResolvingPin={isResolvingPin}
                            onPinDrop={handlePinDrop}
                          />
                        )}
                      </div>

                      {/* 4. Helper text */}
                      <p className="text-xs text-[#687184]">
                        {targetAreas.length > 0
                          ? `Your ads will reach people within ${targetRadiusKm} km of the selected areas.`
                          : "No area selected – ads will target the whole city."}
                      </p>
                    </div>
                  )}

                  {/* Age Range & Gender */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Age range
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={ageMin}
                          onChange={(e) => setAgeMin(e.target.value)}
                          className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                        >
                          <option value="18">18</option>
                          <option value="21">21</option>
                          <option value="25">25</option>
                          <option value="30">30</option>
                        </select>
                        <span className="text-xs text-[#687184]">to</span>
                        <select
                          value={ageMax}
                          onChange={(e) => setAgeMax(e.target.value)}
                          className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                        >
                          <option value="45">45</option>
                          <option value="50">50</option>
                          <option value="55">55</option>
                          <option value="65">65</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Gender
                      </label>
                      <div className="grid grid-cols-3 h-11 rounded-lg border border-[#E3E8F2] p-0.5 bg-[#FFFFFF]">
                        {(["All", "Male", "Female"] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setGender(g)}
                            className={`rounded-md text-xs font-semibold transition-colors ${
                              gender === g
                                ? "bg-[#E9F2FF] text-[#0B1A3E]"
                                : "text-[#687184] hover:text-[#0B1A3E]"
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Audience Interests */}
                  <div>
                    <label htmlFor="audience-interest-input" className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Audience interests
                    </label>
                    <div className="flex flex-wrap items-center gap-2 p-2 border border-[#E3E8F2] rounded-lg bg-[#FFFFFF] min-h-[46px]">
                      {interests.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#E9F2FF] text-[#0B1A3E] text-xs font-medium rounded-full"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() => handleRemoveInterest(tag)}
                            aria-label={`Remove ${tag}`}
                            className="hover:text-red-700 ml-0.5 cursor-pointer font-bold"
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                      <input
                        id="audience-interest-input"
                        type="text"
                        placeholder="Add interest"
                        value={newInterest}
                        onChange={(e) => setNewInterest(e.target.value)}
                        onKeyDown={handleAddInterest}
                        className="text-xs text-[#0B1A3E] placeholder-[#687184]/60 px-2 py-1 outline-none flex-1 min-w-[120px] bg-transparent"
                      />
                    </div>
                  </div>

                  {/* Google Search Keywords (when Google or Both is selected) */}
                  {(platform === "Google Ads" || platform === "Both Platforms") && (
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Google Search keywords
                      </label>
                      <textarea
                        rows={3}
                        value={googleKeywords}
                        onChange={(e) => setGoogleKeywords(e.target.value)}
                        className="w-full p-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-xs text-[#0B1A3E] focus:border-[#0867E8] leading-relaxed"
                      />
                    </div>
                  )}
                </div>

                {/* Right Summary (Approx 35%) */}
                <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-[#0B1A3E] mb-5">
                      Audience Summary
                    </h3>

                    <div className="space-y-4 text-sm">
                      <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">
                          Location
                        </span>
                        <span className="font-medium text-[#0B1A3E] text-right">
                          {[country, stateRegion, city].filter(Boolean).join(", ") || "Not selected"}
                        </span>
                      </div>

                      {isMetaTargeted && targetAreas.length > 0 && (
                        <>
                          <div className="flex justify-between items-start pb-3 border-b border-[#E3E8F2]/50 gap-3">
                            <span className="text-xs text-[#687184] font-semibold">
                              Areas
                            </span>
                            <div
                              className="text-right"
                              title={targetAreas
                                .map((a) => (a.source === "live" ? `Live location · ${a.name}` : a.name))
                                .join(", ")}
                            >
                              <span className="font-medium text-[#0B1A3E] block">
                                {targetAreas.length === 1
                                  ? targetAreas[0].name
                                  : `${targetAreas[0].name} +${targetAreas.length - 1}`}
                              </span>
                              {targetAreas.some((a) => a.source === "live") && (
                                <span className="text-[11px] font-medium text-[#16865C] block mt-0.5">
                                  incl. live location
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                            <span className="text-xs text-[#687184] font-semibold">
                              Radius
                            </span>
                            <span className="font-medium text-[#0B1A3E]">
                              {targetRadiusKm} km
                            </span>
                          </div>
                        </>
                      )}

                      <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">
                          Age
                        </span>
                        <span className="font-medium text-[#0B1A3E]">
                          {ageMin}–{ageMax}
                        </span>
                      </div>

                      <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">
                          Gender
                        </span>
                        <span className="font-medium text-[#0B1A3E]">{gender}</span>
                      </div>

                      <div className="flex justify-between items-baseline pb-1">
                        <span className="text-xs text-[#687184] font-semibold">
                          Interests
                        </span>
                        <span className="font-medium text-[#0B1A3E]">
                          {interests.length} selected
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-6 border-t border-[#E3E8F2]/50 text-xs text-[#687184]">
                    Audience parameters dynamically synchronized with {platform}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 3: SET YOUR BUDGET & DATES                                */}
          {/* ============================================================== */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#0B1A3E] tracking-tight">
                  Set your budget & dates
                </h2>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Control how much you spend
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Form (Approx 65%) */}
                <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-5">
                  <h3 className="text-base font-bold text-[#0B1A3E]">
                    Campaign Budget
                  </h3>

                  {/* Campaign Name */}
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Campaign Name
                    </label>
                    <input
                      type="text"
                      value={campaignName}
                      onChange={(e) => setCampaignName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                    />
                  </div>

                  {/* Total Campaign Budget */}
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Total Campaign Budget (INR)
                    </label>
                    <input
                      type="text"
                      value={`₹${totalBudget.toLocaleString("en-IN")}`}
                      onChange={(e) => {
                        const val = Number(e.target.value.replace(/[^0-9]/g, ""));
                        handleTotalBudgetChange(val);
                      }}
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm font-semibold text-[#0B1A3E] focus:border-[#0867E8]"
                    />
                  </div>

                  {/* Budget Allocation (when Both Platforms) */}
                  {platform === "Both Platforms" && (
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Budget Allocation
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex items-center rounded-lg border border-[#E3E8F2] overflow-hidden bg-[#FFFFFF]">
                          <span className="px-3.5 py-2.5 bg-[#FFFFFF] text-xs font-semibold text-[#0B1A3E] border-r border-[#E3E8F2]">
                            Meta Ads
                          </span>
                          <input
                            type="text"
                            value={`₹${metaAllocation.toLocaleString("en-IN")}`}
                            onChange={(e) => {
                              const v = Number(e.target.value.replace(/[^0-9]/g, ""));
                              setMetaAllocation(v);
                              setGoogleAllocation(Math.max(0, totalBudget - v));
                            }}
                            className="px-3 py-2 text-sm text-[#0B1A3E] font-semibold flex-1 outline-none"
                          />
                        </div>

                        <div className="flex items-center rounded-lg border border-[#E3E8F2] overflow-hidden bg-[#FFFFFF]">
                          <span className="px-3.5 py-2.5 bg-[#FFFFFF] text-xs font-semibold text-[#0B1A3E] border-r border-[#E3E8F2]">
                            Google Ads
                          </span>
                          <input
                            type="text"
                            value={`₹${googleAllocation.toLocaleString("en-IN")}`}
                            onChange={(e) => {
                              const v = Number(e.target.value.replace(/[^0-9]/g, ""));
                              setGoogleAllocation(v);
                              setMetaAllocation(Math.max(0, totalBudget - v));
                            }}
                            className="px-3 py-2 text-sm text-[#0B1A3E] font-semibold flex-1 outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Start & End Dates */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Start Date
                      </label>
                      <input
                        type="text"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        End Date
                      </label>
                      <input
                        type="text"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                      />
                    </div>
                  </div>

                  {/* Budget Type */}
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Budget Type
                    </label>
                    <div className="grid grid-cols-2 max-w-[260px] h-11 rounded-lg border border-[#E3E8F2] p-0.5 bg-[#FFFFFF]">
                      {(["Daily", "Lifetime"] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setBudgetType(b)}
                          className={`rounded-md text-xs font-semibold transition-colors ${
                            budgetType === b
                              ? "bg-[#E9F2FF] text-[#0B1A3E]"
                              : "text-[#687184] hover:text-[#0B1A3E]"
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Wallet Summary (Approx 35%) */}
                <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-[#0B1A3E] mb-5">
                      Wallet & Schedule
                    </h3>

                    <div className="space-y-4 text-sm">
                      <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">
                          Available Wallet Balance
                        </span>
                        <span className="font-bold text-[#0B1A3E]">
                          ₹{availableWalletBalance.toLocaleString("en-IN")}
                        </span>
                      </div>

                      <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">
                          Amount to reserve
                        </span>
                        <span className="font-bold text-[#0B1A3E]">
                          ₹{totalBudget.toLocaleString("en-IN")}
                        </span>
                      </div>

                      <div className="flex justify-between items-baseline pb-3 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">
                          After reservation
                        </span>
                        <span className="font-bold text-[#0B1A3E]">
                          ₹{Math.max(0, availableWalletBalance - totalBudget).toLocaleString("en-IN")}
                        </span>
                      </div>

                      <div className="flex justify-between items-baseline pb-1">
                        <span className="text-xs text-[#687184] font-semibold">
                          Duration
                        </span>
                        <span className="font-medium text-[#0B1A3E]">15 days</span>
                      </div>

                      {totalBudget > availableWalletBalance && (
                        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 space-y-1.5">
                          <p className="font-semibold">
                            Insufficient available wallet balance.
                          </p>
                          <p>
                            Required ₹{totalBudget.toLocaleString("en-IN")}, available ₹{availableWalletBalance.toLocaleString("en-IN")}.
                          </p>
                          <Link
                            href="/wallet"
                            className="inline-block font-semibold text-[#0867E8] hover:underline"
                          >
                            + Add Funds →
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 mt-6 border-t border-[#E3E8F2]/50 text-xs italic text-[#687184]">
                    Funds reserved only when you submit
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 4: GENERATE YOUR AD WITH AI                               */}
          {/* ============================================================== */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#0B1A3E] tracking-tight">
                  Generate your ad with AI
                </h2>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Create ad copy and creative assets.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Ad Details */}
                <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Business / Brand Name
                    </label>
                    <input
                      type="text"
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Product or Service
                    </label>
                    <input
                      type="text"
                      value={productService}
                      onChange={(e) => setProductService(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Key Selling Points
                    </label>
                    <textarea
                      rows={3}
                      value={sellingPoints}
                      onChange={(e) => setSellingPoints(e.target.value)}
                      className="w-full p-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-xs text-[#0B1A3E] focus:border-[#0867E8] leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Tone
                      </label>
                      <select
                        value={tone}
                        onChange={(e) => setTone(e.target.value)}
                        className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                      >
                        <option value="Professional">Professional</option>
                        <option value="Friendly">Friendly</option>
                        <option value="Informative">Informative</option>
                        <option value="Premium">Premium</option>
                        <option value="Persuasive">Persuasive</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                        Call to Action
                      </label>
                      <select
                        value={callToAction}
                        onChange={(e) => setCallToAction(e.target.value)}
                        className="w-full h-11 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                      >
                        <option value="Learn More">Learn More</option>
                        <option value="Contact Us">Contact Us</option>
                        <option value="Get Quote">Get Quote</option>
                        <option value="Sign Up">Sign Up</option>
                        <option value="Shop Now">Shop Now</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Destination URL
                    </label>
                    <input
                      type="url"
                      value={destinationUrl}
                      onChange={(e) => setDestinationUrl(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-sm text-[#0B1A3E] focus:border-[#0867E8]"
                    />
                  </div>

                  {/* Hidden Native File Inputs for direct OS file picker triggering */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/jpg,image/svg+xml,video/mp4,video/quicktime"
                    onChange={handleFileChange}
                    className="hidden"
                    aria-label="Upload advertisement creative"
                  />
                  <input
                    ref={replaceFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/jpg,image/svg+xml,video/mp4,video/quicktime"
                    onChange={handleFileChange}
                    className="hidden"
                    aria-label="Replace advertisement creative"
                  />

                </div>

                {/* Right: AI creative generation & gallery */}
                <div className="lg:col-span-8 min-w-0 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0B1A3E]">AI Ad Creatives</h3>
                    <p className="text-xs text-[#687184] mt-0.5">
                      Describe your business to generate image ads, or upload your own creative.
                    </p>
                  </div>
                  {creativeStepError && (
                    <div role="alert" className="rounded-lg border border-[#DC3545]/25 bg-[#FDEBEC] px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#DC3545]">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {creativeStepError}
                    </div>
                  )}
                  <AiCreativeGenerator
                    api={creativeDraft}
                    isOpen={aiPanelOpen}
                    onOpenChange={setAiPanelOpen}
                    onUploadClick={openFilePicker}
                    uploadState={uploadState}
                    context={{
                      description: [
                        brandName && productService ? `${brandName} offers ${productService}.` : productService,
                        sellingPoints.replace(/\s+/g, " ").trim(),
                      ]
                        .filter(Boolean)
                        .join(" "),
                      businessName: brandName,
                      industry: productService,
                      keywords: googleKeywords.trim() || interests.join(", "),
                      campaignGoal: objective,
                      targetLocation: [targetAreas[0]?.name, city, stateRegion].filter(Boolean).join(", "),
                      audienceSummary: `Age ${ageMin}-${ageMax}, ${gender === "All" ? "all genders" : gender}, interests: ${interests.join(", ")}`,
                      budgetSummary: `₹${totalBudget.toLocaleString("en-IN")} ${budgetType.toLowerCase()} budget, ${startDate} to ${endDate}`,
                      callToAction,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 5: PREVIEW & SELECT YOUR CREATIVE                         */}
          {/* ============================================================== */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#0B1A3E] tracking-tight">
                  Preview & select your creative
                </h2>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Check how your ad appears before submitting
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Controls (~25%) */}
                <div className="lg:col-span-3 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-5">
                  {/* Placement */}
                  <div>
                    <h3 className="text-xs font-bold text-[#0B1A3E] uppercase tracking-wider mb-2">
                      Placement
                    </h3>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["Facebook Feed", "Instagram Feed", "Stories"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPlacement(p)}
                          className={`py-2 px-1 rounded-md text-[11px] font-semibold text-center transition-colors ${
                            placement === p
                              ? "bg-[#0867E8] text-[#FFFFFF]"
                              : "bg-[#FFFFFF] border border-[#E3E8F2] text-[#0B1A3E] hover:border-[#0867E8]"
                          }`}
                        >
                          {p.split(" ")[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ad Identity */}
                  <div>
                    <h3 className="text-xs font-bold text-[#0B1A3E] uppercase tracking-wider mb-3">
                      Ad Identity
                    </h3>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs text-[#687184] font-semibold mb-1">
                          Facebook Page
                        </label>
                        <select
                          value={facebookPage}
                          onChange={(e) => setFacebookPage(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-xs font-medium text-[#0B1A3E]"
                        >
                          <option value="ADVISTA Business">ADVISTA Business</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-[#687184] font-semibold mb-1">
                          Instagram
                        </label>
                        <select
                          value={instagramAccount}
                          onChange={(e) => setInstagramAccount(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#E3E8F2] bg-[#FFFFFF] text-xs font-medium text-[#0B1A3E]"
                        >
                          <option value="@advista">@advista</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Quick actions */}
                  <div className="pt-3 border-t border-[#E3E8F2]/50 flex items-center justify-between text-xs font-semibold text-[#0B1A3E]">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(4)}
                      className="hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-[#0867E8]" /> Edit Copy
                    </button>
                    <button
                      type="button"
                      onClick={openReplaceFilePicker}
                      className="hover:underline flex items-center gap-1 cursor-pointer text-[#0867E8]"
                    >
                      <Upload className="w-3.5 h-3.5" /> Replace Asset
                    </button>
                  </div>
                </div>

                {/* Center Mock Ad Preview (~45%) */}
                <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between">
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#E9F2FF] text-[#0B1A3E] font-bold text-xs flex items-center justify-center">
                          A
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#0B1A3E]">
                            {facebookPage}
                          </div>
                          <div className="text-[10px] text-[#687184]">
                            Sponsored &bull; 🌐
                          </div>
                        </div>
                      </div>
                      <span className="text-sm text-[#687184] font-bold">&bull;&bull;&bull;</span>
                    </div>

                    {/* Post Text */}
                    <p className="text-xs text-[#0B1A3E] leading-relaxed">
                      {selectedCreative?.primaryText || sellingPoints || "Grow your business with smarter ads."}
                    </p>

                    {/* Creative Graphic Box */}
                    {selectedCreative ? (
                      <div className="w-full aspect-square max-h-[380px] bg-[#E9F2FF] rounded-lg overflow-hidden flex items-center justify-center border border-[#E3E8F2] relative">
                        <CreativeMedia asset={selectedCreative} controls={isVideoCreative(selectedCreative)} />
                        <div className="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded font-medium">
                          {selectedCreative.generationMode === "upload"
                            ? "Your Upload"
                            : selectedCreative.generationMode === "demo"
                              ? "Demo Creative"
                              : "AI Creative"}
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-44 bg-[#E9F2FF] rounded-lg flex flex-col items-center justify-center gap-2 p-6 text-center">
                        <ImageIcon className="w-7 h-7 text-[#0867E8]" />
                        <p className="text-xs text-[#687184]">No creative selected yet.</p>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(4)}
                          className="text-xs font-semibold text-[#0867E8] hover:underline"
                        >
                          Generate or upload a creative
                        </button>
                      </div>
                    )}
                    {selectedCreative?.headline && (
                      <p className="text-sm font-bold text-[#0B1A3E] leading-snug">{selectedCreative.headline}</p>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between pt-3 border-t border-[#E3E8F2]/50 mt-4 text-xs text-[#0B1A3E]">
                    <div className="flex items-center gap-4 text-[#687184]">
                      <span className="flex items-center gap-1 cursor-pointer hover:text-[#0B1A3E]">
                        <ThumbsUp className="w-3.5 h-3.5" /> Like
                      </span>
                      <span className="flex items-center gap-1 cursor-pointer hover:text-[#0B1A3E]">
                        <MessageCircle className="w-3.5 h-3.5" /> Comment
                      </span>
                      <span className="flex items-center gap-1 cursor-pointer hover:text-[#0B1A3E]">
                        <Share2 className="w-3.5 h-3.5" /> Share
                      </span>
                    </div>

                    <button className="px-3.5 py-1.5 rounded bg-[#E9F2FF] text-[#0B1A3E] text-xs font-bold hover:bg-[#E3E8F2]">
                      {callToAction}
                    </button>
                  </div>
                </div>

                {/* Right Creative Options (~30%) */}
                <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-[#0B1A3E]">
                      Creative Options
                    </h3>
                    <p className="text-xs text-[#687184] mt-0.5">
                      Choose a creative design for your campaign.
                    </p>
                  </div>

                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {(creativeDraft.draft?.creatives || [])
                      .filter((c) => c.status === "ready" && c.imageUrl)
                      .map((c) => {
                        const isSel = c.id === creativeDraft.draft?.selectedAssetId;
                        return (
                          <label
                            key={c.id}
                            className={`p-2.5 rounded-lg border transition-all cursor-pointer flex items-center gap-3 ${
                              isSel ? "border-[#0867E8] bg-[#E9F2FF]/50" : "border-[#E3E8F2] bg-white hover:border-[#0867E8]"
                            }`}
                          >
                            <input
                              type="radio"
                              name="creative_opt"
                              checked={isSel}
                              onChange={() => void creativeDraft.select(c.id)}
                              className="accent-[#0867E8] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-semibold text-[#0B1A3E] block truncate">
                                {c.source === "upload" ? "Your Upload" : c.headline || c.title}
                              </span>
                              <span className="text-[10px] text-[#687184] block truncate">
                                {c.source === "upload" ? c.fileName : c.title}
                              </span>
                            </div>
                            <div className="w-14 h-14 rounded bg-[#E9F2FF] border border-[#E3E8F2] overflow-hidden shrink-0">
                              <CreativeMedia asset={c} />
                            </div>
                          </label>
                        );
                      })}

                    {(creativeDraft.draft?.creatives || []).length === 0 && (
                      <p className="text-xs text-[#687184]">
                        No creatives yet.{" "}
                        <button type="button" onClick={() => setCurrentStep(4)} className="font-semibold text-[#0867E8] hover:underline">
                          Generate with AI
                        </button>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={openReplaceFilePicker}
                    disabled={uploadState?.isUploading}
                    className="w-full py-2.5 px-3 rounded-lg border border-dashed border-[#0867E8]/40 hover:border-[#0867E8] bg-[#E9F2FF] text-[#0867E8] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {uploadState?.isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    {uploadState?.isUploading ? "Uploading..." : "Upload Own Creative"}
                  </button>
                  {uploadState?.error && <p className="text-xs text-[#DC3545]">{uploadState.error}</p>}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 6: REVIEW & SUBMIT YOUR CAMPAIGN                          */}
          {/* ============================================================== */}
          {currentStep === 6 && !isSubmitted && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#0B1A3E] tracking-tight">
                  Review & submit your campaign
                </h2>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Confirm everything before publishing &bull;{" "}
                  <span className="font-semibold text-[#0B1A3E]">{campaignName}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Summary Table (~62%) */}
                <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
                  <div className="divide-y divide-[#E3E8F2]/50 text-sm">
                    {/* 1. Platform */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <Megaphone className="w-4 h-4 text-[#0B1A3E] stroke-[1.8]" />
                        <span className="font-bold text-[#0B1A3E]">Platform</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4">
                        {platform}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>

                    {/* 2. Objective */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <Target className="w-4 h-4 text-[#0B1A3E] stroke-[1.8]" />
                        <span className="font-bold text-[#0B1A3E]">Objective</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4">
                        {objective}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>

                    {/* 3. Audience */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <Users className="w-4 h-4 text-[#0B1A3E] stroke-[1.8]" />
                        <span className="font-bold text-[#0B1A3E]">Audience</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4">
                        {[city, stateRegion, country].filter(Boolean).join(", ")}
                        {isMetaTargeted && targetAreas.length > 0
                          ? ` (${targetAreas.length} ${targetAreas.length === 1 ? "area" : "areas"} within ${targetRadiusKm} km)`
                          : ""}{" "}
                        &bull; Age {ageMin}–{ageMax} &bull; {gender} genders
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>

                    {/* 4. Budget */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <Coins className="w-4 h-4 text-[#0B1A3E] stroke-[1.8]" />
                        <span className="font-bold text-[#0B1A3E]">Budget</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4">
                        ₹{totalBudget.toLocaleString("en-IN")} total (Meta ₹{metaAllocation.toLocaleString("en-IN")}, Google ₹{googleAllocation.toLocaleString("en-IN")})
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(3)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>

                    {/* 5. Schedule */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <CalendarIcon className="w-4 h-4 text-[#0B1A3E] stroke-[1.8]" />
                        <span className="font-bold text-[#0B1A3E]">Schedule</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4">
                        {startDate} – {endDate}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(3)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>

                    {/* 6. Creative */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <ImageIcon className="w-4 h-4 text-[#0B1A3E] stroke-[1.8]" />
                        <span className="font-bold text-[#0B1A3E]">Creative</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4 min-w-0 flex items-center gap-2.5">
                        {selectedCreative ? (
                          <>
                            <span className="w-12 h-12 rounded bg-[#E9F2FF] border border-[#E3E8F2] overflow-hidden shrink-0">
                              <CreativeMedia asset={selectedCreative} />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-semibold truncate">
                                {selectedCreative.source === "upload"
                                  ? `Your upload: ${selectedCreative.fileName || "creative"}`
                                  : selectedCreative.headline || selectedCreative.title}
                              </span>
                              <span className="block text-[11px] text-[#687184] truncate">
                                {selectedCreative.generationMode === "upload"
                                  ? "Uploaded creative"
                                  : `${selectedCreative.generationMode === "demo" ? "Demo creative" : "AI creative"} · ${selectedCreative.title}`}
                              </span>
                            </span>
                          </>
                        ) : (
                          <span className="text-[#DC3545] font-medium">No creative selected</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(5)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>

                    {/* 7. Meta Page & Instagram */}
                    <div className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3 w-40">
                        <InstagramIcon className="w-4 h-4 text-[#0B1A3E]" />
                        <span className="font-bold text-[#0B1A3E]">Meta Page & Instagram</span>
                      </div>
                      <span className="text-xs text-[#0B1A3E] flex-1 pl-4">
                        {facebookPage} &bull; {instagramAccount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(5)}
                        className="text-xs text-[#0867E8] font-semibold underline hover:text-[#0B1A3E]"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Wallet Confirmation (~38%) */}
                <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-[0_4px_16px_rgba(13,27,64,0.04)] flex flex-col justify-between">
                  <div className="space-y-5">
                    <h3 className="text-lg font-bold text-[#0B1A3E]">
                      Wallet Confirmation
                    </h3>

                    <div className="space-y-3.5 text-sm">
                      <div className="flex justify-between items-baseline pb-2.5 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">Available</span>
                        <span className="font-bold text-[#0B1A3E]">₹{availableWalletBalance.toLocaleString("en-IN")}</span>
                      </div>

                      <div className="flex justify-between items-baseline pb-2.5 border-b border-[#E3E8F2]/50">
                        <span className="text-xs text-[#687184] font-semibold">Reserve</span>
                        <span className="font-bold text-[#0B1A3E]">₹{totalBudget.toLocaleString("en-IN")}</span>
                      </div>

                      <div className="flex justify-between items-baseline pb-2">
                        <span className="text-xs text-[#687184] font-semibold">Remaining</span>
                        <span className="font-bold text-[#0B1A3E]">₹{Math.max(0, availableWalletBalance - totalBudget).toLocaleString("en-IN")}</span>
                      </div>
                    </div>

                    <div className="p-3 bg-[#E9F2FF] rounded-lg text-xs font-medium text-[#0B1A3E] text-center">
                      Actual spend is reconciled later
                    </div>

                    {(totalBudget > availableWalletBalance || submitError) && (
                      <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 space-y-2">
                        <p className="font-medium">
                          {submitError ||
                            `Insufficient available wallet balance (₹${availableWalletBalance.toLocaleString("en-IN")} available vs ₹${totalBudget.toLocaleString("en-IN")} required).`}
                        </p>
                        <Link
                          href="/wallet"
                          className="inline-block font-semibold text-[#0867E8] hover:underline"
                        >
                          Add Funds in Wallet →
                        </Link>
                      </div>
                    )}

                    {/* Confirmation Checkbox */}
                    <label className="flex items-center gap-2.5 cursor-pointer pt-2">
                      <input
                        type="checkbox"
                        checked={reviewedChecked}
                        onChange={(e) => setReviewedChecked(e.target.checked)}
                        className="w-4 h-4 accent-[#0867E8] rounded"
                      />
                      <span className="text-xs font-medium text-[#0B1A3E]">
                        I have reviewed this campaign
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SUCCESS / UNDER REVIEW STATE */}
          {isSubmitted && (
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-10 text-center max-w-xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#E9F2FF] text-[#0867E8] flex items-center justify-center mx-auto mb-2">
                <Check className="w-8 h-8 stroke-[2.5]" />
              </div>

              <h2 className="text-2xl font-bold text-[#0B1A3E]">
                Campaign Submitted &mdash; Under Platform Review
              </h2>

              <p className="text-sm text-[#687184] leading-relaxed">
                Your campaign commitment of <strong className="font-semibold text-[#0B1A3E]">₹{totalBudget.toLocaleString("en-IN")}</strong> has been reserved from your wallet. {platform} is reviewing compliance and will activate ad delivery automatically.
              </p>

              <div className="pt-4 flex flex-wrap justify-center gap-3">
                <Link
                  href="/campaigns"
                  className="px-5 py-2.5 rounded-lg bg-[#0867E8] text-white text-xs font-semibold hover:bg-[#0655C4] transition-colors"
                >
                  View in Campaigns
                </Link>
                <Link
                  href="/dashboard"
                  className="px-5 py-2.5 rounded-lg bg-[#E9F2FF] border border-[#E3E8F2] text-[#0B1A3E] text-xs font-semibold hover:bg-white transition-colors"
                >
                  Return to Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIsSubmitted(false);
                    resetCreativeDraft();
                    setCurrentStep(1);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#E3E8F2] text-xs font-semibold text-[#0B1A3E] hover:bg-[#FFFFFF]"
                >
                  Create Another Campaign
                </button>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM NAVIGATION ACTIONS */}
        {!isSubmitted && (
          <div className="sticky bottom-0 z-20 -mx-1 px-1 flex items-center justify-between py-3 border-t border-[#E3E8F2] mt-6 bg-[#F5F6FC]/95 backdrop-blur-[2px]">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStep(currentStep - 1)}
                className="px-5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#E3E8F2] text-[#0B1A3E] text-sm font-semibold hover:border-[#0867E8] transition-colors cursor-pointer"
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="px-5 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#E3E8F2] text-[#0B1A3E] text-sm font-semibold hover:border-[#0867E8] transition-colors cursor-pointer"
              >
                Back
              </button>
            )}

            {currentStep < 6 ? (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 4 && !selectedCreative) {
                    setCreativeStepError("Generate or upload a creative and select it before continuing.");
                    setAiPanelOpen(true);
                    return;
                  }
                  setCreativeStepError(null);
                  setCurrentStep(currentStep + 1);
                }}
                className="px-6 py-2.5 rounded-lg bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                {currentStep === 1 && "Continue to Audience →"}
                {currentStep === 2 && "Continue to Budget →"}
                {currentStep === 3 && "Continue to AI Generate →"}
                {currentStep === 4 && "Continue to Creative Preview →"}
                {currentStep === 5 && "Continue to Review →"}
              </button>
            ) : (
              <button
                type="button"
                disabled={!reviewedChecked || submitting || totalBudget > availableWalletBalance}
                onClick={handleSubmitCampaign}
                className="px-6 py-2.5 rounded-lg bg-[#0867E8] hover:bg-[#0655C4] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                {submitting ? "Submitting..." : "Submit Campaign →"}
              </button>
            )}
          </div>
        )}
      </main>
    </AppShell>
  );
}
