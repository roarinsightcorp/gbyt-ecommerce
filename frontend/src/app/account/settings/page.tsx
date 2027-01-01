"use client";

import Link from "next/link";
import { ArrowLeft, Palette, Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 top-20 h-80 w-80 rounded-full bg-[#c4a7f5]/20 blur-3xl" />

        <div className="absolute -right-32 top-60 h-96 w-96 rounded-full bg-[#8e6bc8]/15 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:px-10">
        <Link
          href="/account"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[var(--primary)]"
        >
          <ArrowLeft size={16} />
          Back to account
        </Link>

        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--primary)]/15 bg-white/70 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[var(--primary-deep)] shadow-sm backdrop-blur-xl">
            <Settings size={14} />
            Account settings
          </div>

          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            Settings
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Personalize your GBYT Global Links experience.
          </p>
        </div>

        <section className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_20px_70px_rgba(60,41,100,0.08)] backdrop-blur-2xl sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <Palette size={21} />
            </div>

            <div>
              <h2 className="text-lg font-bold">
                Appearance
              </h2>

              <p className="mt-1 text-sm leading-6 text-slate-500">
                GBYT Global Links uses one theme: lilac and white.
                It applies to every page.
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-4 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white">
              <Palette size={20} />
            </div>

            <div>
              <h3 className="text-sm font-bold">
                Lilac &amp; White
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                The current site theme.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
