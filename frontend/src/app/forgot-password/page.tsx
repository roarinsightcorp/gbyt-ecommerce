"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

import { apiPost } from "@/lib/api/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (isSubmitting) return;

    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await apiPost<{ message?: string }>(
        "/auth/password-reset/",
        { email: email.trim() }
      );

      setMessage(
        response.message ||
          "If an account exists for that email address, a reset link has been sent."
      );
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "We could not send the reset email. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#05090e] px-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <h1 className="text-xl font-semibold">Reset your password</h1>

        <p className="mt-2 text-sm text-white/60">
          Enter your account email address. We will send you a link
          to choose a new password.
        </p>

        {message ? (
          <div className="mt-6">
            <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
              {message}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                disabled={isSubmitting}
                className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#39D5F2]"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-12 w-full rounded-xl bg-[#0786AD] text-sm font-semibold text-white transition hover:bg-[#0997c4] disabled:opacity-60"
            >
              {isSubmitting ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="text-xs text-white/45 hover:text-white/75"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
