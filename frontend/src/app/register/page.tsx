"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    form?: string;
  }>({});

  const validate = () => {
    const newErrors: typeof errors = {};

    if (!name.trim()) {
      newErrors.name = "Full name is required";
    }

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

    if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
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
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrors({
          form: data?.error?.message || "Registration failed. Please try again.",
        });
        return;
      }

      if (typeof window !== "undefined" && data?.user) {
        localStorage.setItem("advista_current_user", JSON.stringify(data.user));
      }

      router.push("/home");
    } catch {
      setErrors({
        form: "Registration service unavailable. Please try again.",
      });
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
            Start scaling
            <br />
            your advertising.
          </h1>
          <p className="mt-3 sm:mt-4 text-base sm:text-lg font-normal text-[#B6C7E3] tracking-wide">
            Autonomous multi-channel campaigns powered by TRIGGER10X.
          </p>
        </div>

        <div className="hidden lg:block text-xs text-[#B6C7E3] font-medium">
          Advista · Premium Ad Automation
        </div>
      </section>

      {/* RIGHT COLUMN: REGISTRATION FORM */}
      <section className="bg-white flex flex-col items-center justify-center p-5 sm:p-8 lg:p-10 flex-1 lg:h-full lg:overflow-y-auto">
        <div className="w-full max-w-[420px] my-auto py-4">
          <div className="text-center mb-4 select-none">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[0.22em] uppercase text-[#0B1A3E]">
              ADVISTA
            </h2>
            <p className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] uppercase text-[#687184] mt-0.5">
              powered by <strong className="font-bold text-[#0B1A3E]">TRIGGER10X</strong>
            </p>
          </div>

          <div className="text-center mb-4">
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1A3E] tracking-tight">
              Create an account
            </h3>
            <p className="text-sm text-[#687184] mt-1 font-normal">
              Enter your details to get started with ADVISTA
            </p>
          </div>

          {errors.form && (
            <div className="mb-4 p-3 rounded-[12px] bg-[#FDEBEC] border border-[#DC3545]/25 text-xs text-[#DC3545] font-medium text-center">
              {errors.form}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div>
              <label
                htmlFor="name"
                className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1 text-left"
              >
                Full name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="Alex Sharma"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                className={`w-full h-[44px] px-3.5 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                  errors.name ? "border-[#DC3545] focus:border-[#DC3545]" : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                }`}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-[#DC3545] font-medium text-left">{errors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1 text-left"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                className={`w-full h-[44px] px-3.5 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                  errors.email ? "border-[#DC3545] focus:border-[#DC3545]" : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-[#DC3545] font-medium text-left">{errors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1 text-left"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  className={`w-full h-[44px] pl-3.5 pr-11 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                    errors.password ? "border-[#DC3545] focus:border-[#DC3545]" : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                  }`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#687184] hover:text-[#0B1A3E] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-[#DC3545] font-medium text-left">{errors.password}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-xs sm:text-sm font-semibold text-[#0B1A3E] mb-1 text-left"
              >
                Confirm password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                required
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }}
                className={`w-full h-[44px] px-3.5 rounded-[12px] bg-white border text-sm text-[#0B1A3E] placeholder-[#687184]/60 transition-colors focus:outline-none ${
                  errors.confirmPassword ? "border-[#DC3545] focus:border-[#DC3545]" : "border-[#D9E2EF] focus:border-[#0867E8] focus:ring-1 focus:ring-[#0867E8]"
                }`}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-[#DC3545] font-medium text-left">{errors.confirmPassword}</p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-[46px] rounded-[12px] bg-[#0867E8] hover:bg-[#0655C4] active:bg-[#0548A8] disabled:bg-[#9DB5DA] disabled:cursor-not-allowed text-white text-sm font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center shadow-xs"
              >
                {loading ? "Creating account..." : "Create account"}
              </button>
            </div>
          </form>

          <div className="text-center mt-5 text-xs sm:text-sm text-[#687184]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[#0867E8] underline hover:text-[#081A3B] transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
