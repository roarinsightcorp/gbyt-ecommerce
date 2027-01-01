"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Tags,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";

import {
  getAdminAccess,
  getAdminUserSummary,
  type AdminAccess,
  type AdminUserSummary,
} from "@/lib/api/admin-users";

type Tone = "cyan" | "violet" | "emerald" | "amber";

const toneStyles: Record<
  Tone,
  { icon: string; bar: string; glow: string }
> = {
  cyan: {
    icon: "border-cyan-300/25 bg-cyan-400/10 text-cyan-300",
    bar: "bg-gradient-to-r from-cyan-400 to-sky-400",
    glow: "bg-cyan-400/10",
  },
  violet: {
    icon: "border-violet-300/25 bg-violet-400/10 text-violet-300",
    bar: "bg-gradient-to-r from-violet-400 to-fuchsia-400",
    glow: "bg-violet-400/10",
  },
  emerald: {
    icon: "border-emerald-300/25 bg-emerald-400/10 text-emerald-300",
    bar: "bg-gradient-to-r from-emerald-400 to-teal-400",
    glow: "bg-emerald-400/10",
  },
  amber: {
    icon: "border-amber-300/25 bg-amber-400/10 text-amber-300",
    bar: "bg-gradient-to-r from-amber-400 to-orange-400",
    glow: "bg-amber-400/10",
  },
};

const modules = [
  {
    label: "Products",
    href: "/admin/products",
    description: "Catalogue, variants, pricing and publishing.",
    icon: Package,
    accent: "text-cyan-300",
  },
  {
    label: "Orders",
    href: "/admin/orders",
    description: "Payments, fulfilment and order status.",
    icon: ShoppingCart,
    accent: "text-emerald-300",
  },
  {
    label: "Inventory",
    href: "/admin/inventory",
    description: "Stock levels, reservations and movements.",
    icon: Boxes,
    accent: "text-amber-300",
  },
  {
    label: "Users",
    href: "/admin/users",
    description: "Customers, staff accounts and access.",
    icon: Users,
    accent: "text-violet-300",
  },
  {
    label: "Categories",
    href: "/admin/categories",
    description: "Organize products into customer groups.",
    icon: Tags,
    accent: "text-sky-300",
  },
  {
    label: "Analytics",
    href: "/admin/analytics",
    description: "Business metrics and reporting workspace.",
    icon: BarChart3,
    accent: "text-fuchsia-300",
  },
];

export default function AdminPage() {
  const [access, setAccess] = useState<AdminAccess | null>(null);
  const [summary, setSummary] =
    useState<AdminUserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadAdminDashboard() {
      try {
        setLoading(true);
        setError(null);

        const adminAccess = await getAdminAccess();

        if (!mounted) {
          return;
        }

        setAccess(adminAccess);

        if (
          adminAccess.is_admin &&
          adminAccess.is_super_admin
        ) {
          const adminSummary =
            await getAdminUserSummary();

          if (!mounted) {
            return;
          }

          setSummary(adminSummary);
        }
      } catch (err) {
        if (!mounted) {
          return;
        }

        const status =
          typeof err === "object" &&
          err !== null &&
          "status" in err
            ? Number(
                (err as { status?: number }).status
              )
            : undefined;

        if (status === 401) {
          setError(
            "Your session has expired. Please sign in again."
          );
        } else if (status === 403) {
          setError(
            "You do not have permission to access the administration area."
          );
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load the admin dashboard."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadAdminDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="admin-card animate-pulse p-6 sm:p-8">
          <div className="h-5 w-36 rounded bg-white/[0.08]" />
          <div className="mt-4 h-9 w-64 rounded-lg bg-white/[0.08]" />
          <div className="mt-3 h-4 w-80 rounded bg-white/[0.06]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="admin-card animate-pulse p-5"
            >
              <div className="h-4 w-24 rounded bg-white/[0.07]" />
              <div className="mt-5 h-9 w-20 rounded bg-white/[0.08]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !access?.is_super_admin) {
    return (
      <section className="admin-card mx-auto max-w-2xl p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-red-400/20 bg-red-400/10 text-red-300">
          <ShieldAlert size={30} />
        </div>

        <h1 className="mt-5 text-2xl font-semibold text-white">
          Administration access required
        </h1>

        <p className="mt-3 text-sm text-slate-300">
          {error ||
            "This area is restricted to super administrators."}
        </p>

        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/[0.09]"
        >
          Return to sign in
        </Link>
      </section>
    );
  }

  const totalUsers = summary?.total_users ?? 0;
  const activeUsers = summary?.active_users ?? 0;
  const verifiedUsers = summary?.verified_users ?? 0;
  const inactiveUsers = summary?.inactive_users ?? 0;
  const unverifiedUsers = summary?.unverified_users ?? 0;

  const activePercent =
    totalUsers > 0
      ? Math.min(100, Math.round((activeUsers / totalUsers) * 100))
      : 0;

  const verifiedPercent =
    totalUsers > 0
      ? Math.min(100, Math.round((verifiedUsers / totalUsers) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="admin-card overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/25 bg-gradient-to-br from-cyan-400/20 to-sky-500/10 text-cyan-300 shadow-xl shadow-cyan-950/30">
              <ShieldCheck size={27} />
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                Administrator
              </div>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Admin Dashboard
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                Manage users, catalogue, orders, inventory and
                store operations from one clear control center.
              </p>
            </div>
          </div>

          <Link
            href="/admin/users"
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-950/40 transition hover:brightness-110"
          >
            <Users size={17} />
            Manage users
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      {/* Summary stats */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Users"
          value={totalUsers}
          detail="All registered accounts"
          icon={<Users size={19} />}
          tone="cyan"
        />

        <SummaryCard
          label="Customers"
          value={summary?.customers ?? 0}
          detail="Customer accounts"
          icon={<UserCheck size={19} />}
          tone="emerald"
        />

        <SummaryCard
          label="Staff"
          value={summary?.staff ?? 0}
          detail="Internal team accounts"
          icon={<UserCog size={19} />}
          tone="violet"
        />

        <SummaryCard
          label="Active Users"
          value={activeUsers}
          detail={`${inactiveUsers} inactive`}
          icon={<BadgeCheck size={19} />}
          tone="amber"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Account health */}
        <section className="admin-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Account health
              </h2>

              <p className="mt-1 text-sm text-slate-300">
                A quick view of user activity and email verification.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.12] bg-white/[0.04] p-2.5 text-cyan-300">
              <BadgeCheck size={20} />
            </div>
          </div>

          <div className="mt-7 space-y-6">
            <ProgressRow
              label="Active accounts"
              value={activeUsers}
              total={totalUsers}
              percent={activePercent}
              barClass="bg-gradient-to-r from-emerald-400 to-teal-400"
              note={`${inactiveUsers} inactive`}
            />

            <ProgressRow
              label="Verified email addresses"
              value={verifiedUsers}
              total={totalUsers}
              percent={verifiedPercent}
              barClass="bg-gradient-to-r from-cyan-400 to-sky-400"
              note={`${unverifiedUsers} unverified`}
            />
          </div>
        </section>

        {/* Quick access */}
        <section className="admin-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Quick access
              </h2>

              <p className="mt-1 text-sm text-slate-300">
                Jump straight into a management area.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <QuickLink
              href="/admin/products"
              label="Products"
              description="Catalogue and variants"
              icon={<Package size={18} />}
            />

            <QuickLink
              href="/admin/orders"
              label="Orders"
              description="Payments and fulfilment"
              icon={<ShoppingCart size={18} />}
            />

            <QuickLink
              href="/admin/inventory"
              label="Inventory"
              description="Stock and movements"
              icon={<Boxes size={18} />}
            />

            <QuickLink
              href="/admin/users"
              label="Users"
              description="Customers and staff"
              icon={<Users size={18} />}
            />
          </div>
        </section>
      </div>

      {/* Modules */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Management modules
            </h2>

            <p className="mt-1 text-sm text-slate-300">
              Every operational area in the G-BYT admin console.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => {
            const Icon = module.icon;

            return (
              <Link
                key={module.href}
                href={module.href}
                className="admin-card group p-5 transition duration-200 hover:-translate-y-0.5 hover:border-cyan-300/30"
              >
                <div className="flex items-start justify-between gap-4">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.05] ${module.accent}`}
                  >
                    <Icon size={21} />
                  </div>

                  <ArrowUpRight
                    size={18}
                    className="text-slate-400 transition group-hover:text-cyan-300"
                  />
                </div>

                <h3 className="mt-4 text-base font-semibold text-white">
                  {module.label}
                </h3>

                <p className="mt-1.5 text-sm leading-6 text-slate-300">
                  {module.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  icon: React.ReactNode;
  tone: Tone;
}) {
  const styles = toneStyles[tone];

  return (
    <article className="admin-card relative overflow-hidden p-5">
      <div
        className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl ${styles.glow}`}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-300">
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-white">
            {value.toLocaleString()}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${styles.icon}`}
        >
          {icon}
        </div>
      </div>

      <p className="relative mt-3 text-xs text-slate-400">
        {detail}
      </p>
    </article>
  );
}

function ProgressRow({
  label,
  value,
  total,
  percent,
  barClass,
  note,
}: {
  label: string;
  value: number;
  total: number;
  percent: number;
  barClass: string;
  note: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-100">
          {label}
        </span>

        <span className="text-slate-300">
          {value.toLocaleString()} / {total.toLocaleString()}
        </span>
      </div>

      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
        <span>{percent}% of accounts</span>
        <span>{note}</span>
      </div>
    </div>
  );
}

function QuickLink({
  href,
  label,
  description,
  icon,
}: {
  href: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-white/[0.10] bg-white/[0.04] p-3 transition hover:border-cyan-300/30 hover:bg-cyan-400/[0.07]"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.05] text-cyan-300">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-white">
          {label}
        </div>

        <div className="truncate text-xs text-slate-400">
          {description}
        </div>
      </div>

      <ArrowUpRight
        size={16}
        className="text-slate-400 transition group-hover:text-cyan-300"
      />
    </Link>
  );
}
