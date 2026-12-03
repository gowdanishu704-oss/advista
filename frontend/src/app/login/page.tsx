"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [urlError, setUrlError] = useState<string | null>(null);
  const [demoConfig, setDemoConfig] = useState<{
    enabled: boolean;
    email?: string;
    password?: string;
    displayName?: string;
    businessName?: string;
  }>({
    enabled: false,
    email: "demo@advista.com",
    password: "Advista@Demo2026!",
    displayName: "Demo Client",
    businessName: "ADVISTA Demo Business",
  });

  useEffect(() => {
    // Check for OAuth or redirect error in query string
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const err = params.get("error");
      if (err) {
        setUrlError(decodeURIComponent(err));
      }
    }

    // Check if demo account mode is enabled in current environment
    fetch("/api/v1/auth/demo-config")
      .then((res) => res.json())
      .then((data) => {
        if (data?.enabled) {
          setDemoConfig(data);
        }
      })
      .catch(() => {});
  }, []);

  const handleUseDemoAccount = () => {
    setEmail(demoConfig.email || "demo@advista.com");
    setPassword(demoConfig.password || "Advista@Demo2026!");
    setErrors({});
    setUrlError(null);
  };

  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};

    if (!email.trim()) {
      newErrors.email = "Email address is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!password) {
      newErrors.password = "Password is required";
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setErrors({});

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrors({
          password: data?.error?.message || "Invalid email address or password",
        });
        return;
      }

      // Store authenticated user profile in localStorage for client components
      if (typeof window !== "undefined" && data?.user) {
        localStorage.setItem("advista_current_user", JSON.stringify(data.user));
      }

      let nextRoute = "/home";
      if (typeof window !== "undefined") {
        const redirectParam = new URLSearchParams(window.location.search).get("redirect");
        if (redirectParam && redirectParam.startsWith("/") && !redirectParam.startsWith("//")) {
          nextRoute = redirectParam;
        }
      }
      router.push(nextRoute);
    } catch {
      setErrors({
        password: "Authentication service unavailable. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen md:h-screen md:max-h-screen w-full grid grid-cols-1 md:grid-cols-2 font-sans md:overflow-hidden bg-white select-none">
      {/* ============================================================== */}
      {/* LEFT COLUMN: LOGIN FORM (Centered, max-w-[400px], 50% width)   */}
      {/* ============================================================== */}
      <section className="login-form-panel bg-white flex flex-col items-center justify-center px-6 py-6 sm:px-8 xl:px-12 w-full min-h-screen md:h-full overflow-y-auto no-scrollbar">
        <div className="login-form-container w-full max-w-[390px] my-auto">
          {/* Top Form Branding */}
          <div className="text-center mb-2 select-none">
            <h2 className="text-xl sm:text-[22px] font-bold tracking-[0.24em] uppercase text-[#0B1A3E]">
              ADVISTA
            </h2>
            <p className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#687184] mt-0.5">
              powered by <strong className="font-bold text-[#0B1A3E]">TRIGGER10X</strong>
            </p>
          </div>

          {/* Welcome Heading */}
          <div className="text-center mb-3">
            <h3 className="text-xl sm:text-[23px] font-bold text-[#0B1A3E] tracking-tight">
              Welcome back
            </h3>
            <p className="text-xs text-[#687184] mt-0.5 font-normal">
              Sign in to your ADVISTA account.
            </p>
          </div>

          {/* Error Banner (e.g. from cancelled Google OAuth or session errors) */}
          {urlError && (
            <div className="mb-2.5 p-2.5 rounded-[12px] bg-[#FDEBEC] border border-[#DC3545]/25 text-xs text-[#DC3545] font-medium text-left flex items-center justify-between">
              <span>{urlError}</span>
              <button
                type="button"
                onClick={() => setUrlError(null)}
                className="text-[#DC3545] hover:opacity-80 ml-2 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-[#0B1A3E] mb-1 text-left"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                className={`w-full h-10 px-3.5 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                  errors.email
                    ? "border-[#DC3545] focus:border-[#DC3545] focus:ring-1 focus:ring-[#DC3545]"
                    : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-[#DC3545] font-medium text-left">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[#0B1A3E] mb-1 text-left"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  className={`w-full h-10 pl-3.5 pr-10 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                    errors.password
                      ? "border-[#DC3545] focus:border-[#DC3545] focus:ring-1 focus:ring-[#DC3545]"
                      : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                  }`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687184] hover:text-[#0B1A3E] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 stroke-[1.75]" />
                  ) : (
                    <Eye className="w-4 h-4 stroke-[1.75]" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-[#DC3545] font-medium text-left">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Forgot Password Link */}
            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#0867E8] underline hover:text-[#081A3B] transition-colors inline-block"
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit Primary Button */}
            <div className="pt-0.5">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] disabled:bg-[#9DB5DA] disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center shadow-xs"
              >
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <svg
                      className="animate-spin h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      />
                    </svg>
                    Signing in...
                  </span>
                ) : (
                  "Sign in"
                )}
              </button>

              {/* Use Demo Account Button — Active when enabled in config */}
              {demoConfig.enabled && (
                <button
                  type="button"
                  onClick={handleUseDemoAccount}
                  className="w-full h-9.5 rounded-[12px] border border-[#0867E8] bg-white hover:bg-[#E9F2FF] text-[#0867E8] text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer mt-2 shadow-xs"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5AA8FA] animate-pulse" />
                  Use Demo Account
                </button>
              )}
            </div>
          </form>

          {/* Social Divider */}
          <div className="relative my-2.5 flex items-center justify-center select-none">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E3E8F2]"></div>
            </div>
            <div className="relative bg-white px-3 text-[10px] uppercase tracking-wider text-[#687184]">
              or continue with
            </div>
          </div>

          {/* Google Sign-In Button */}
          <div>
            <a
              href="/api/v1/auth/google"
              className="w-full h-10 rounded-[12px] border border-[#E3E8F2] hover:border-[#D9E2EF] bg-white hover:bg-[#F5F6FC] text-[#0B1A3E] text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 cursor-pointer shadow-xs select-none"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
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
              Continue with Google
            </a>
          </div>

          {/* Registration Link */}
          <div className="text-center mt-2.5 text-xs text-[#687184]">
            New to ADVISTA?{" "}
            <Link
              href="/register"
              className="font-medium text-[#0867E8] underline hover:text-[#081A3B] transition-colors"
            >
              Create account
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* RIGHT COLUMN: FINISHED PROMO ARTWORK (Exact 50% width on >=md)  */}
      {/* ============================================================== */}
      <section
        className="login-image-panel hidden md:flex items-center justify-center relative w-full h-full overflow-hidden select-none bg-[#0D1B40]"
        aria-label="Advista Promotion"
      >
        <img
          src="/images/login-hero.png"
          alt="Advista, AI-powered advertising made simple"
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-center pointer-events-none select-none block"
        />
      </section>
    </main>
  );
}
