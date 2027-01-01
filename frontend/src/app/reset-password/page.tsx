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
    <main className="flex min-h-screen items-center justify-center bg-[#05090e] px-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <h1 className="text-xl font-semibold">Choose a new password</h1>

        {linkIncomplete && (
          <p className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">
            This reset link is incomplete. Request a new link from the
            forgot password page.
          </p>
        )}

        {done ? (
          <div className="mt-6">
            <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
              Your password has been updated. You can now sign in.
            </p>

            <Link
              href="/login"
              className="mt-6 block rounded-xl bg-[#0786AD] px-4 py-3 text-center text-sm font-medium text-white transition hover:bg-[#0997c4]"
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
                  className="mb-2 block text-sm font-medium"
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
                  className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#39D5F2]"
                />
              </div>

              <div>
                <label
                  htmlFor="password-confirm"
                  className="mb-2 block text-sm font-medium"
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
                {isSubmitting ? "Saving..." : "Save new password"}
              </button>
            </form>
          )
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}
