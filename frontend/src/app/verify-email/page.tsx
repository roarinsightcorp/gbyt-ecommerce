"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { apiPost } from "@/lib/api/client";

type VerificationState = "verifying" | "success" | "error";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const uid = searchParams.get("uid") || "";
  const token = searchParams.get("token") || "";

  const missingParams = !uid || !token;
  const [state, setState] = useState<VerificationState>("verifying");
  const [message, setMessage] = useState("Verifying your email address...");
  const started = useRef(false);

  const effectiveState: VerificationState = missingParams ? "error" : state;
  const effectiveMessage = missingParams
    ? "This verification link is incomplete."
    : message;

  useEffect(() => {
    if (missingParams || started.current) return;
    started.current = true;

    apiPost<{ message?: string }>("/auth/verify-email/", { uid, token })
      .then((response) => {
        setState("success");
        setMessage(
          response.message || "Your email address has been verified.",
        );
      })
      .catch((error: unknown) => {
        setState("error");
        setMessage(
          error instanceof Error && error.message
            ? error.message
            : "This verification link is invalid or has expired.",
        );
      });
  }, [uid, token, missingParams]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 text-[var(--foreground)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-[0_20px_70px_rgba(60,41,100,0.10)]">
        {effectiveState === "verifying" && (
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[var(--primary)]" />
        )}

        {effectiveState === "success" && (
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        )}

        {effectiveState === "error" && (
          <XCircle className="mx-auto h-10 w-10 text-red-600" />
        )}

        <h1 className="mt-4 text-xl font-semibold text-[var(--heading)]">
          {effectiveState === "verifying"
            ? "Verifying email"
            : effectiveState === "success"
              ? "Email verified"
              : "Verification failed"}
        </h1>

        <p className="mt-2 text-sm text-[var(--muted)]">{effectiveMessage}</p>

        {effectiveState !== "verifying" && (
          <div className="mt-6 flex flex-col gap-3">
            <Link
              href="/account"
              className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--primary-deep)]"
            >
              Go to my account
            </Link>

            <Link
              href="/login"
              className="text-xs text-[var(--muted)] hover:text-[var(--primary)]"
            >
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[var(--background)]">
          <Loader2 className="h-10 w-10 animate-spin text-[var(--primary)]" />
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
