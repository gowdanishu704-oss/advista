"use client";

import React, { useState, useEffect, useMemo } from "react";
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
} from "lucide-react";
import { NotificationPreferences } from "@/lib/notificationsStore";

// Reusable Switch Component
function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#0867E8] focus:ring-offset-2 ${
        checked ? "bg-[#0867E8]" : "bg-gray-200"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function NotificationsSettingsPage() {
  const router = useRouter();

  // Loading & Saving states
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Preference form states
  const [campaignSubmitted, setCampaignSubmitted] = useState(true);
  const [campaignStatusChanges, setCampaignStatusChanges] = useState(true);
  const [campaignDeliveryIssues, setCampaignDeliveryIssues] = useState(true);
  const [newLeads, setNewLeads] = useState(true);
  const [lowWalletBalance, setLowWalletBalance] = useState(true);
  const [accountConnectionIssues, setAccountConnectionIssues] = useState(true);
  const [lowBalanceThreshold, setLowBalanceThreshold] = useState("5,000");

  // Initial loaded data to detect dirty edits
  const [initialPrefs, setInitialPrefs] = useState<NotificationPreferences | null>(null);

  // Notifications feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Unsaved changes confirmation dialog
  const [pendingNavigationHref, setPendingNavigationHref] = useState<string | null>(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  // Load preferences from backend
  const fetchPreferences = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/notifications/preferences");
      if (res.status === 401) {
        window.location.replace("/login?redirect=/settings/notifications");
        return;
      }
      const data = await res.json();
      if (data.success && data.preferences) {
        const p = data.preferences;
        setInitialPrefs(p);
        setCampaignSubmitted(p.campaignSubmitted);
        setCampaignStatusChanges(p.campaignStatusChanges);
        setCampaignDeliveryIssues(p.campaignDeliveryIssues);
        setNewLeads(p.newLeads);
        setLowWalletBalance(p.lowWalletBalance);
        setAccountConnectionIssues(p.accountConnectionIssues);
        setLowBalanceThreshold(p.lowBalanceThreshold.toLocaleString("en-IN"));
      } else {
        setErrorMessage(data.error?.message || "Failed to load preferences");
      }
    } catch (err) {
      console.error("Error loading notification preferences:", err);
      setErrorMessage("Network error while connecting to notification service");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPreferences();
  }, []);

  // Compute clean numeric threshold
  const numericThreshold = useMemo(() => {
    const cleaned = lowBalanceThreshold.replace(/[^\d]/g, "");
    return cleaned ? parseInt(cleaned, 10) : 0;
  }, [lowBalanceThreshold]);

  // Track if any preference differs from initial state
  const isDirty = useMemo(() => {
    if (!initialPrefs) return false;
    return (
      campaignSubmitted !== initialPrefs.campaignSubmitted ||
      campaignStatusChanges !== initialPrefs.campaignStatusChanges ||
      campaignDeliveryIssues !== initialPrefs.campaignDeliveryIssues ||
      newLeads !== initialPrefs.newLeads ||
      lowWalletBalance !== initialPrefs.lowWalletBalance ||
      accountConnectionIssues !== initialPrefs.accountConnectionIssues ||
      numericThreshold !== initialPrefs.lowBalanceThreshold
    );
  }, [
    campaignSubmitted,
    campaignStatusChanges,
    campaignDeliveryIssues,
    newLeads,
    lowWalletBalance,
    accountConnectionIssues,
    numericThreshold,
    initialPrefs,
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
    if (!initialPrefs) return;
    setCampaignSubmitted(initialPrefs.campaignSubmitted);
    setCampaignStatusChanges(initialPrefs.campaignStatusChanges);
    setCampaignDeliveryIssues(initialPrefs.campaignDeliveryIssues);
    setNewLeads(initialPrefs.newLeads);
    setLowWalletBalance(initialPrefs.lowWalletBalance);
    setAccountConnectionIssues(initialPrefs.accountConnectionIssues);
    setLowBalanceThreshold(initialPrefs.lowBalanceThreshold.toLocaleString("en-IN"));
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Submit and save preferences
  const handleSavePreferences = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (isNaN(numericThreshold) || numericThreshold < 0) {
      setErrorMessage("Please enter a valid positive threshold amount.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignSubmitted,
          campaignStatusChanges,
          campaignDeliveryIssues,
          newLeads,
          lowWalletBalance,
          accountConnectionIssues,
          lowBalanceThreshold: numericThreshold,
          inAppEnabled: true,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.preferences) {
        const p = data.preferences;
        setInitialPrefs(p);
        setLowBalanceThreshold(p.lowBalanceThreshold.toLocaleString("en-IN"));
        setSuccessMessage("Notification preferences saved successfully!");
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Failed to save preferences.");
      }
    } catch (err) {
      console.error("Save notification preferences error:", err);
      setErrorMessage("Network error while saving preferences. Please retry.");
    } finally {
      setIsSaving(false);
    }
  };

  // Format currency on input change
  const handleThresholdChange = (val: string) => {
    const digits = val.replace(/[^\d]/g, "");
    if (!digits) {
      setLowBalanceThreshold("");
      return;
    }
    const num = parseInt(digits, 10);
    setLowBalanceThreshold(num.toLocaleString("en-IN"));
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

          {/* Right Column: Notification Preferences */}
          <div className="flex-1 w-full min-w-0 space-y-5">
            {/* Header with In-app Notifications Pill */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#0B1A3E]">Notifications</h2>
                <p className="text-sm text-[#687184] mt-0.5">
                  Choose the updates you want to receive.
                </p>
              </div>

              {/* In-app notifications Enabled pill */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E3E8F2] rounded-xl bg-white shadow-2xs text-xs font-medium text-[#0B1A3E] self-start sm:self-auto">
                <span className="text-[#687184]">In-app notifications</span>
                <span className="px-2 py-0.5 bg-[#E4F7EC] text-[#16865C] font-semibold rounded-md border border-[#C2EBD6] text-[11px]">
                  Enabled
                </span>
              </div>
            </div>

            {/* Main Card: Notification Preferences */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#687184]">
                  <Loader2 className="w-8 h-8 animate-spin text-[#0867E8]" />
                  <p className="text-sm font-medium">Loading preferences...</p>
                </div>
              ) : (
                <form onSubmit={handleSavePreferences}>
                  <h3 className="text-base font-bold text-[#0B1A3E] mb-6">
                    Notification Preferences
                  </h3>

                  {/* Section A — Campaign Updates */}
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-3 uppercase tracking-wider">
                      Campaign Updates
                    </h4>

                    <div className="divide-y divide-[#E3E8F2]/60 space-y-3 pt-1">
                      {/* Campaign Submitted */}
                      <div className="flex items-center justify-between pt-2">
                        <div>
                          <p className="font-semibold text-sm text-[#0B1A3E]">
                            Campaign submitted
                          </p>
                          <p className="text-xs text-[#687184] mt-0.5">
                            When a campaign is successfully submitted
                          </p>
                        </div>
                        <ToggleSwitch
                          id="campaignSubmitted"
                          checked={campaignSubmitted}
                          onChange={setCampaignSubmitted}
                        />
                      </div>

                      {/* Campaign Status Changes */}
                      <div className="flex items-center justify-between pt-3">
                        <div>
                          <p className="font-semibold text-sm text-[#0B1A3E]">
                            Campaign status changes
                          </p>
                          <p className="text-xs text-[#687184] mt-0.5">
                            Approval, rejection, pause or completion
                          </p>
                        </div>
                        <ToggleSwitch
                          id="campaignStatusChanges"
                          checked={campaignStatusChanges}
                          onChange={setCampaignStatusChanges}
                        />
                      </div>

                      {/* Campaign Delivery Issues */}
                      <div className="flex items-center justify-between pt-3">
                        <div>
                          <p className="font-semibold text-sm text-[#0B1A3E]">
                            Campaign delivery issues
                          </p>
                          <p className="text-xs text-[#687184] mt-0.5">
                            When a campaign needs attention
                          </p>
                        </div>
                        <ToggleSwitch
                          id="campaignDeliveryIssues"
                          checked={campaignDeliveryIssues}
                          onChange={setCampaignDeliveryIssues}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section B — Leads */}
                  <div className="mt-6">
                    <h4 className="text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-3 uppercase tracking-wider">
                      Leads
                    </h4>

                    <div className="pt-1">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm text-[#0B1A3E]">
                            New leads
                          </p>
                          <p className="text-xs text-[#687184] mt-0.5">
                            When a new lead is received
                          </p>
                        </div>
                        <ToggleSwitch
                          id="newLeads"
                          checked={newLeads}
                          onChange={setNewLeads}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section C — Wallet & Account */}
                  <div className="mt-6">
                    <h4 className="text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-3 uppercase tracking-wider">
                      Wallet &amp; Account
                    </h4>

                    <div className="divide-y divide-[#E3E8F2]/60 space-y-3 pt-1">
                      {/* Low Wallet Balance */}
                      <div className="flex items-center justify-between pt-2">
                        <div>
                          <p className="font-semibold text-sm text-[#0B1A3E]">
                            Low wallet balance
                          </p>
                          <p className="text-xs text-[#687184] mt-0.5">
                            When your available funds fall below your alert amount
                          </p>
                        </div>
                        <ToggleSwitch
                          id="lowWalletBalance"
                          checked={lowWalletBalance}
                          onChange={setLowWalletBalance}
                        />
                      </div>

                      {/* Account Connection Issues */}
                      <div className="flex items-center justify-between pt-3">
                        <div>
                          <p className="font-semibold text-sm text-[#0B1A3E]">
                            Account connection issues
                          </p>
                          <p className="text-xs text-[#687184] mt-0.5">
                            When Facebook, Instagram or WhatsApp needs reconnection
                          </p>
                        </div>
                        <ToggleSwitch
                          id="accountConnectionIssues"
                          checked={accountConnectionIssues}
                          onChange={setAccountConnectionIssues}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Low Balance Alert Threshold Box */}
                  <div className="mt-6 p-4 sm:p-5 bg-[#E9F2FF] border border-[#E3E8F2] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#0B1A3E]">
                        Low balance alert threshold
                      </p>
                      <p className="text-xs text-[#687184] mt-0.5">
                        Alerts only; does not add funds
                      </p>
                    </div>

                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#0B1A3E]">
                        ₹
                      </span>
                      <input
                        id="lowBalanceThreshold"
                        type="text"
                        value={lowBalanceThreshold}
                        onChange={(e) => handleThresholdChange(e.target.value)}
                        placeholder="5,000"
                        className="w-full sm:w-36 pl-7 pr-3.5 py-2 bg-white border border-[#E3E8F2] rounded-xl text-sm font-medium text-[#0B1A3E] text-left focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Bottom Action Buttons: Cancel & Save Preferences */}
                  <div className="pt-8 mt-6 flex items-center justify-end gap-3 border-t border-[#E3E8F2]/60">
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
                      <span>Save Preferences</span>
                    </button>
                  </div>
                </form>
              )}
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
                You have unsaved changes in your notification preferences. Leaving this page will discard your modifications. Do you wish to proceed?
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
