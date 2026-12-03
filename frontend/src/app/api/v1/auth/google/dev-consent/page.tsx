"use client";

import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

function GoogleDevConsentInner() {
  const searchParams = useSearchParams();
  const state = searchParams.get("state") || "";
  const redirectUri = searchParams.get("redirect_uri") || "/api/v1/auth/google/callback";

  const [selectedAccount, setSelectedAccount] = useState("alex@example.com");
  const [customName, setCustomName] = useState("");
  const [customEmail, setCustomEmail] = useState("");

  const accounts = [
    {
      name: "Alex Smith",
      email: "alex@example.com",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&auto=format&fit=crop&q=80",
    },
    {
      name: "Demo Client",
      email: "demo@advista.com",
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128&auto=format&fit=crop&q=80",
    },
  ];

  const handleContinue = () => {
    let chosen = accounts.find((a) => a.email === selectedAccount);
    if (selectedAccount === "custom") {
      if (!customEmail) return;
      chosen = {
        name: customName || customEmail.split("@")[0],
        email: customEmail,
        avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128&auto=format&fit=crop&q=80",
      };
    }

    if (!chosen) return;

    const payload = Buffer.from(
      JSON.stringify({
        googleId: `g_oauth_${Date.now()}`,
        email: chosen.email,
        name: chosen.name,
        avatarUrl: chosen.avatar,
      })
    ).toString("base64url");

    window.location.href = `${redirectUri}?state=${encodeURIComponent(state)}&dev_payload=${encodeURIComponent(payload)}`;
  };

  const handleCancel = () => {
    window.location.href = `${redirectUri}?error=access_denied&state=${encodeURIComponent(state)}`;
  };

  return (
    <div className="min-h-screen bg-[#F5F6FC] flex flex-col items-center justify-center p-4 font-sans select-none">
      <div className="w-full max-w-[440px] bg-white rounded-[14px] shadow-[0_8px_24px_rgba(8,26,59,0.08)] border border-[#E3E8F2] overflow-hidden">
        {/* Google Header */}
        <div className="p-6 pb-4 border-b border-[#E3E8F2] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-6 h-6" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.35 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span className="text-base font-medium text-[#1E293B]">Sign in with Google</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-[#E9F2FF] text-[#0867E8] px-2.5 py-0.5 rounded-full">
            Dev Sandbox
          </span>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="mb-4">
            <h2 className="font-display text-lg font-bold text-[#0B1A3E]">Choose an account</h2>
            <p className="text-xs text-[#687184] mt-0.5">
              to continue to <strong className="text-[#0B1A3E]">ADVISTA Advertising</strong>
            </p>
          </div>

          {/* Account Options */}
          <div className="space-y-2 mb-4">
            {accounts.map((acc) => (
              <label
                key={acc.email}
                onClick={() => setSelectedAccount(acc.email)}
                className={`flex items-center gap-3 p-3 rounded-[14px] border cursor-pointer transition-all ${
                  selectedAccount === acc.email
                    ? "border-[#0867E8] bg-[#E9F2FF] shadow-xs"
                    : "border-[#E3E8F2] hover:bg-[#F5F6FC]"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#E9F2FF] text-[#0867E8] font-bold flex items-center justify-center shrink-0 text-sm">
                  {acc.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#0B1A3E] truncate">{acc.name}</p>
                  <p className="text-xs text-[#687184] truncate">{acc.email}</p>
                </div>
                <input
                  type="radio"
                  name="account"
                  checked={selectedAccount === acc.email}
                  onChange={() => setSelectedAccount(acc.email)}
                  className="accent-[#0867E8] w-4 h-4"
                />
              </label>
            ))}

            {/* Custom Account Option */}
            <label
              onClick={() => setSelectedAccount("custom")}
              className={`flex flex-col gap-2 p-3 rounded-[14px] border cursor-pointer transition-all ${
                selectedAccount === "custom"
                  ? "border-[#0867E8] bg-[#E9F2FF]"
                  : "border-[#E3E8F2] hover:bg-[#F5F6FC]"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#F5F6FC] text-[#687184] font-bold flex items-center justify-center shrink-0 text-sm">
                  +
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-[#0B1A3E]">Use another Google account</p>
                  <p className="text-xs text-[#687184]">Enter any Google test account</p>
                </div>
                <input
                  type="radio"
                  name="account"
                  checked={selectedAccount === "custom"}
                  onChange={() => setSelectedAccount("custom")}
                  className="accent-[#0867E8] w-4 h-4"
                />
              </div>

              {selectedAccount === "custom" && (
                <div className="pt-2 space-y-2">
                  <input
                    type="text"
                    placeholder="Full Name (e.g. Jordan Lee)"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full h-9 px-3 rounded-[10px] border border-[#D9E2EF] bg-white text-xs text-[#0B1A3E] focus:border-[#0867E8] focus:outline-none"
                  />
                  <input
                    type="email"
                    placeholder="google.user@gmail.com"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    className="w-full h-9 px-3 rounded-[10px] border border-[#D9E2EF] bg-white text-xs text-[#0B1A3E] focus:border-[#0867E8] focus:outline-none"
                  />
                </div>
              )}
            </label>
          </div>

          <div className="p-3 rounded-[12px] bg-[#FFF4D6] border border-[#B7791F]/20 text-[#B7791F] text-[11px] mb-5">
            <strong>OAuth 2.0 Integration Note:</strong> When <code>GOOGLE_CLIENT_ID</code> and{" "}
            <code>GOOGLE_CLIENT_SECRET</code> are configured in production, clients are redirected directly to{" "}
            <code>accounts.google.com</code>.
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-[12px] text-xs font-semibold text-[#687184] hover:text-[#0B1A3E] hover:bg-[#F5F6FC] transition-colors cursor-pointer"
            >
              Cancel / Deny
            </button>
            <button
              type="button"
              onClick={handleContinue}
              className="px-5 py-2.5 rounded-[12px] text-xs font-semibold text-white bg-[#0867E8] hover:bg-[#0655C4] transition-colors cursor-pointer shadow-xs"
            >
              Continue to ADVISTA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function GoogleDevConsentPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-sm">Loading Google Sign-in...</div>}>
      <GoogleDevConsentInner />
    </Suspense>
  );
}
