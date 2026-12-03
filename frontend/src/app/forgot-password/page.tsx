"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error?.message || "Failed to process password reset.");
        return;
      }

      setSubmitted(true);
    } catch {
      setError("Password reset service unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen lg:h-screen w-full lg:grid lg:grid-cols-[45%_55%] flex flex-col font-sans lg:overflow-hidden bg-[#F5F6FC]">
      {/* LEFT COLUMN: BRANDING (#0D1B40 Solid Navy, 45% Width) */}
      <section className="bg-[#0D1B40] text-white p-6 sm:p-8 lg:p-12 xl:p-16 flex flex-col justify-between shrink-0 lg:h-full">
        <div className="flex items-center gap-3 select-none shrink-0">
          <div className="w-10 h-10 rounded-[12px] bg-[#0867E8] flex items-center justify-center shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 4L4.5 20H8.1L9.65 16.5H14.35L15.9 20H19.5L12 4ZM10.7 13.7L12 10.4L13.3 13.7H10.7Z" fill="#FFFFFF" />
            </svg>
          </div>
          <span className="font-display font-bold tracking-[0.2em] text-lg sm:text-xl uppercase leading-none text-white">
            ADVISTA
          </span>
        </div>

        <div className="my-auto py-6 lg:py-0 max-w-lg">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] xl:text-[46px] font-bold leading-[1.14] tracking-tight text-white">
            Secure account
            <br />
            recovery.
          </h1>
          <p className="mt-3 sm:mt-4 text-base sm:text-lg font-normal text-[#B6C7E3] tracking-wide">
            Reset credentials safely with zero disruption to active campaigns.
          </p>
        </div>

        <div className="hidden lg:block text-xs text-[#B6C7E3] font-medium">
          Advista · Premium Ad Automation
        </div>
      </section>

      {/* RIGHT COLUMN: FORGOT PASSWORD FORM */}
      <section className="bg-white flex flex-col items-center justify-center p-5 sm:p-8 lg:p-10 flex-1 lg:h-full lg:overflow-y-auto">
        <div className="w-full max-w-[420px] my-auto">
          <div className="text-center mb-6 select-none">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[0.22em] uppercase text-[#0B1A3E]">
              ADVISTA
            </h2>
            <p className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] uppercase text-[#687184] mt-0.5">
              powered by <strong className="font-bold text-[#0B1A3E]">TRIGGER10X</strong>
            </p>
          </div>

          {!submitted ? (
            <>
              <div className="text-center mb-5">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1A3E] tracking-tight">
                  Reset password
                </h3>
                <p className="text-sm text-[#687184] mt-1 font-normal">
                  Enter your account email to receive recovery instructions
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-[12px] bg-[#FDEBEC] border border-[#DC3545]/25 text-xs text-[#DC3545] font-medium text-center">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1.5 text-left"
                  >
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    className={`w-full h-[46px] px-3.5 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                      error ? "border-[#DC3545]" : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                    }`}
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-[46px] rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] disabled:bg-[#9DB5DA] disabled:cursor-not-allowed text-white text-sm font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center shadow-xs"
                  >
                    {loading ? "Sending instructions..." : "Send reset instructions"}
                  </button>
                </div>
              </form>

              <div className="text-center mt-6">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0867E8] hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" /> Back to Sign in
                </Link>
              </div>
            </>
          ) : (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 rounded-full bg-[#E4F7EC] text-[#16865C] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <h3 className="font-display text-2xl font-bold text-[#0B1A3E]">Check your email</h3>

              <p className="text-sm text-[#687184] leading-relaxed">
                We have sent password reset instructions to <strong className="text-[#0B1A3E] font-semibold">{email}</strong>. Please check your inbox and spam folder.
              </p>

              <div className="pt-4">
                <Link
                  href="/login"
                  className="w-full h-[46px] rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] text-white text-sm font-semibold transition-colors flex items-center justify-center"
                >
                  Return to Sign in
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
