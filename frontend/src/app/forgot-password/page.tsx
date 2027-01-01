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
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 text-[var(--foreground)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 shadow-[0_20px_70px_rgba(60,41,100,0.10)]">
        <h1 className="text-xl font-semibold text-[var(--heading)]">
          Reset your password
        </h1>

        <p className="mt-2 text-sm text-[var(--muted)]">
          Enter your account email address. We will send you a link
          to choose a new password.
        </p>

        {message ? (
          <div className="mt-6">
            <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-700">
              {message}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-[var(--foreground)]"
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
                className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted-light)] focus:border-[var(--primary)]"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-12 w-full rounded-xl bg-[var(--primary)] text-sm font-semibold text-white transition hover:bg-[var(--primary-deep)] disabled:opacity-60"
            >
              {isSubmitting ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="text-xs text-[var(--muted)] hover:text-[var(--primary)]"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
