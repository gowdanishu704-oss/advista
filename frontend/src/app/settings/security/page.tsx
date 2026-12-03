"use client";

import React, { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { SettingsNav } from "@/components/settings/SettingsNav";
import {
  Laptop,
  Smartphone,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  LogOut,
  ShieldAlert,
} from "lucide-react";

interface SessionItem {
  id: string;
  device: string;
  location: string;
  lastActive: string;
  createdAt: number;
  isCurrent: boolean;
}

export default function SecuritySettingsPage() {
  // Password form states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Sessions state
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [isRevokingOther, setIsRevokingOther] = useState(false);

  // Modals state
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [confirmRevokeSession, setConfirmRevokeSession] = useState<SessionItem | null>(null);
  const [showRevokeOthersModal, setShowRevokeOthersModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Notifications feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load active sessions from backend
  const fetchSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const res = await fetch("/api/v1/auth/sessions");
      if (res.status === 401) {
        window.location.replace("/login?redirect=/settings/security");
        return;
      }
      const data = await res.json();
      if (data.success && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch (err) {
      console.error("Error loading sessions:", err);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  // Handle Password Update
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setErrorMessage("Please enter your current password.");
      return;
    }
    if (!newPassword) {
      setErrorMessage("Please enter a new password.");
      return;
    }
    if (newPassword.length < 12) {
      setErrorMessage("New password must be at least 12 characters long.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage("New password and confirmation do not match.");
      return;
    }
    if (currentPassword === newPassword) {
      setErrorMessage("New password must be different from your current password.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await fetch("/api/v1/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage("Password updated successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Failed to update password.");
      }
    } catch (err) {
      console.error("Password update error:", err);
      setErrorMessage("Network error while updating password. Please retry.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Handle Revoke Single Session
  const handleRevokeSingleSession = async () => {
    if (!confirmRevokeSession) return;
    setRevokingSessionId(confirmRevokeSession.id);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/auth/sessions?id=${confirmRevokeSession.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage("Session signed out successfully.");
        setConfirmRevokeSession(null);
        await fetchSessions();
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(data.error?.message || "Failed to sign out session.");
      }
    } catch (err) {
      console.error("Revoke session error:", err);
      setErrorMessage("Network error while signing out session.");
    } finally {
      setRevokingSessionId(null);
    }
  };

  // Handle Revoke All Other Sessions
  const handleRevokeOtherSessions = async () => {
    setIsRevokingOther(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/auth/sessions/revoke-others", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage(data.message || "All other sessions signed out.");
        setShowRevokeOthersModal(false);
        await fetchSessions();
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(data.error?.message || "Failed to sign out other sessions.");
      }
    } catch (err) {
      console.error("Revoke others error:", err);
      setErrorMessage("Network error while signing out other sessions.");
    } finally {
      setIsRevokingOther(false);
    }
  };

  // Handle Complete Logout
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => null);

      if (typeof window !== "undefined") {
        localStorage.removeItem("advista_current_user");
        document.cookie =
          "advista_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      }

      window.location.replace("/login");
    } catch {
      window.location.replace("/login");
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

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
          <SettingsNav />

          {/* Right Column: Security Content */}
          <div className="flex-1 w-full min-w-0 space-y-5">
            {/* Main Header */}
            <div>
              <h2 className="text-xl font-bold text-[#0B1A3E]">Security</h2>
              <p className="text-sm text-[#687184] mt-0.5">
                Protect your account and manage active sessions.
              </p>
            </div>

            {/* Card 1: Change Password Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <h3 className="text-base font-bold text-[#0B1A3E] mb-5">
                Change Password
              </h3>

              <form onSubmit={handleUpdatePassword} className="space-y-5">
                {/* Row 1: Current Password & New Password */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                  {/* Current Password */}
                  <div>
                    <label
                      htmlFor="currentPassword"
                      className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                    >
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        id="currentPassword"
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#687184] hover:text-[#0B1A3E] p-1 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showCurrentPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label
                      htmlFor="newPassword"
                      className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="newPassword"
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#687184] hover:text-[#0B1A3E] p-1 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Row 2: Confirm New Password & Update Password Button */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-start pt-1">
                  {/* Confirm New Password */}
                  <div>
                    <label
                      htmlFor="confirmNewPassword"
                      className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        id="confirmNewPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#687184] hover:text-[#0B1A3E] p-1 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-[#687184] mt-1.5">
                      Use at least 12 characters.
                    </p>
                  </div>

                  {/* Update Password Button */}
                  <div className="flex md:justify-end pt-1 md:pt-6">
                    <button
                      type="submit"
                      disabled={isUpdatingPassword}
                      className="w-full md:w-auto px-6 py-2.5 bg-[#0867E8] hover:bg-[#0655C4] text-white rounded-xl text-sm font-medium transition-all shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isUpdatingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Update Password</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Card 2: Active Sessions Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              <div>
                <h3 className="text-base font-bold text-[#0B1A3E]">Active Sessions</h3>
                <p className="text-xs sm:text-sm text-[#687184] mt-0.5 mb-5">
                  Devices currently signed in to your account.
                </p>
              </div>

              {isLoadingSessions ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#687184]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#0867E8]" />
                  <span>Loading active sessions...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Sessions List */}
                  <div className="divide-y divide-[#E3E8F2] border border-[#E3E8F2] rounded-xl overflow-hidden">
                    {sessions.map((sess) => {
                      const isMobile = sess.device.toLowerCase().includes("android") || sess.device.toLowerCase().includes("iphone");
                      return (
                        <div
                          key={sess.id}
                          className="px-5 py-4 flex items-center justify-between hover:bg-gray-50/50 transition-colors"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="text-[#0B1A3E] shrink-0">
                              {isMobile ? (
                                <Smartphone className="w-5 h-5 stroke-[1.75]" />
                              ) : (
                                <Laptop className="w-5 h-5 stroke-[1.75]" />
                              )}
                            </div>
                            <div>
                              <p className="font-semibold text-xs sm:text-sm text-[#0B1A3E]">
                                {sess.device}
                              </p>
                              <p className="text-xs text-[#687184] mt-0.5">
                                {sess.lastActive}
                              </p>
                            </div>
                          </div>

                          <div>
                            {sess.isCurrent ? (
                              <span className="inline-block px-2.5 py-0.5 bg-[#E4F7EC] text-[#16865C] text-xs font-semibold rounded-md border border-[#C2EBD6]">
                                Current
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={revokingSessionId === sess.id}
                                onClick={() => setConfirmRevokeSession(sess)}
                                className="px-3.5 py-1.5 border border-[#0867E8] text-[#0867E8] text-xs font-semibold rounded-xl hover:bg-[#E9F2FF] transition-all cursor-pointer disabled:opacity-50"
                              >
                                {revokingSessionId === sess.id ? "Signing out..." : "Sign Out"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Sign Out Other Sessions Button */}
                  {otherSessionsCount > 0 && (
                    <div className="flex justify-end pt-3">
                      <button
                        type="button"
                        onClick={() => setShowRevokeOthersModal(true)}
                        className="px-5 py-2 border border-[#0867E8] text-[#0867E8] rounded-xl text-xs sm:text-sm font-semibold hover:bg-[#E9F2FF] transition-all cursor-pointer"
                      >
                        Sign Out Other Sessions
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Card 3: Sign out Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#0B1A3E]">Sign out</h3>
                <p className="text-xs sm:text-sm text-[#687184] mt-0.5">
                  End your current session on this device.
                </p>
              </div>

              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="w-full sm:w-auto px-6 py-2.5 border border-red-500 text-red-600 rounded-xl text-sm font-semibold hover:bg-red-50 transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoggingOut && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isLoggingOut ? "Logging out..." : "Log Out"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Modal 1: Confirm Single Session Revocation */}
        {confirmRevokeSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center gap-3 text-amber-600 mb-3">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <h4 className="text-lg font-bold text-[#0B1A3E]">Sign Out Device</h4>
              </div>
              <p className="text-sm text-[#687184] leading-relaxed mb-6">
                Are you sure you want to sign out <strong className="text-[#0B1A3E]">{confirmRevokeSession.device}</strong>? This device will be required to log in again to access ADVISTA.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmRevokeSession(null)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRevokeSingleSession}
                  className="px-4 py-2 text-sm font-semibold bg-[#0867E8] text-white rounded-xl hover:bg-[#0655C4] shadow-xs cursor-pointer"
                >
                  Confirm Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 2: Confirm Revoke Other Sessions */}
        {showRevokeOthersModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="bg-white rounded-[14px] border border-[#E3E8F2] shadow-2xl max-w-md w-full p-5 animate-in fade-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <div className="flex items-center gap-3 text-amber-600 mb-3">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <h4 className="text-lg font-bold text-[#0B1A3E]">Sign Out Other Sessions</h4>
              </div>
              <p className="text-sm text-[#687184] leading-relaxed mb-6">
                This will sign out all active sessions on other browsers and mobile devices. Your current session will remain active.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={isRevokingOther}
                  onClick={() => setShowRevokeOthersModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isRevokingOther}
                  onClick={handleRevokeOtherSessions}
                  className="px-4 py-2 text-sm font-semibold bg-[#0867E8] text-white rounded-xl hover:bg-[#0655C4] shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isRevokingOther && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Sign Out All Others</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
