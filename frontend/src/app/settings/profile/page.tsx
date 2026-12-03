"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { UserProfileDropdown } from "@/components/layout/UserProfileDropdown";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { SettingsNav } from "@/components/settings/SettingsNav";
import {
  ArrowRight,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ShieldAlert,
} from "lucide-react";

interface ProfileData {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  role?: string;
}

export default function MyProfilePage() {
  const router = useRouter();

  // Profile data states
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [initialProfile, setInitialProfile] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Form field states
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Unsaved changes confirmation dialog
  const [pendingNavigationHref, setPendingNavigationHref] = useState<string | null>(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load authenticated profile from backend
  const fetchProfile = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/v1/user/profile", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (res.status === 401) {
        window.location.replace("/login?redirect=/settings/profile");
        return;
      }

      const data = await res.json();
      if (data.success && data.user) {
        const u = data.user;
        const profileObj: ProfileData = {
          id: u.id,
          name: u.name || `${u.firstName || ""} ${u.lastName || ""}`.trim() || "Alex Smith",
          firstName: u.firstName || (u.name ? u.name.split(" ")[0] : "Alex"),
          lastName: u.lastName || (u.name ? u.name.split(" ").slice(1).join(" ") : "Smith"),
          email: u.email || "alex@example.com",
          phone: u.phone || "+91 98765 43210",
          avatarUrl: u.avatarUrl || "",
          role: u.role,
        };

        setProfile(profileObj);
        setInitialProfile(profileObj);

        setFirstName(profileObj.firstName);
        setLastName(profileObj.lastName);
        setEmail(profileObj.email);
        setPhone(profileObj.phone);
        setAvatarUrl(profileObj.avatarUrl || "");

        // Sync local storage for topbar
        if (typeof window !== "undefined") {
          localStorage.setItem("advista_current_user", JSON.stringify({
            id: profileObj.id,
            name: profileObj.name,
            email: profileObj.email,
            avatarUrl: profileObj.avatarUrl,
            role: profileObj.role,
          }));
          window.dispatchEvent(new Event("advista_user_updated"));
        }
      } else {
        setErrorMessage(data.error?.message || "Failed to load profile details");
      }
    } catch (err) {
      console.error("Error loading profile:", err);
      setErrorMessage("Network error while connecting to authentication service");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Compute initials for avatar fallback
  const initials = useMemo(() => {
    const f = firstName.trim();
    const l = lastName.trim();
    if (f && l) {
      return `${f[0]}${l[0]}`.toUpperCase();
    }
    if (profile?.name) {
      const parts = profile.name.trim().split(/\s+/);
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      return profile.name.substring(0, 2).toUpperCase();
    }
    return "AS";
  }, [firstName, lastName, profile]);

  // Check if form has unsaved modifications
  const isDirty = useMemo(() => {
    if (!initialProfile) return false;
    return (
      firstName.trim() !== initialProfile.firstName ||
      lastName.trim() !== initialProfile.lastName ||
      email.trim() !== initialProfile.email ||
      phone.trim() !== initialProfile.phone
    );
  }, [firstName, lastName, email, phone, initialProfile]);

  // Warn before browser tab close / refresh if dirty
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

  // Intercept settings navigation if unsaved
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

  // Trigger file selection for avatar
  const handlePhotoClick = () => {
    setPhotoError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  // Handle file upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setPhotoError("Please select a JPG, PNG, or WebP image.");
      return;
    }

    // Validate size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Image size cannot exceed 5 MB.");
      return;
    }

    setIsUploadingPhoto(true);
    setPhotoError(null);
    setSuccessMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/v1/user/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAvatarUrl(data.avatarUrl);
        if (profile) {
          const updated = { ...profile, avatarUrl: data.avatarUrl };
          setProfile(updated);
          if (initialProfile) setInitialProfile({ ...initialProfile, avatarUrl: data.avatarUrl });
          localStorage.setItem("advista_current_user", JSON.stringify(updated));
          window.dispatchEvent(new Event("advista_user_updated"));
        }
        setSuccessMessage("Profile photo updated successfully!");
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setPhotoError(data.error?.message || "Failed to upload profile photo.");
      }
    } catch (err) {
      console.error("Photo upload error:", err);
      setPhotoError("Failed to upload photo due to a network error.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Handle Cancel / Reset Form
  const handleCancel = () => {
    if (!initialProfile) return;
    setFirstName(initialProfile.firstName);
    setLastName(initialProfile.lastName);
    setEmail(initialProfile.email);
    setPhone(initialProfile.phone);
    setErrorMessage(null);
    setSuccessMessage(null);
    setPhotoError(null);
  };

  // Handle Save Changes
  const handleSaveChanges = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Client-side validations
    if (!firstName.trim()) {
      setErrorMessage("First Name is required.");
      return;
    }
    if (!lastName.trim()) {
      setErrorMessage("Last Name is required.");
      return;
    }
    if (!email.trim()) {
      setErrorMessage("Email Address is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user) {
        const u = data.user;
        const updatedObj: ProfileData = {
          id: u.id,
          name: u.name,
          firstName: u.firstName,
          lastName: u.lastName,
          email: u.email,
          phone: u.phone,
          avatarUrl: u.avatarUrl || avatarUrl,
          role: u.role,
        };

        setProfile(updatedObj);
        setInitialProfile(updatedObj);

        // Update local storage for topbar/avatar synchronization
        if (typeof window !== "undefined") {
          localStorage.setItem("advista_current_user", JSON.stringify(updatedObj));
          window.dispatchEvent(new Event("advista_user_updated"));
        }

        setSuccessMessage("Profile changes saved successfully!");
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage(data.error?.message || "Failed to update profile.");
      }
    } catch (err) {
      console.error("Save profile error:", err);
      setErrorMessage("Network error while saving changes. Please retry.");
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
              className="text-[#16865C] hover:opacity-70 p-1"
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
              className="text-[#DC3545] hover:opacity-70 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Two-Column Layout */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Left Column: Settings Secondary Navigation */}
          <SettingsNav onBeforeNavigate={handleBeforeNavigate} />

          {/* Right Column: Profile Content */}
          <div className="flex-1 w-full min-w-0 space-y-5">
            {/* Card 1: My Profile Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 shadow-[0_4px_16px_rgba(13,27,64,0.04)]">
              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#687184]">
                  <Loader2 className="w-8 h-8 animate-spin text-[#0867E8]" />
                  <p className="text-sm font-medium">Loading personal profile...</p>
                </div>
              ) : (
                <>
                  {/* Card Header */}
                  <div className="mb-6">
                    <h2 className="text-xl font-bold text-[#0B1A3E]">My Profile</h2>
                    <p className="text-sm text-[#687184] mt-0.5">
                      Update your personal information.
                    </p>
                  </div>

                  {/* Profile Header Row: Avatar, Name/Email, Change Photo Button */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
                    <div className="flex items-center gap-4">
                      {/* Avatar */}
                      <div className="relative w-16 h-16 rounded-full bg-[#DCEBFC] flex items-center justify-center text-xl font-bold text-[#0867E8] overflow-hidden shrink-0 border border-[#CBDFF7]">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={profile?.name || "User Avatar"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{initials}</span>
                        )}

                        {isUploadingPhoto && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <Loader2 className="w-5 h-5 animate-spin text-white" />
                          </div>
                        )}
                      </div>

                      {/* Name & Email */}
                      <div>
                        <h3 className="text-lg font-bold text-[#0B1A3E]">
                          {profile?.name || `${firstName} ${lastName}`.trim() || "Alex Smith"}
                        </h3>
                        <p className="text-sm text-[#687184]">
                          {profile?.email || email || "alex@example.com"}
                        </p>
                      </div>
                    </div>

                    {/* Change Photo Button */}
                    <div>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={handlePhotoClick}
                        disabled={isUploadingPhoto}
                        className="w-full sm:w-auto px-4 py-2 border border-[#0867E8] text-[#0867E8] text-sm font-semibold rounded-xl hover:bg-[#E9F2FF] transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isUploadingPhoto ? "Uploading..." : "Change Photo"}
                      </button>
                    </div>
                  </div>

                  {photoError && (
                    <p className="mt-2 text-xs text-[#DC3545] font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {photoError}
                    </p>
                  )}

                  {/* Divider */}
                  <div className="border-b border-[#E3E8F2] my-6" />

                  {/* Personal Information Form */}
                  <form onSubmit={handleSaveChanges} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                      {/* First Name */}
                      <div>
                        <label
                          htmlFor="firstName"
                          className="block text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          First Name
                        </label>
                        <input
                          id="firstName"
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="Alex"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Last Name */}
                      <div>
                        <label
                          htmlFor="lastName"
                          className="block text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Last Name
                        </label>
                        <input
                          id="lastName"
                          type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="Smith"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>

                      {/* Email Address */}
                      <div>
                        <label
                          htmlFor="emailAddress"
                          className="block text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Email Address
                        </label>
                        <input
                          id="emailAddress"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="alex@example.com"
                          required
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                        <p className="text-xs text-[#687184] mt-1.5">
                          Email changes require verification
                        </p>
                      </div>

                      {/* Phone Number */}
                      <div>
                        <label
                          htmlFor="phoneNumber"
                          className="block text-sm font-semibold text-[#0B1A3E] mb-1.5"
                        >
                          Phone Number
                        </label>
                        <input
                          id="phoneNumber"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E8F2] rounded-xl text-sm text-[#0B1A3E] placeholder-[#687184]/50 focus:outline-none focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8] transition-all"
                        />
                      </div>
                    </div>

                    {/* Bottom Action Buttons: Cancel and Save Changes */}
                    <div className="pt-6 border-t border-[#E3E8F2] flex items-center justify-end gap-3">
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
                        <span>{isSaving ? "Saving..." : "Save Changes"}</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>

            {/* Card 2: Password & Security Card */}
            <div className="bg-[#FFFFFF] border border-[#E3E8F2] rounded-[14px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
              <div>
                <h3 className="text-base font-bold text-[#0B1A3E]">
                  Password &amp; Security
                </h3>
                <p className="text-sm text-[#687184] mt-0.5">
                  Manage your password and active sessions.
                </p>
              </div>

              <Link
                href="/settings/security"
                className="w-full sm:w-auto px-4 py-2 border border-[#0867E8] text-[#0867E8] text-sm font-semibold rounded-xl hover:bg-[#E9F2FF] transition-all inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <span>Go to Security</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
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
                You have unsaved changes on your profile. Leaving this page will discard your modifications. Do you wish to proceed?
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowUnsavedModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E3E8F2] text-[#0B1A3E] rounded-xl hover:bg-gray-50"
                >
                  Stay on Page
                </button>
                <button
                  type="button"
                  onClick={handleDiscardAndNavigate}
                  className="px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl hover:bg-red-700 shadow-xs"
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
