"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { SettingsNav } from "@/components/settings/SettingsNav";
import {
  Shield,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ShieldAlert,
  ChevronDown,
} from "lucide-react";
import {
  SUPPORTED_INDUSTRIES,
} from "@/lib/businessConstants";
import { useLocations } from "@/lib/useLocations";

interface BusinessProfileData {
  id: string;
  businessName: string;
  industry: string;
  businessEmail: string;
  businessPhone: string;
  website: string;
  country: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  verificationStatus: "unverified" | "pending" | "verified";
}

export default function BusinessSettingsPage() {
  const router = useRouter();

  // Loading & submission states
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form field states
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [country, setCountry] = useState("India");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Initial reference to detect unsaved changes
  const [initialData, setInitialData] = useState<BusinessProfileData | null>(null);

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Unsaved changes dialog
  const [pendingNavigationHref, setPendingNavigationHref] = useState<string | null>(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  // Demo Mode controls state
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isDemoActionBusy, setIsDemoActionBusy] = useState(false);
  const [showResetDemoConfirm, setShowResetDemoConfirm] = useState(false);

  // Check if session is Demo Mode
  useEffect(() => {
    fetch("/api/v1/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        const email = (d?.user?.email || "").toLowerCase();
        const id = d?.user?.id || "";
        if (id === "usr_demo_client_dev" || id === "usr_demo_102" || email.startsWith("demo@")) {
          setIsDemoMode(true);
        }
      })
      .catch(() => null);
  }, []);

  // Load authenticated business details from backend
  const fetchBusinessProfile = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/business/profile", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/settings/business");
        return;
      }

      const data = await res.json();
      if (data.success && data.business) {
        const b = data.business;
        const profileObj: BusinessProfileData = {
          id: b.id,
          businessName: b.businessName || "Alex Marketing Studio",
          industry: b.industry || "Marketing & Advertising",
          businessEmail: b.businessEmail || "hello@alexmarketing.in",
          businessPhone: b.businessPhone || "+91 98765 43210",
          website: b.website || "www.alexmarketing.in",
          country: b.country || "India",
          addressLine1: b.addressLine1 || "24 Park Street",
          city: b.city || "Bengaluru",
          state: b.state || "Karnataka",
          postalCode: b.postalCode || "560001",
          verificationStatus: b.verificationStatus || "unverified",
        };

        setInitialData(profileObj);
        setBusinessName(profileObj.businessName);
        setIndustry(profileObj.industry);
        setBusinessEmail(profileObj.businessEmail);
        setBusinessPhone(profileObj.businessPhone);
        setWebsite(profileObj.website);
        setCountry(profileObj.country);
        setAddressLine1(profileObj.addressLine1);
        setCity(profileObj.city);
        setState(profileObj.state);
        setPostalCode(profileObj.postalCode);
      } else {
        setErrorMessage(data.error?.message || "Failed to load business details");
      }
    } catch (err) {
      console.error("Error fetching business profile:", err);
      setErrorMessage("Network error while connecting to business service");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(() => fetchBusinessProfile());
  }, []);

  // Compute available countries, states, and cities from global locations dataset
  const {
    countries: availableCountries,
    states: availableStates,
    cities: availableCities,
    isLoadingStates,
    isLoadingCities,
    selectCountry,
    selectState,
  } = useLocations({ country, state });

  // Track if any form value differs from initial backend data
  const isDirty = useMemo(() => {
    if (!initialData) return false;
    return (
      businessName.trim() !== initialData.businessName ||
      industry.trim() !== initialData.industry ||
      businessEmail.trim() !== initialData.businessEmail ||
      businessPhone.trim() !== initialData.businessPhone ||
      website.trim() !== initialData.website ||
      country.trim() !== initialData.country ||
      addressLine1.trim() !== initialData.addressLine1 ||
      city.trim() !== initialData.city ||
      state.trim() !== initialData.state ||
      postalCode.trim() !== initialData.postalCode
    );
  }, [
    businessName,
    industry,
    businessEmail,
    businessPhone,
    website,
    country,
    addressLine1,
    city,
    state,
    postalCode,
    initialData,
  ]);

  // Tab unload warning if unsaved
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Handle navigation interception for SettingsNav
  const handleBeforeNavigate = (nextHref: string): boolean => {
    if (isDirty) {
      setPendingNavigationHref(nextHref);
      setShowUnsavedModal(true);
      return false;
    }
    return true;
  };

  const handleDiscardAndNavigate = () => {
    setShowUnsavedModal(false);
    if (pendingNavigationHref) {
      router.push(pendingNavigationHref);
    }
  };

  // Cancel / Restore last saved values
  const handleCancel = () => {
    if (!initialData) return;
    setBusinessName(initialData.businessName);
    setIndustry(initialData.industry);
    setBusinessEmail(initialData.businessEmail);
    setBusinessPhone(initialData.businessPhone);
    setWebsite(initialData.website);
    setCountry(initialData.country);
    setAddressLine1(initialData.addressLine1);
    setCity(initialData.city);
    setState(initialData.state);
    setPostalCode(initialData.postalCode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Submit and save business details
  const handleSaveBusiness = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Client-side validations
    if (!businessName.trim()) {
      setErrorMessage("Business Name is required.");
      return;
    }
    if (!industry.trim()) {
      setErrorMessage("Please select an industry category.");
      return;
    }
    if (!businessEmail.trim()) {
      setErrorMessage("Business Email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())) {
      setErrorMessage("Please enter a valid business email address.");
      return;
    }
    if (!businessPhone.trim()) {
      setErrorMessage("Business Phone is required.");
      return;
    }
    if (!country.trim()) {
      setErrorMessage("Country is required.");
      return;
    }
    if (!addressLine1.trim()) {
      setErrorMessage("Address Line 1 is required.");
      return;
    }
    if (!city.trim()) {
      setErrorMessage("City is required.");
      return;
    }
    if (!state.trim()) {
      setErrorMessage("State / Province is required.");
      return;
    }
    if (!postalCode.trim()) {
      setErrorMessage("Postal Code is required.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/business/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          industry: industry.trim(),
          businessEmail: businessEmail.trim(),
          businessPhone: businessPhone.trim(),
          website: website.trim(),
          country: country.trim(),
          addressLine1: addressLine1.trim(),
          city: city.trim(),
          state: state.trim(),
          postalCode: postalCode.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.business) {
        const b = data.business;
        const updatedObj: BusinessProfileData = {
          id: b.id,
          businessName: b.businessName,
          industry: b.industry,
          businessEmail: b.businessEmail,
          businessPhone: b.businessPhone,
          website: b.website,
          country: b.country,
          addressLine1: b.addressLine1,
          city: b.city,
          state: b.state,
          postalCode: b.postalCode,
          verificationStatus: b.verificationStatus,
        };

        setInitialData(updatedObj);
        setSuccessMessage("Business details saved successfully!");
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Failed to save business details.");
      }
    } catch (err) {
      console.error("Save business profile error:", err);
      setErrorMessage("Network error while saving business details. Please retry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell>
      {/* Main Content Area */}
      <main className="page-container flex-1">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E3E8F2] mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
              Settings
            </h1>
            <p className="text-sm text-[#687184] mt-1">
              Manage your account and preferences
            </p>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <UserProfileDropdown className="hidden lg:inline-block" />
          </div>
        </div>

        {/* Global Feedback Notifications */}
        {successMessage && (
          <div className="mb-6 flex items-center justify-between gap-3 p-4 bg-[#E4F7EC] border border-[#C2EBD6] text-[#16865C] rounded-xl text-sm font-medium animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-[#16865C] hover:opacity-70 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 flex items-center justify-between gap-3 p-4 bg-[#FDEBEC] border border-[#DC3545/30] text-[#DC3545] rounded-xl text-sm font-medium animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-[#DC3545] hover:opacity-70 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Two-Column Layout */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Left Column: Reusable Settings Secondary Navigation */}
          <SettingsNav onBeforeNavigate={handleBeforeNavigate} />

          {/* Right Column: Business Profile Form & Verification Card */}
          <div className="flex-1 w-full min-w-0 space-y-5">
            {/* Card 1: Business Profile Form */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#687184]">
                  <Loader2 className="w-8 h-8 animate-spin text-[#0867E8]" />
                  <p className="text-sm font-medium">Loading business profile...</p>
                </div>
              ) : (
                <form onSubmit={handleSaveBusiness}>
                  {/* Card Header */}
                  <div>
                    <h2 className="text-xl font-bold text-[#0B1A3E]">Business Profile</h2>
                    <p className="text-sm text-[#687184] mt-0.5">
                      Manage the business information used across your campaigns.
                    </p>
                  </div>

                  {/* Section 1: Business Information */}
                  <div className="mt-6">
                    <h3 className="text-sm sm:text-base font-semibold text-[#0B1A3E] mb-4">
                      Business Information
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                      {/* Business Name */}
                      <div>
                        <label
                          htmlFor="businessName"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Business Name
                        </label>
                        <input
                          id="businessName"
                          type="text"
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Alex Marketing Studio"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Industry */}
                      <div>
                        <label
                          htmlFor="industry"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Industry
                        </label>
                        <div className="relative">
                          <select
                            id="industry"
                            value={industry}
                            onChange={(e) => setIndustry(e.target.value)}
                            required
                            className="w-full appearance-none px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all cursor-pointer pr-10"
                          >
                            <option value="" disabled>
                              Select industry
                            </option>
                            {SUPPORTED_INDUSTRIES.map((ind) => (
                              <option key={ind} value={ind}>
                                {ind}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      {/* Business Email */}
                      <div>
                        <label
                          htmlFor="businessEmail"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Business Email
                        </label>
                        <input
                          id="businessEmail"
                          type="email"
                          value={businessEmail}
                          onChange={(e) => setBusinessEmail(e.target.value)}
                          placeholder="hello@alexmarketing.in"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Business Phone */}
                      <div>
                        <label
                          htmlFor="businessPhone"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Business Phone
                        </label>
                        <input
                          id="businessPhone"
                          type="tel"
                          value={businessPhone}
                          onChange={(e) => setBusinessPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Website */}
                      <div>
                        <label
                          htmlFor="website"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Website
                        </label>
                        <input
                          id="website"
                          type="text"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="www.alexmarketing.in"
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Country */}
                      <div>
                        <label
                          htmlFor="country"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Country
                        </label>
                        <div className="relative">
                          <select
                            id="country"
                            value={country}
                            onChange={(e) =>
                              selectCountry(e.target.value, {
                                onCountry: setCountry,
                                onState: setState,
                                onCity: setCity,
                              })
                            }
                            required
                            className="w-full appearance-none px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all cursor-pointer pr-10"
                          >
                            {!availableCountries.some((c) => c.name === country) && country && (
                              <option value={country}>{country}</option>
                            )}
                            {availableCountries.map((c) => (
                              <option key={c.code} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Business Address */}
                  <div className="mt-6">
                    <h3 className="text-sm sm:text-base font-semibold text-[#0B1A3E] mb-4">
                      Business Address
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                      {/* Address Line 1 */}
                      <div>
                        <label
                          htmlFor="addressLine1"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Address Line 1
                        </label>
                        <input
                          id="addressLine1"
                          type="text"
                          value={addressLine1}
                          onChange={(e) => setAddressLine1(e.target.value)}
                          placeholder="24 Park Street"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* City */}
                      <div>
                        <label
                          htmlFor="city"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          City
                        </label>
                        <div className="relative">
                          {isLoadingCities ? (
                            <>
                              <select
                                id="city"
                                value={city}
                                disabled
                                className="w-full appearance-none px-3.5 py-2.5 bg-gray-50 border border-[#E3E8F2] rounded-xl text-sm text-[#687184] pr-10"
                              >
                                <option value={city}>{city || "Loading cities..."}</option>
                              </select>
                              <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </>
                          ) : availableCities.length > 0 ? (
                            <>
                              <select
                                id="city"
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                required
                                className="w-full appearance-none px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all cursor-pointer pr-10"
                              >
                                <option value="" disabled>
                                  Select City
                                </option>
                                {!availableCities.includes(city) && city && (
                                  <option value={city}>{city}</option>
                                )}
                                {availableCities.map((ct) => (
                                  <option key={ct} value={ct}>
                                    {ct}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </>
                          ) : (
                            <input
                              id="city"
                              type="text"
                              value={city}
                              onChange={(e) => setCity(e.target.value)}
                              placeholder="Bengaluru"
                              required
                              className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                            />
                          )}
                        </div>
                      </div>

                      {/* State */}
                      <div>
                        <label
                          htmlFor="state"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          State
                        </label>
                        <div className="relative">
                          {isLoadingStates ? (
                            <>
                              <select
                                id="state"
                                value={state}
                                disabled
                                className="w-full appearance-none px-3.5 py-2.5 bg-gray-50 border border-[#E3E8F2] rounded-xl text-sm text-[#687184] pr-10"
                              >
                                <option value={state}>{state || "Loading states..."}</option>
                              </select>
                              <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </>
                          ) : availableStates.length > 0 ? (
                            <>
                              <select
                                id="state"
                                value={state}
                                onChange={(e) =>
                                  selectState(country, e.target.value, {
                                    onState: setState,
                                    onCity: setCity,
                                  })
                                }
                                required
                                className="w-full appearance-none px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all cursor-pointer pr-10"
                              >
                                <option value="" disabled>
                                  Select State
                                </option>
                                {!availableStates.includes(state) && state && (
                                  <option value={state}>{state}</option>
                                )}
                                {availableStates.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 text-[#687184] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </>
                          ) : (
                            <input
                              id="state"
                              type="text"
                              value={state}
                              onChange={(e) => setState(e.target.value)}
                              placeholder="State or Province"
                              required
                              className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                            />
                          )}
                        </div>
                      </div>

                      {/* Postal Code */}
                      <div>
                        <label
                          htmlFor="postalCode"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Postal Code
                        </label>
                        <input
                          id="postalCode"
                          type="text"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="560001"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions Row: Cancel & Save Business Details */}
                  <div className="pt-8 mt-6 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={isSaving}
                      className="px-5 py-2.5 border border-[#E3E8F2] bg-white text-[#0B1A3E] rounded-xl text-sm font-medium hover:bg-gray-50 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-6 py-2.5 bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] text-white rounded-xl text-sm font-medium transition-all shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{isSaving ? "Saving..." : "Save Business Details"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Card 2: Business Verification Information Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-xs flex items-center gap-4">
              <div className="text-[#0867E8] shrink-0">
                <Shield className="w-6 h-6 stroke-[1.75]" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-[#0B1A3E]">
                  Business verification
                </h3>
                <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
                  Business details may be used to verify your advertising account.
                </p>
              </div>
            </div>

            {/* Card 3: Demo Mode Controls (Strictly Visible in Demo Mode) */}
            {isDemoMode && (
              <div
                id="demo-controls"
                className="bg-[#FFFFFF] border border-[#0867E8]/25 rounded-[14px] p-5 sm:p-6 shadow-xs space-y-4"
              >
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E9F2FF] text-[#0867E8]">
                    DEMO MODE CONTROLS
                  </span>
                  <h3 className="text-base font-bold text-[#0B1A3E] mt-2">
                    Manage Local Demo Workspace
                  </h3>
                  <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
                    Seed sample campaigns, simulate delivery/leads, or reset your Demo Mode data back to clean defaults.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isDemoActionBusy}
                    onClick={async () => {
                      setIsDemoActionBusy(true);
                      setErrorMessage(null);
                      try {
                        const r = await fetch("/api/v1/demo/seed", { method: "POST" });
                        const d = await r.json();
                        if (r.ok && d.success) {
                          setSuccessMessage(d.message || "Demo workspace seed verified.");
                        } else {
                          setErrorMessage(d?.error?.message || "Failed to seed demo data.");
                        }
                      } finally {
                        setIsDemoActionBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl border border-[#E3E8F2] bg-[#F5F6FC] hover:bg-[#E9F2FF] text-xs sm:text-sm font-semibold text-[#0B1A3E] cursor-pointer disabled:opacity-50"
                  >
                    Seed Demo Data
                  </button>

                  <button
                    type="button"
                    disabled={isDemoActionBusy}
                    onClick={async () => {
                      setIsDemoActionBusy(true);
                      setErrorMessage(null);
                      try {
                        const r = await fetch("/api/v1/demo/simulate", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({}),
                        });
                        const d = await r.json();
                        if (r.ok && d.success) {
                          window.dispatchEvent(new Event("advista_notifications_updated"));
                          setSuccessMessage(
                            `Simulated ₹${d.addedSpendRupees?.toLocaleString("en-IN")} spend & ${d.newLeads?.length || 0} lead(s) on "${d.campaign?.name}".`
                          );
                        } else {
                          setErrorMessage(d?.error?.message || "No active campaigns to simulate.");
                        }
                      } finally {
                        setIsDemoActionBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0867E8] hover:bg-[#0655C4] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Simulate Campaign Activity &amp; Leads
                  </button>

                  <button
                    type="button"
                    disabled={isDemoActionBusy}
                    onClick={() => setShowResetDemoConfirm(true)}
                    className="px-4 py-2 rounded-xl border border-[#DC3545]/30 bg-[#FDEBEC] hover:bg-[#FAD6D8] text-[#DC3545] text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Reset Demo Data
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Reset Demo Data Confirmation Modal */}
        {showResetDemoConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center gap-3 text-[#DC3545]">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <h4 className="text-lg font-bold text-[#0B1A3E]">Reset Demo Data?</h4>
              </div>
              <p className="text-sm text-[#687184] leading-relaxed">
                This will restore your Demo Wallet (₹15,000 available), Demo Campaigns, Demo Leads, AI Smart Campaigns, and Connections back to their original starting state. Live accounts are unaffected.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDemoActionBusy}
                  onClick={() => setShowResetDemoConfirm(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDemoActionBusy}
                  onClick={async () => {
                    setIsDemoActionBusy(true);
                    try {
                      const r = await fetch("/api/v1/demo/reset", { method: "POST" });
                      const d = await r.json();
                      if (r.ok && d.success) {
                        setShowResetDemoConfirm(false);
                        await fetchBusinessProfile();
                        window.dispatchEvent(new Event("advista_notifications_updated"));
                        setSuccessMessage(d.message || "Demo data reset cleanly.");
                      } else {
                        setErrorMessage(d?.error?.message || "Failed to reset demo data.");
                      }
                    } finally {
                      setIsDemoActionBusy(false);
                    }
                  }}
                  className="px-4 py-2 text-sm font-semibold bg-[#DC3545] text-white rounded-xl hover:bg-[#B42318] cursor-pointer disabled:opacity-50"
                >
                  {isDemoActionBusy ? "Resetting..." : "Confirm Reset"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Unsaved Changes Confirmation Modal */}
        {showUnsavedModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center gap-3 text-amber-600 mb-3">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <h4 className="text-lg font-bold text-[#0B1A3E]">Unsaved Changes</h4>
              </div>
              <p className="text-sm text-[#687184] leading-relaxed mb-6">
                You have unsaved changes in your business profile. Leaving this page will discard your modifications. Do you wish to proceed?
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowUnsavedModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Stay on Page
                </button>
                <button
                  type="button"
                  onClick={handleDiscardAndNavigate}
                  className="px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl hover:bg-red-700 shadow-xs cursor-pointer"
                >
                  Discard &amp; Leave
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
