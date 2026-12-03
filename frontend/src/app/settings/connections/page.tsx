"use client";

import React, { useState, useEffect, useRef } from "react";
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
  RefreshCw,
  Trash2,
  Info,
  Check,
  MoreHorizontal,
} from "lucide-react";
import { ConnectedAccount, ChannelType, ConnectionStatus } from "@/lib/connectionsStore";

// Supported Country Codes with Phone Validation
interface CountryCodeConfig {
  code: string;
  country: string;
  label: string;
  digits: number;
  pattern: RegExp;
  error: string;
}

const COUNTRY_CODES: CountryCodeConfig[] = [
  {
    code: "+91",
    country: "IN",
    label: "+91",
    digits: 10,
    pattern: /^[6-9]\d{9}$/,
    error: "Please enter a valid 10-digit Indian phone number starting with 6-9.",
  },
  {
    code: "+1",
    country: "US",
    label: "+1",
    digits: 10,
    pattern: /^\d{10}$/,
    error: "Please enter a valid 10-digit US/Canada phone number.",
  },
  {
    code: "+44",
    country: "GB",
    label: "+44",
    digits: 10,
    pattern: /^\d{9,10}$/,
    error: "Please enter a valid 9-10 digit UK phone number.",
  },
  {
    code: "+971",
    country: "AE",
    label: "+971",
    digits: 9,
    pattern: /^\d{9}$/,
    error: "Please enter a valid 9-digit UAE phone number.",
  },
  {
    code: "+65",
    country: "SG",
    label: "+65",
    digits: 8,
    pattern: /^\d{8}$/,
    error: "Please enter a valid 8-digit Singapore phone number.",
  },
  {
    code: "+61",
    country: "AU",
    label: "+61",
    digits: 9,
    pattern: /^\d{9}$/,
    error: "Please enter a valid 9-digit Australian phone number.",
  },
  {
    code: "+49",
    country: "DE",
    label: "+49",
    digits: 11,
    pattern: /^\d{10,11}$/,
    error: "Please enter a valid German phone number.",
  },
  {
    code: "+33",
    country: "FR",
    label: "+33",
    digits: 9,
    pattern: /^\d{9}$/,
    error: "Please enter a valid 9-digit French phone number.",
  },
  {
    code: "+81",
    country: "JP",
    label: "+81",
    digits: 10,
    pattern: /^\d{10}$/,
    error: "Please enter a valid 10-digit Japanese phone number.",
  },
  {
    code: "+880",
    country: "BD",
    label: "+880",
    digits: 10,
    pattern: /^\d{10}$/,
    error: "Please enter a valid 10-digit Bangladesh phone number.",
  },
  {
    code: "+92",
    country: "PK",
    label: "+92",
    digits: 10,
    pattern: /^\d{10}$/,
    error: "Please enter a valid 10-digit Pakistan phone number.",
  },
  {
    code: "+234",
    country: "NG",
    label: "+234",
    digits: 10,
    pattern: /^\d{10}$/,
    error: "Please enter a valid 10-digit Nigerian phone number.",
  },
  {
    code: "+27",
    country: "ZA",
    label: "+27",
    digits: 9,
    pattern: /^\d{9}$/,
    error: "Please enter a valid 9-digit South African phone number.",
  },
  {
    code: "+55",
    country: "BR",
    label: "+55",
    digits: 11,
    pattern: /^\d{10,11}$/,
    error: "Please enter a valid Brazilian phone number.",
  },
];

// Brand Icons
function FacebookIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none">
      <circle cx="18" cy="18" r="18" fill="#1877F2" />
      <path
        d="M24.5 18H20.5V30H15.5V18H13V13.8H15.5V11C15.5 8.5 17 6 21 6C22.6 6 23.8 6.2 23.8 6.2L23.5 10.3C23.5 10.3 22.4 10.2 21.2 10.2C19.8 10.2 19.5 10.8 19.5 12V13.8H24.2L24.5 18Z"
        fill="white"
      />
    </svg>
  );
}

function InstagramIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none">
      <defs>
        <radialGradient id="ig-grad" cx="20%" cy="110%" r="130%">
          <stop offset="0%" stopColor="#ffc107" />
          <stop offset="20%" stopColor="#f44336" />
          <stop offset="40%" stopColor="#e91e63" />
          <stop offset="60%" stopColor="#9c27b0" />
          <stop offset="100%" stopColor="#673ab7" />
        </radialGradient>
      </defs>
      <rect width="36" height="36" rx="9" fill="url(#ig-grad)" />
      <rect x="8" y="8" width="20" height="20" rx="5.5" stroke="white" strokeWidth="2.2" />
      <circle cx="18" cy="18" r="4.5" stroke="white" strokeWidth="2.2" />
      <circle cx="23" cy="13" r="1.3" fill="white" />
    </svg>
  );
}

function WhatsAppIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none">
      <circle cx="18" cy="18" r="18" fill="#25D366" />
      <path
        d="M18.3 8C13 8 8.8 12.2 8.8 17.4C8.8 19.1 9.3 20.7 10.1 22.1L9 26.5L13.6 25.3C15 26.1 16.6 26.6 18.3 26.6C23.6 26.6 27.8 22.4 27.8 17.2C27.8 12.1 23.5 8 18.3 8ZM23.3 21.2C23.1 21.8 22.1 22.3 21.6 22.4C21.1 22.5 20.5 22.5 19.8 22.3C18.9 22 17.5 21.4 15.9 19.9C13.8 18 12.5 15.7 12.3 15.3C12.1 14.9 11.4 13.9 11.4 12.8C11.4 11.7 12 11.1 12.2 10.9C12.5 10.7 12.8 10.6 13.1 10.6C13.2 10.6 13.4 10.6 13.5 10.6C13.8 10.6 13.9 10.7 14.1 11.1C14.3 11.6 14.8 12.9 14.9 13.1C15 13.2 15 13.4 14.9 13.6C14.8 13.8 14.7 13.9 14.5 14.1C14.4 14.2 14.3 14.4 14.1 14.6C14 14.7 13.8 14.9 14 15.2C14.2 15.5 14.9 16.6 15.9 17.5C17.2 18.7 18.3 19.1 18.6 19.2C18.9 19.3 19.1 19.3 19.3 19.1C19.5 18.9 19.8 18.4 20.1 18C20.3 17.7 20.5 17.7 20.7 17.8C21 17.9 22.3 18.5 22.6 18.7C22.9 18.9 23.1 19 23.2 19.1C23.2 19.3 23.4 20.6 23.3 21.2Z"
        fill="white"
      />
    </svg>
  );
}

export default function AccountConnectionsPage() {
  const [connections, setConnections] = useState<ConnectedAccount[]>([]);
  const [, setIsLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Form input states
  const [facebookPageName, setFacebookPageName] = useState("");
  const [instagramUsername, setInstagramUsername] = useState("");
  const [whatsappCountryCode, setWhatsappCountryCode] = useState("+91");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modals state
  const [authModalChannel, setAuthModalChannel] = useState<ChannelType | null>(null);
  const [authModalAccountInput, setAuthModalAccountInput] = useState("");
  const [isAuthorizing, setIsAuthorizing] = useState(false);

  // Details Modal
  const [detailsAccount, setDetailsAccount] = useState<ConnectedAccount | null>(null);

  // Disconnect Confirmation Modal
  const [disconnectingAccount, setDisconnectingAccount] = useState<ConnectedAccount | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  // Single Actions Dropdown state
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  // Close actions menu when clicking outside or pressing Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) {
        setActiveActionMenuId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveActionMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Phone number validator
  const validatePhoneNumber = (rawNumber: string, code: string): string | null => {
    const digitsOnly = rawNumber.replace(/\D/g, "");
    if (!digitsOnly) {
      return "Business phone number is required";
    }
    const config = COUNTRY_CODES.find((c) => c.code === code);
    if (config) {
      if (!config.pattern.test(digitsOnly)) {
        return config.error;
      }
    } else {
      if (digitsOnly.length < 7 || digitsOnly.length > 15) {
        return "Please enter a valid international phone number (7-15 digits)";
      }
    }
    return null;
  };

  // Load existing connections
  const fetchConnections = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/connections");
      if (res.status === 401) {
        window.location.replace("/login?redirect=/settings/connections");
        return;
      }
      const data = await res.json();
      if (data.success && Array.isArray(data.accounts)) {
        setConnections(data.accounts);
        setIsDemoMode(Boolean(data.isDemoMode));
      } else {
        setErrorMessage(data.error?.message || "Failed to load connections");
      }
    } catch (err) {
      console.error("Error fetching connections:", err);
      setErrorMessage("Network error while loading connected accounts");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(() => fetchConnections());
  }, []);

  // Helper getters for connection statuses
  const fbConnection = connections.find((c) => c.channel === "facebook");
  const igConnection = connections.find((c) => c.channel === "instagram");
  const waConnection = connections.find((c) => c.channel === "whatsapp");

  // Step 1: Trigger Connect Button
  const handleInitiateConnect = (channel: ChannelType) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    let inputValue = "";
    if (channel === "facebook") {
      inputValue = facebookPageName.trim() || (isDemoMode ? "ADVISTA Demo Brand Page" : "Alex Marketing Studio");
    } else if (channel === "instagram") {
      inputValue = instagramUsername.trim() || (isDemoMode ? "@advistademo" : "@alexmarketing.in");
      if (!inputValue.startsWith("@")) inputValue = `@${inputValue}`;
    } else if (channel === "whatsapp") {
      const candidateNumber = whatsappPhone.trim() || (isDemoMode ? "9999988888" : "");
      const err = validatePhoneNumber(candidateNumber, whatsappCountryCode);
      if (err) {
        setPhoneError(err);
        return;
      }
      setPhoneError(null);
      const digitsOnly = candidateNumber.replace(/\D/g, "");
      inputValue = `${whatsappCountryCode} ${digitsOnly}`;
    }

    setAuthModalAccountInput(inputValue);
    setAuthModalChannel(channel);
  };

  // Step 2: Confirm Meta Authorization & Save
  const handleConfirmAuthorization = async (selectedAssetId: string, selectedAssetName: string) => {
    if (!authModalChannel) return;
    setIsAuthorizing(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: authModalChannel,
          accountName: selectedAssetName,
          accountId: selectedAssetId,
          simulated: isDemoMode,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.account) {
        setSuccessMessage(data.message || "Channel connected successfully!");
        setAuthModalChannel(null);
        await fetchConnections();
        window.dispatchEvent(new Event("advista_notifications_updated"));
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Authorization failed");
      }
    } catch (err) {
      console.error("Authorization error:", err);
      setErrorMessage("Network error during authorization");
    } finally {
      setIsAuthorizing(false);
    }
  };

  // Handle Disconnect
  const handleConfirmDisconnect = async () => {
    if (!disconnectingAccount) return;
    setIsDisconnecting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/connections?id=${disconnectingAccount.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage(data.message || "Account disconnected successfully.");
        setDisconnectingAccount(null);
        await fetchConnections();
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Failed to disconnect account");
      }
    } catch (err) {
      console.error("Disconnect error:", err);
      setErrorMessage("Network error while disconnecting");
    } finally {
      setIsDisconnecting(false);
    }
  };

  // Handle Reconnect
  const handleReconnect = async (account: ConnectedAccount) => {
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/connections/reconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: account.id }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage(data.message || "Account reconnected successfully!");
        await fetchConnections();
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(data.error?.message || "Reconnection failed");
      }
    } catch (err) {
      console.error("Reconnect error:", err);
      setErrorMessage("Network error while reconnecting account");
    }
  };

  // Render Status Badge helper
  const renderStatusBadge = (status: ConnectionStatus) => {
    switch (status) {
      case "connected":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E4F7EC] text-[#16865C] border border-[#C2EBD6]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16865C]" />
            Connected
          </span>
        );
      case "connecting":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E9F2FF] text-[#0867E8] border border-[#BBD7FC]">
            <Loader2 className="w-3 h-3 animate-spin" />
            Connecting
          </span>
        );
      case "action_required":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF6E7] text-[#B54708] border border-[#F9DBAF]">
            <AlertCircle className="w-3 h-3" />
            Action Required
          </span>
        );
      case "expired":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
            Expired
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F5F6FC] text-[#687184] border border-[#E3E8F2]">
            Not Connected
          </span>
        );
    }
  };

  return (
    <AppShell>
      <main className="page-container flex-1 min-w-0">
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

        {isDemoMode && (
          <div className="mb-6 rounded-xl border border-[#0867E8]/20 bg-[#E9F2FF] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#0B1A3E]">
            <Info className="w-4 h-4 text-[#0867E8] shrink-0" />
            <span>
              <strong>Demo Mode Active:</strong> Channel connections are simulated locally (no real Meta OAuth login required).
            </span>
          </div>
        )}

        {/* Global Feedback Notifications */}
        {successMessage && (
          <div className="mb-6 flex items-center justify-between gap-3 p-4 bg-[#E4F7EC] border border-[#C2EBD6] text-[#16865C] rounded-xl text-sm font-medium animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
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
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-[#DC3545] hover:opacity-70 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Two-Column Layout */}
        <div className="flex flex-col lg:flex-row gap-5 items-start min-w-0">
          {/* Left Column: Reusable Settings Secondary Navigation */}
          <SettingsNav />

          {/* Right Column: Connection Cards, Connected Table, Security Notice */}
          <div className="flex-1 w-full min-w-0 space-y-5">
            {/* Main Header */}
            <div>
              <h2 className="text-xl font-bold text-[#0B1A3E]">Account Connections</h2>
              <p className="text-sm text-[#687184] mt-0.5">
                Connect your business channels securely.
              </p>
            </div>

            {/* Three Connection Cards with Responsive Grid */}
            <div className="connection-cards">
              {/* Card 1: Facebook Page */}
              <div className="connection-card shadow-xs">
                <div className="flex flex-col min-w-0">
                  {/* Card Header: Icon + Title + Status */}
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <FacebookIcon className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#0B1A3E] leading-snug">
                          Facebook Page
                        </h3>
                        <div className="mt-0.5">
                          {fbConnection ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#E4F7EC] text-[#16865C] text-[11px] font-semibold rounded-md border border-[#C2EBD6]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#16865C]" />
                              Connected
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 bg-[#F5F6FC] text-[#687184] text-[11px] font-medium rounded-md">
                              Not connected
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Description: Natural wrap with consistent baseline */}
                  <p className="text-xs text-[#687184] mt-3 mb-4 leading-relaxed line-clamp-2 min-h-[36px]">
                    Connect your Facebook Page to run campaigns and capture leads.
                  </p>

                  {/* Input Field */}
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Page name
                    </label>
                    <input
                      type="text"
                      disabled={!!fbConnection}
                      value={fbConnection ? fbConnection.accountName : facebookPageName}
                      onChange={(e) => setFacebookPageName(e.target.value)}
                      placeholder="Enter Page name"
                      className="w-full min-w-0 h-10 px-3.5 bg-white border border-[#E3E8F2] rounded-xl text-xs sm:text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all disabled:bg-gray-50 disabled:text-[#687184] box-border"
                    />
                  </div>
                </div>

                {/* Bottom Action Button: Stays aligned at bottom */}
                <div className="mt-5 pt-1">
                  {fbConnection ? (
                    <button
                      type="button"
                      onClick={() => setDetailsAccount(fbConnection)}
                      className="w-full min-w-0 h-10 border border-[#0867E8] text-[#0867E8] rounded-xl font-semibold text-xs sm:text-sm hover:bg-[#E9F2FF] transition-all cursor-pointer"
                    >
                      Manage Page
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleInitiateConnect("facebook")}
                      className="w-full min-w-0 h-10 bg-[#0867E8] hover:bg-[#0655C4] text-white rounded-xl font-medium text-xs sm:text-sm transition-all shadow-xs cursor-pointer"
                    >
                      Connect Facebook
                    </button>
                  )}
                </div>
              </div>

              {/* Card 2: Instagram */}
              <div className="connection-card shadow-xs">
                <div className="flex flex-col min-w-0">
                  {/* Card Header: Icon + Title + Status */}
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <InstagramIcon className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#0B1A3E] leading-snug">
                          Instagram
                        </h3>
                        <div className="mt-0.5">
                          {igConnection ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#E4F7EC] text-[#16865C] text-[11px] font-semibold rounded-md border border-[#C2EBD6]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#16865C]" />
                              Connected
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 bg-[#F5F6FC] text-[#687184] text-[11px] font-medium rounded-md">
                              Not connected
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Description: Natural wrap with consistent baseline */}
                  <p className="text-xs text-[#687184] mt-3 mb-4 leading-relaxed line-clamp-2 min-h-[36px]">
                    Connect your Instagram account to run campaigns and get leads.
                  </p>

                  {/* Input Field */}
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      disabled={!!igConnection}
                      value={igConnection ? igConnection.accountName : instagramUsername}
                      onChange={(e) => setInstagramUsername(e.target.value)}
                      placeholder="@yourbusiness"
                      className="w-full min-w-0 h-10 px-3.5 bg-white border border-[#E3E8F2] rounded-xl text-xs sm:text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all disabled:bg-gray-50 disabled:text-[#687184] box-border"
                    />
                  </div>
                </div>

                {/* Bottom Action Button: Stays aligned at bottom */}
                <div className="mt-5 pt-1">
                  {igConnection ? (
                    <button
                      type="button"
                      onClick={() => setDetailsAccount(igConnection)}
                      className="w-full min-w-0 h-10 border border-[#0867E8] text-[#0867E8] rounded-xl font-semibold text-xs sm:text-sm hover:bg-[#E9F2FF] transition-all cursor-pointer"
                    >
                      Manage Account
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleInitiateConnect("instagram")}
                      className="w-full min-w-0 h-10 bg-[#0867E8] hover:bg-[#0655C4] text-white rounded-xl font-medium text-xs sm:text-sm transition-all shadow-xs cursor-pointer"
                    >
                      Connect Instagram
                    </button>
                  )}
                </div>
              </div>

              {/* Card 3: WhatsApp Business */}
              <div className="connection-card shadow-xs">
                <div className="flex flex-col min-w-0">
                  {/* Card Header: Icon + Title + Status */}
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <WhatsAppIcon className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#0B1A3E] leading-snug">
                          WhatsApp Business
                        </h3>
                        <div className="mt-0.5">
                          {waConnection ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#E4F7EC] text-[#16865C] text-[11px] font-semibold rounded-md border border-[#C2EBD6]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#16865C]" />
                              Connected
                            </span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 bg-[#F5F6FC] text-[#687184] text-[11px] font-medium rounded-md">
                              Not connected
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Description: Natural wrap with consistent baseline */}
                  <p className="text-xs text-[#687184] mt-3 mb-4 leading-relaxed line-clamp-2 min-h-[36px]">
                    Connect your WhatsApp Business number to manage campaign conversations.
                  </p>

                  {/* WhatsApp Phone Input Group */}
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[#0B1A3E] mb-1.5">
                      Business phone
                    </label>
                    <div className="phone-input-group">
                      <div className="phone-country-code">
                        <select
                          aria-label="Country Code"
                          disabled={!!waConnection}
                          value={whatsappCountryCode}
                          onChange={(e) => {
                            setWhatsappCountryCode(e.target.value);
                            if (whatsappPhone) {
                              setPhoneError(validatePhoneNumber(whatsappPhone, e.target.value));
                            }
                          }}
                          className="w-full min-w-0 h-10 px-1.5 bg-[#E9F2FF] border border-[#E3E8F2] rounded-xl text-xs sm:text-sm font-semibold text-[#0B1A3E] focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] cursor-pointer disabled:bg-gray-50 disabled:text-[#687184] text-center box-border"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="tel"
                        disabled={!!waConnection}
                        value={
                          waConnection
                            ? waConnection.accountName.replace(whatsappCountryCode, "").trim()
                            : whatsappPhone
                        }
                        onChange={(e) => {
                          const sanitized = e.target.value.replace(/[^\d\s-]/g, "");
                          setWhatsappPhone(sanitized);
                          if (phoneError) {
                            setPhoneError(validatePhoneNumber(sanitized, whatsappCountryCode));
                          }
                        }}
                        placeholder="98765 43210"
                        className={`phone-number-input h-10 px-3.5 bg-white border rounded-xl text-xs sm:text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none transition-all disabled:bg-gray-50 disabled:text-[#687184] box-border ${
                          phoneError
                            ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500"
                            : "border-[#E3E8F2] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                        }`}
                      />
                    </div>
                    {phoneError && (
                      <p className="mt-1 text-[11px] text-red-600 font-medium">
                        {phoneError}
                      </p>
                    )}
                  </div>
                </div>

                {/* Bottom Action Button: Stays aligned at bottom */}
                <div className="mt-5 pt-1">
                  {waConnection ? (
                    <button
                      type="button"
                      onClick={() => setDetailsAccount(waConnection)}
                      className="w-full min-w-0 h-10 border border-[#0867E8] text-[#0867E8] rounded-xl font-semibold text-xs sm:text-sm hover:bg-[#E9F2FF] transition-all cursor-pointer"
                    >
                      Manage Number
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleInitiateConnect("whatsapp")}
                      className="w-full min-w-0 h-10 bg-[#0867E8] hover:bg-[#0655C4] text-white rounded-xl font-medium text-xs sm:text-sm transition-all shadow-xs cursor-pointer"
                    >
                      {isDemoMode ? "Simulate WhatsApp Connection" : "Connect WhatsApp"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Connected Accounts Table Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)] min-w-0">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#0B1A3E]">
                    Connected Accounts
                  </h3>
                  <p className="text-xs text-[#687184] mt-0.5">
                    Authorized ad accounts, assets and social channels
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-[#E9F2FF] border border-[#E3E8F2] text-xs font-semibold text-[#0867E8] rounded-lg">
                  {connections.length} {connections.length === 1 ? "Account" : "Accounts"}
                </span>
              </div>

              {/* Table Container with Horizontal Scroll on Mobile, Unclipped on Desktop */}
              <div className="overflow-x-auto md:overflow-visible rounded-xl border border-[#E3E8F2]">
                <table className="w-full table-fixed min-w-[560px] md:min-w-0 text-left border-collapse">
                  <thead>
                    <tr className="bg-[#E9F2FF] border-b border-[#E3E8F2] text-xs font-semibold text-[#687184] uppercase tracking-wider h-11">
                      <th className="py-3 px-4 w-[27%] font-semibold">Channel</th>
                      <th className="py-3 px-4 w-[41%] font-semibold">Account</th>
                      <th className="py-3 px-4 w-[20%] font-semibold">Status</th>
                      <th className="py-3 px-4 w-[64px] font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8F2] bg-white">
                    {connections.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-12 px-4 text-center text-sm text-[#687184]">
                          No accounts connected yet. Connect Facebook, Instagram or WhatsApp above.
                        </td>
                      </tr>
                    ) : (
                      connections.map((acc, index) => {
                        const isDemo =
                          acc.accountName.toLowerCase().includes("[demo]") ||
                          acc.accountId.toLowerCase().includes("demo");
                        const openUpwards = index >= connections.length - 1 && connections.length > 1;
                        return (
                          <tr
                            key={acc.id}
                            className="h-[72px] min-h-[72px] hover:bg-[#F9FBFE] transition-colors"
                          >
                            {/* Channel Column (22%) */}
                            <td className="py-4 px-4 w-[22%] align-middle">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {acc.channel === "facebook" && <FacebookIcon className="w-6 h-6 shrink-0" />}
                                {acc.channel === "instagram" && <InstagramIcon className="w-6 h-6 shrink-0" />}
                                {acc.channel === "whatsapp" && <WhatsAppIcon className="w-6 h-6 shrink-0" />}
                                <span className="font-semibold text-[#0B1A3E] text-xs sm:text-sm truncate">
                                  {acc.channelTitle}
                                </span>
                              </div>
                            </td>

                            {/* Account Column (38%) */}
                            <td className="py-4 px-4 w-[38%] align-middle">
                              <div className="min-w-0 pr-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    title={acc.accountName}
                                    className="account-name font-medium text-[#0B1A3E] text-xs sm:text-sm max-w-[200px] sm:max-w-[260px]"
                                  >
                                    {acc.accountName}
                                  </span>
                                  {isDemo && (
                                    <span className="shrink-0 px-1.5 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-bold rounded border border-amber-200">
                                      DEMO
                                    </span>
                                  )}
                                </div>
                                <p
                                  title={acc.accountId}
                                  className="text-[11px] text-[#687184] font-mono truncate max-w-[200px] sm:max-w-[260px] mt-0.5"
                                >
                                  {acc.accountId}
                                </p>
                              </div>
                            </td>

                            {/* Status Column (18%) */}
                            <td className="py-4 px-4 w-[18%] align-middle">
                              {renderStatusBadge(acc.status)}
                            </td>

                            {/* Actions Column (22%) - Single ⋯ Actions Dropdown */}
                            <td className="py-4 px-4 w-[22%] align-middle text-right">
                              <div
                                className="relative inline-block text-left"
                                ref={activeActionMenuId === acc.id ? actionMenuRef : null}
                              >
                                <button
                                  type="button"
                                  id={`action-menu-${acc.id}`}
                                  aria-label={`Actions for ${acc.accountName}`}
                                  aria-haspopup="true"
                                  aria-expanded={activeActionMenuId === acc.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveActionMenuId(activeActionMenuId === acc.id ? null : acc.id);
                                  }}
                                  className="p-2 rounded-lg border border-[#E3E8F2] bg-white hover:bg-[#E9F2FF] text-[#687184] hover:text-[#0B1A3E] transition-colors cursor-pointer inline-flex items-center justify-center shadow-2xs"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>

                                {activeActionMenuId === acc.id && (
                                  <div
                                    className={`absolute right-0 ${
                                      openUpwards ? "bottom-full mb-1.5" : "top-full mt-1.5"
                                    } w-44 bg-white rounded-xl shadow-xl border border-[#E3E8F2] py-1.5 z-50 animate-in fade-in zoom-in-95`}
                                    role="menu"
                                    aria-labelledby={`action-menu-${acc.id}`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        setDetailsAccount(acc);
                                      }}
                                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#0B1A3E] hover:bg-[#E9F2FF] hover:text-[#0867E8] flex items-center gap-2.5 cursor-pointer transition-colors"
                                      role="menuitem"
                                    >
                                      <Info className="w-3.5 h-3.5 text-[#0867E8]" />
                                      <span>View Details</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        handleReconnect(acc);
                                      }}
                                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#0B1A3E] hover:bg-[#E9F2FF] hover:text-[#0867E8] flex items-center gap-2.5 cursor-pointer transition-colors"
                                      role="menuitem"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5 text-[#687184]" />
                                      <span>Reconnect</span>
                                    </button>

                                    <div className="my-1 border-t border-[#E3E8F2]" />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuId(null);
                                        setDisconnectingAccount(acc);
                                      }}
                                      className="w-full text-left px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer transition-colors"
                                      role="menuitem"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                                      <span>Disconnect</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Security Notice Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
              <div className="text-[#0867E8] shrink-0">
                <Shield className="w-5 h-5 stroke-[1.75]" />
              </div>
              <p className="text-xs sm:text-sm text-[#0B1A3E] font-medium leading-relaxed">
                Connections require official authorization. Your password is never entered here.
              </p>
            </div>
          </div>
        </div>

        {/* Modal 1: Meta Authorization & Page Selection Modal */}
        {authModalChannel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-lg w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-start justify-between pb-4 border-b border-[#E3E8F2]">
                <div className="flex items-center gap-3">
                  {authModalChannel === "facebook" && <FacebookIcon className="w-7 h-7" />}
                  {authModalChannel === "instagram" && <InstagramIcon className="w-7 h-7" />}
                  {authModalChannel === "whatsapp" && <WhatsAppIcon className="w-7 h-7" />}
                  <div>
                    <h4 className="text-base font-bold text-[#0B1A3E]">
                      Meta Business Authorization
                    </h4>
                    <p className="text-xs text-[#687184]">
                      Select the verified asset to link with ADVISTA
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthModalChannel(null)}
                  className="text-[#687184] hover:text-[#0B1A3E] p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-5 space-y-4">
                <div className="p-3.5 bg-[#E9F2FF] rounded-xl border border-[#E3E8F2] text-xs text-[#687184] leading-relaxed">
                  ADVISTA requests standard advertiser permissions (<code>pages_manage_ads</code>, <code>leads_retrieval</code>) via official Meta OAuth. No client passwords are stored.
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1A3E] mb-2">
                    Available Verified Assets:
                  </label>
                  <div className="space-y-2">
                    <div
                      onClick={() =>
                        handleConfirmAuthorization(
                          authModalChannel === "facebook"
                            ? "page_109482716"
                            : authModalChannel === "instagram"
                            ? "ig_88921045"
                            : "waba_44910284",
                          authModalAccountInput
                        )
                      }
                      className="p-3 border-2 border-[#0867E8] bg-[#E9F2FF] rounded-xl cursor-pointer flex items-center justify-between hover:opacity-90 transition-all"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-bold text-sm text-[#0B1A3E] truncate">
                          {authModalAccountInput}
                        </p>
                        <p className="text-xs text-[#687184]">
                          Primary Business Asset • Ready for Ads &amp; Leads
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#0867E8] bg-white px-2.5 py-1 rounded-md border border-[#0867E8] shrink-0">
                        Select &amp; Authorize
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3E8F2] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAuthModalChannel(null)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isAuthorizing}
                  onClick={() =>
                    handleConfirmAuthorization(
                      authModalChannel === "facebook"
                        ? "page_109482716"
                        : authModalChannel === "instagram"
                        ? "ig_88921045"
                        : "waba_44910284",
                      authModalAccountInput
                    )
                  }
                  className="px-5 py-2 text-sm font-semibold bg-[#0867E8] hover:bg-[#0655C4] text-white rounded-xl shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isAuthorizing && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isDemoMode ? "Confirm Simulated Connection" : "Authorize with Meta"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 2: View Details Modal */}
        {detailsAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-start justify-between pb-4 border-b border-[#E3E8F2]">
                <div className="flex items-center gap-2.5">
                  <Info className="w-5 h-5 text-[#0867E8]" />
                  <h4 className="text-base font-bold text-[#0B1A3E]">Connection Details</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsAccount(null)}
                  className="text-[#687184] hover:text-[#0B1A3E] p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Demo Notice if applicable */}
              {(detailsAccount.accountName.toLowerCase().includes("[demo]") ||
                detailsAccount.accountId.toLowerCase().includes("demo")) && (
                <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 leading-relaxed">
                  <strong>Demo Account Notice:</strong> This connection is a demonstration account for sandbox testing and does not publish real campaigns or modify live Meta ad accounts.
                </div>
              )}

              <div className="py-4 space-y-3 text-xs sm:text-sm">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-[#687184]">Platform</span>
                  <span className="font-semibold text-[#0B1A3E]">{detailsAccount.channelTitle}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-[#687184]">Account / Handle</span>
                  <span className="font-semibold text-[#0B1A3E] break-all">{detailsAccount.accountName}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-[#687184]">Asset Identifier</span>
                  <span className="font-mono text-xs text-[#0B1A3E]">{detailsAccount.accountId}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-[#687184]">Status</span>
                  <span className="text-green-700 font-semibold bg-green-50 px-2 py-0.5 rounded border border-green-200 text-xs">
                    Verified Active
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-[#687184]">Connected Since</span>
                  <span className="text-[#0B1A3E]">
                    {new Date(detailsAccount.connectedAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-[#687184]">Last Synced</span>
                  <span className="text-[#0B1A3E]">Just now</span>
                </div>
                <div className="pt-2">
                  <span className="block text-[#687184] mb-1.5 text-xs font-semibold">
                    Granted Permissions
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {detailsAccount.permissions.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 bg-gray-100 text-gray-700 text-[11px] rounded font-mono"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3E8F2] flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailsAccount(null)}
                  className="px-5 py-2 text-sm font-semibold bg-[#0867E8] text-white rounded-xl hover:bg-[#0655C4] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 3: Disconnect Confirmation Modal */}
        {disconnectingAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center gap-3 text-red-600 mb-3">
                <AlertCircle className="w-6 h-6 shrink-0" />
                <h4 className="text-lg font-bold text-[#0B1A3E]">Disconnect Account</h4>
              </div>
              <p className="text-sm text-[#687184] leading-relaxed mb-6">
                Are you sure you want to disconnect <strong className="text-[#0B1A3E]">{disconnectingAccount.accountName}</strong>? Disconnecting will pause automatic synchronization. Your existing campaigns and historical leads will remain safely preserved.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={isDisconnecting}
                  onClick={() => setDisconnectingAccount(null)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDisconnecting}
                  onClick={handleConfirmDisconnect}
                  className="px-4 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isDisconnecting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Confirm Disconnect</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
