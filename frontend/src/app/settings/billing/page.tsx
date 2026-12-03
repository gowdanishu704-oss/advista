"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { SettingsNav } from "@/components/settings/SettingsNav";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ShieldAlert,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { BillingProfile, WalletSummary } from "@/lib/billingStore";
import { useLocations } from "@/lib/useLocations";

export default function BillingSettingsPage() {
  const router = useRouter();

  // Loading & Saving states
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form field states
  const [billingName, setBillingName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [country, setCountry] = useState("India");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Wallet summary state
  const [wallet, setWallet] = useState<WalletSummary>({
    availableBalance: 15000,
    reservedBalance: 10000,
    totalBalance: 25000,
    currency: "INR",
  });

  // Initial reference to detect unsaved changes
  const [initialData, setInitialData] = useState<BillingProfile | null>(null);

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Unsaved changes confirmation dialog
  const [pendingNavigationHref, setPendingNavigationHref] = useState<string | null>(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  // Load authenticated billing details from backend
  const fetchBillingProfile = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/billing/profile");
      if (res.status === 401) {
        window.location.replace("/login?redirect=/settings/billing");
        return;
      }
      const data = await res.json();
      if (data.success && data.billing) {
        const b: BillingProfile = data.billing;
        setInitialData(b);
        setBillingName(b.billingName || "Alex Marketing Studio");
        setBillingEmail(b.billingEmail || "billing@alexmarketing.in");
        setGstin(b.gstin || "29ABCDE1234F1Z5");
        setCountry(b.country || "India");
        setAddressLine1(b.addressLine1 || "24 Park Street");
        setCity(b.city || "Bengaluru");
        setState(b.state || "Karnataka");
        setPostalCode(b.postalCode || "560001");

        if (data.wallet) {
          setWallet(data.wallet);
        }
      } else {
        setErrorMessage(data.error?.message || "Failed to load billing details");
      }
    } catch (err) {
      console.error("Error loading billing details:", err);
      setErrorMessage("Network error while connecting to billing service");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingProfile();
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
      billingName.trim() !== initialData.billingName ||
      billingEmail.trim() !== initialData.billingEmail ||
      gstin.trim() !== initialData.gstin ||
      country.trim() !== initialData.country ||
      addressLine1.trim() !== initialData.addressLine1 ||
      city.trim() !== initialData.city ||
      state.trim() !== initialData.state ||
      postalCode.trim() !== initialData.postalCode
    );
  }, [
    billingName,
    billingEmail,
    gstin,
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
    setBillingName(initialData.billingName);
    setBillingEmail(initialData.billingEmail);
    setGstin(initialData.gstin);
    setCountry(initialData.country);
    setAddressLine1(initialData.addressLine1);
    setCity(initialData.city);
    setState(initialData.state);
    setPostalCode(initialData.postalCode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Submit and save billing details
  const handleSaveBilling = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Client-side validations
    if (!billingName.trim()) {
      setErrorMessage("Billing Name is required.");
      return;
    }
    if (!billingEmail.trim()) {
      setErrorMessage("Billing Email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
      setErrorMessage("Please enter a valid billing email address.");
      return;
    }
    if (gstin.trim()) {
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim().toUpperCase())) {
        setErrorMessage("Please enter a valid 15-character GSTIN format (e.g. 29ABCDE1234F1Z5).");
        return;
      }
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
      const res = await fetch("/api/v1/billing/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billingName: billingName.trim(),
          billingEmail: billingEmail.trim(),
          gstin: gstin.trim().toUpperCase(),
          country: country.trim(),
          addressLine1: addressLine1.trim(),
          city: city.trim(),
          state: state.trim(),
          postalCode: postalCode.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.billing) {
        setInitialData(data.billing);
        setSuccessMessage("Billing details saved successfully!");
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Failed to save billing details.");
      }
    } catch (err) {
      console.error("Save billing error:", err);
      setErrorMessage("Network error while saving billing details. Please retry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell>
      <main className="page-container flex-1">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E3E8F2] mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1A3E]">
              Settings
            </h1>
            <p className="text-sm text-[#687184] mt-1">
              Manage your account and preferences.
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

          {/* Right Column: Billing Information & Bottom Cards */}
          <div className="flex-1 w-full min-w-0 space-y-5">
            {/* Main Header */}
            <div>
              <h2 className="text-xl font-bold text-[#0B1A3E]">Billing Preferences</h2>
              <p className="text-sm text-[#687184] mt-0.5">
                Manage your invoice details and billing contact.
              </p>
            </div>

            {/* Card 1: Billing Information Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#687184]">
                  <Loader2 className="w-8 h-8 animate-spin text-[#0867E8]" />
                  <p className="text-sm font-medium">Loading billing details...</p>
                </div>
              ) : (
                <form onSubmit={handleSaveBilling}>
                  {/* Section 1: Billing Information */}
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-[#0B1A3E] mb-4">
                      Billing Information
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                      {/* Billing Name */}
                      <div>
                        <label
                          htmlFor="billingName"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Billing Name
                        </label>
                        <input
                          id="billingName"
                          type="text"
                          value={billingName}
                          onChange={(e) => setBillingName(e.target.value)}
                          placeholder="Alex Marketing Studio"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Billing Email */}
                      <div>
                        <label
                          htmlFor="billingEmail"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Billing Email
                        </label>
                        <input
                          id="billingEmail"
                          type="email"
                          value={billingEmail}
                          onChange={(e) => setBillingEmail(e.target.value)}
                          placeholder="billing@alexmarketing.in"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* GSTIN (Optional) */}
                      <div>
                        <label
                          htmlFor="gstin"
                          className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          GSTIN (Optional)
                        </label>
                        <input
                          id="gstin"
                          type="text"
                          value={gstin}
                          onChange={(e) => setGstin(e.target.value.toUpperCase())}
                          placeholder="29ABCDE1234F1Z5"
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all uppercase"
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

                  {/* Section 2: Billing Address */}
                  <div className="mt-6">
                    <h3 className="text-sm sm:text-base font-semibold text-[#0B1A3E] mb-4">
                      Billing Address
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

                  {/* Actions Row: Cancel & Save Billing Details */}
                  <div className="pt-8 mt-6 flex items-center justify-end gap-3 border-t border-[#E3E8F2]/60">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={isSaving}
                      className="px-5 py-2.5 border border-[#E3E8F2] bg-white text-[#0B1A3E] rounded-xl text-sm font-medium hover:bg-gray-50 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-6 py-2.5 bg-[#0867E8] hover:bg-[#0655C4] text-white rounded-xl text-sm font-medium transition-all shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Save Billing Details</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Bottom Row: Invoices & Payments and Wallet Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {/* Card 2: Invoices & Payments */}
              <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0B1A3E]">
                    Invoices &amp; Payments
                  </h3>
                  <p className="text-xs sm:text-sm text-[#687184] mt-1 mb-5">
                    View invoices and wallet transactions.
                  </p>
                </div>

                <div>
                  <Link
                    href="/wallet"
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0867E8] text-[#0867E8] rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#E9F2FF] transition-all"
                  >
                    <span>View Billing History</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* Card 3: Wallet */}
              <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0B1A3E]">Wallet</h3>
                  <p className="text-xs text-[#687184] mt-1">Available Balance</p>
                  <p className="text-xl sm:text-2xl font-bold text-[#0B1A3E] mt-0.5 mb-5">
                    ₹{wallet.availableBalance.toLocaleString("en-IN")}
                  </p>
                </div>

                <div>
                  <Link
                    href="/wallet"
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0867E8] text-[#0867E8] rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#E9F2FF] transition-all"
                  >
                    <span>Go to Wallet</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Unsaved Changes Confirmation Modal */}
        {showUnsavedModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center gap-3 text-amber-600 mb-3">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <h4 className="text-lg font-bold text-[#0B1A3E]">Unsaved Changes</h4>
              </div>
              <p className="text-sm text-[#687184] leading-relaxed mb-6">
                You have unsaved changes in your billing preferences. Leaving this page will discard your modifications. Do you wish to proceed?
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
