"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState("REQUEST"); // "REQUEST" | "RESET"
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleRequestCode(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || "Could not send reset code.");
        return;
      }
      setStep("RESET");
      setMessage(data?.message || "Check your email for the 6-digit code.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || "Failed to reset password.");
        return;
      }
      setMessage("Password reset! Redirecting to sign in...");
      setTimeout(() => router.push("/auth/login"), 1200);
    } catch {
      setError("Network error. Please try again.");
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
        background:
          "radial-gradient(circle at 50% 18%, rgba(59, 130, 246, 0.14), transparent 48%), #050814",
      }}
      className="text-slate-100"
    >
      <div
        style={{
          width: "100%",
          maxWidth: "430px",
          background:
            "linear-gradient(180deg, rgba(15, 23, 42, 0.92) 0%, rgba(9, 13, 28, 0.96) 100%)",
          boxShadow:
            "0 24px 60px -15px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(148, 163, 184, 0.1)",
        }}
        className="rounded-2xl p-8 backdrop-blur-xl"
      >
        <div className="text-center">
          <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            Account Recovery
          </span>
          <h1 className="mt-2 text-2xl font-bold text-white">
            {step === "REQUEST" ? "Forgot password?" : "Set new password"}
          </h1>
          <p className="mt-1.5 text-xs text-slate-400">
            {step === "REQUEST"
              ? "Enter your account email and we will send a 6-digit recovery code."
              : `Enter the 6-digit code sent to ${email.trim().toLowerCase()}.`}
          </p>
        </div>

        {message && (
          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {step === "REQUEST" ? (
          <form onSubmit={handleRequestCode} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16]/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                background:
                  "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
              }}
              className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {loading ? "Sending Code..." : "Send Recovery Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                6-Digit Recovery Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16]/90 px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em] text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                background:
                  "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
              }}
              className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {loading ? "Updating Password..." : "Reset Password"}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-slate-800/80 pt-5 text-center">
          <Link
            href="/auth/login"
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:underline"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}