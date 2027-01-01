"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";

import { apiPost } from "@/lib/api/client";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const uid = searchParams.get("uid") || "";
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const linkIncomplete = !uid || !token;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (isSubmitting) return;

    setError("");

    if (password !== passwordConfirm) {
      setError("The two passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      await apiPost<{ message?: string }>(
        "/auth/password-reset/confirm/",
        {
          uid,
          token,
          password,
          password_confirm: passwordConfirm,
        }
      );

      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "We could not reset your password. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 text-[var(--foreground)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 shadow-[0_20px_70px_rgba(60,41,100,0.10)]">
        <h1 className="text-xl font-semibold text-[var(--heading)]">
          Choose a new password
        </h1>

        {linkIncomplete && (
          <p className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-600">
            This reset link is incomplete. Request a new link from the
            forgot password page.
          </p>
        )}

        {done ? (
          <div className="mt-6">
            <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-700">
              Your password has been updated. You can now sign in.
            </p>

            <Link
              href="/login"
              className="mt-6 block rounded-xl bg-[var(--primary)] px-4 py-3 text-center text-sm font-medium text-white transition hover:bg-[var(--primary-deep)]"
            >
              Go to sign in
            </Link>
          </div>
        ) : (
          !linkIncomplete && (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-[var(--foreground)]"
                >
                  New password
                </label>

                <input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="At least 8 characters"
                  disabled={isSubmitting}
                  className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted-light)] focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="password-confirm"
                  className="mb-2 block text-sm font-medium text-[var(--foreground)]"
                >
                  Confirm new password
                </label>

                <input
                  id="password-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(event) =>
                    setPasswordConfirm(event.target.value)
                  }
                  placeholder="Re-enter your new password"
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
                {isSubmitting ? "Saving..." : "Save new password"}
              </button>
            </form>
          )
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}
