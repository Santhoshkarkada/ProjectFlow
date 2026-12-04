"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("FORM"); // "FORM" | "OTP"
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSendOtp(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: cleanEmail,
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || "Could not send verification code");
        return;
      }

      setStep("OTP");
      setMessage(
        data?.message || `Verification code sent to ${cleanEmail}.`
      );
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyAndRegister(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: cleanEmail,
          password,
          otp: otp.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || "Invalid or expired verification code");
        return;
      }

      const loginRes = await signIn("credentials", {
        redirect: false,
        email: cleanEmail,
        password,
      });

      if (loginRes?.error) {
        router.push("/auth/login");
        return;
      }

      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        position: "relative",
        overflow: "hidden",
        background:
          "radial-gradient(circle at 50% 18%, rgba(59, 130, 246, 0.14), transparent 48%), radial-gradient(circle at 80% 85%, rgba(99, 102, 241, 0.1), transparent 42%), #050814",
      }}
      className="auth-page-wrapper text-slate-100"
    >
      {/* Subtle ambient glow behind the card */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          width: "460px",
          height: "460px",
          borderRadius: "9999px",
          background:
            "radial-gradient(circle, rgba(79, 70, 229, 0.16) 0%, rgba(5, 8, 20, 0) 70%)",
          filter: "blur(36px)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          width: "100%",
          maxWidth: "430px",
          margin: "0 auto",
          position: "relative",
          zIndex: 1,
          background:
            "linear-gradient(180deg, rgba(15, 23, 42, 0.92) 0%, rgba(9, 13, 28, 0.96) 100%)",
          boxShadow:
            "0 24px 60px -15px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(148, 163, 184, 0.1)",
        }}
        className="auth-card rounded-2xl p-8 backdrop-blur-xl"
      >
        {/* Brand mark & header */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 to-emerald-600/25 shadow-inner">
            <svg
              className="h-5 w-5 text-emerald-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
              />
            </svg>
          </div>

          <span className="mb-1.5 inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            ProjectFlow Workspace
          </span>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            {step === "FORM" ? "Create your account" : "Verify your email"}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            {step === "FORM"
              ? "Organize phases, assign tasks, and track team progress in one place."
              : `Enter the 6-digit code sent to ${email.trim().toLowerCase()}.`}
          </p>
        </div>

        {message && (
          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            {message}
          </div>
        )}

        {step === "FORM" ? (
          <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
            {/* Full Name */}
            <div>
              <label
                htmlFor="full-name"
                className="block text-xs font-medium text-slate-300"
              >
                Full Name
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-500">
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                    />
                  </svg>
                </span>
                <input
                  id="full-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  style={{ paddingLeft: "38px" }}
                  className="w-full rounded-xl border border-slate-800 bg-[#090D16]/90 py-2.5 pr-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            {/* Email Address */}
            <div>
              <label
                htmlFor="email-address"
                className="block text-xs font-medium text-slate-300"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-500">
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
                    />
                  </svg>
                </span>
                <input
                  id="email-address"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hello@example.com"
                  style={{ paddingLeft: "38px" }}
                  className="w-full rounded-xl border border-slate-800 bg-[#090D16]/90 py-2.5 pr-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-slate-300"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-500">
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
                    />
                  </svg>
                </span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ paddingLeft: "38px", paddingRight: "52px" }}
                  className="w-full rounded-xl border border-slate-800 bg-[#090D16]/90 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-3 flex items-center text-[11px] font-medium text-slate-400 transition hover:text-slate-200"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                background:
                  "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
                boxShadow: "0 10px 24px -6px rgba(59, 130, 246, 0.5)",
              }}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? "Sending Code..." : "Send Verification Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndRegister} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="otp-code"
                className="block text-xs font-medium text-slate-300"
              >
                6-Digit Verification Code
              </label>
              <input
                id="otp-code"
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16]/90 px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em] text-white placeholder-slate-600 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                background:
                  "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
                boxShadow: "0 10px 24px -6px rgba(59, 130, 246, 0.5)",
              }}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify & Create Account"}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setStep("FORM");
                  setOtp("");
                  setError("");
                  setMessage("");
                }}
                className="transition hover:text-white"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleSendOtp}
                className="font-medium text-emerald-400 transition hover:text-emerald-300"
              >
                Resend code
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 border-t border-slate-800/80 pt-5 text-center">
          <p className="text-xs text-slate-400">
            Already have an account?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-emerald-400 transition hover:text-emerald-300 hover:underline"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}