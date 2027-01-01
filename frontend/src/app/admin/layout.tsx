"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tags,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuthContext } from "@/providers/auth-provider";

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface NavigationItem {
  label: string;
  href: string;
  icon: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
  }>;
  description: string;
}

const mainNavigation: NavigationItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    description: "Store overview and daily administration.",
  },
  {
    label: "Users",
    href: "/admin/users",
    icon: Users,
    description: "Manage customers, staff and account access.",
  },
  {
    label: "Products",
    href: "/admin/products",
    icon: Package,
    description: "Manage catalogue, pricing, variants and publishing.",
  },
  {
    label: "Categories",
    href: "/admin/categories",
    icon: Tags,
    description: "Organize the catalogue into clear groups.",
  },
  {
    label: "Orders",
    href: "/admin/orders",
    icon: ShoppingCart,
    description: "Review payments, fulfilment and order lifecycle.",
  },
  {
    label: "Inventory",
    href: "/admin/inventory",
    icon: Boxes,
    description: "Monitor stock levels, reservations and movements.",
  },
];

const secondaryNavigation: NavigationItem[] = [
  {
    label: "Analytics",
    href: "/admin/analytics",
    icon: BarChart3,
    description: "Business metrics and operational reporting.",
  },
  {
    label: "Settings",
    href: "/admin/settings",
    icon: Settings,
    description: "Administrative configuration and preferences.",
  },
];

const allNavigation = [...mainNavigation, ...secondaryNavigation];

function isSafeInternalPath(path: string | null | undefined): boolean {
  if (!path) {
    return false;
  }

  return path.startsWith("/") && !path.startsWith("//");
}

function getLoginRedirect(pathname: string): string {
  const safePath = isSafeInternalPath(pathname)
    ? pathname
    : "/admin";

  return `/login?next=${encodeURIComponent(safePath)}`;
}

function getPageMeta(pathname: string): NavigationItem {
  if (pathname === "/admin") {
    return mainNavigation[0];
  }

  const match = allNavigation.find(
    (item) =>
      pathname === item.href ||
      pathname.startsWith(`${item.href}/`),
  );

  return (
    match ?? {
      label: "Administration",
      href: "/admin",
      icon: ShieldCheck,
      description: "GBYT Global Links administration console.",
    }
  );
}

export default function AdminLayout({
  children,
}: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const {
    user,
    isLoading,
    isAuthenticated,
    logout,
  } = useAuthContext();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const pageMeta = getPageMeta(pathname ?? "/admin");
  const showLabels = !collapsed || mobileOpen;

  /*
   * Frontend routing improves the user experience, but the backend
   * remains the actual security boundary. Only STAFF users with
   * is_admin=true may enter /admin.
   */
  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (!isAuthenticated || !user) {
      router.replace(getLoginRedirect(pathname));
      return;
    }

    if (user.role !== "STAFF" || !user.is_admin) {
      if (user.role === "STAFF") {
        router.replace("/staff");
        return;
      }

      router.replace("/account");
    }
  }, [
    isLoading,
    isAuthenticated,
    user,
    pathname,
    router,
  ]);

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    try {
      setIsLoggingOut(true);
      await logout();
      router.replace("/login");
    } catch (error) {
      console.error("Admin logout failed:", error);
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  function isNavigationActive(href: string): boolean {
    if (href === "/admin") {
      return pathname === "/admin";
    }

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  if (isLoading) {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center px-4 text-[#2a2140]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="h-14 w-14 rounded-full border-2 border-[#e6dff7]" />

            <div className="absolute inset-0 h-14 w-14 animate-spin rounded-full border-2 border-transparent border-t-violet-700" />
          </div>

          <div className="text-sm font-medium text-[#4a405e]">
            Verifying administrator access...
          </div>
        </div>
      </div>
    );
  }

  if (
    !isAuthenticated ||
    !user ||
    user.role !== "STAFF" ||
    !user.is_admin
  ) {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center px-4 text-[#2a2140]">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-500/20 bg-violet-500/10">
            <ShieldCheck
              size={28}
              className="text-violet-700"
            />
          </div>

          <div>
            <h1 className="text-lg font-semibold text-[#241b35]">
              Checking access
            </h1>

            <p className="mt-1 text-sm text-[#4a405e]">
              Redirecting you to the appropriate area...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell min-h-screen text-[#2a2140]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col
          border-r border-[#e6dff7]
          bg-[#ffffff]/95
          shadow-2xl shadow-[#8e6bc8]/40
          backdrop-blur-2xl
          transition-all duration-300
          ${collapsed ? "lg:w-[88px]" : "lg:w-[280px]"}
          ${mobileOpen ? "w-[280px] translate-x-0" : "w-[280px] -translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Brand */}
        <div
          className={`
            flex h-[76px] shrink-0 items-center
            border-b border-[#e6dff7]
            px-4
            ${showLabels ? "justify-between" : "lg:justify-center"}
          `}
        >
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-violet-700/25 bg-gradient-to-br from-violet-500/25 via-violet-500/10 to-violet-500/10 shadow-lg shadow-violet-200/40">
              <ShieldCheck
                size={22}
                className="text-violet-700"
              />
            </div>

            {showLabels && (
              <div className="min-w-0">
                <div className="truncate text-base font-bold tracking-tight text-[#241b35]">
                  GBYT Global Links
                </div>

                <div className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-700/80">
                  Admin Console
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-xl border border-[#e6dff7] bg-[#f1e9fc] p-2 text-[#4a405e] transition hover:bg-[#f1e9fc] hover:text-[#241b35] lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-5">
          {showLabels && (
            <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6f6585]">
              Operations
            </div>
          )}

          <nav className="space-y-1">
            {mainNavigation.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={isNavigationActive(item.href)}
                showLabel={showLabels}
                onNavigate={() => setMobileOpen(false)}
              />
            ))}
          </nav>

          <div className="my-5 h-px bg-[#f1e9fc]" />

          {showLabels && (
            <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6f6585]">
              Management
            </div>
          )}

          <nav className="space-y-1">
            {secondaryNavigation.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={isNavigationActive(item.href)}
                showLabel={showLabels}
                onNavigate={() => setMobileOpen(false)}
              />
            ))}
          </nav>
        </div>

        {/* User / Logout */}
        <div className="shrink-0 border-t border-[#e6dff7] p-3">
          {showLabels && user && (
            <div className="mb-3 rounded-2xl border border-[#e6dff7] bg-[#f1e9fc] p-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-600 text-sm font-bold text-white shadow-lg shadow-violet-200/30">
                  {(
                    user.first_name?.[0] ||
                    user.email?.[0] ||
                    "A"
                  ).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[#241b35]">
                    {user.first_name || user.email}
                  </div>

                  <div className="truncate text-xs text-[#6f6585]">
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />

                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Administrator
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            title={collapsed ? "Sign out" : undefined}
            aria-label={isLoggingOut ? "Signing out" : "Sign out"}
            className={`
              flex w-full items-center gap-3 rounded-xl
              border border-transparent px-3 py-2.5
              text-sm font-medium text-[#4a405e]
              transition-all duration-200
              hover:border-red-400/20 hover:bg-red-400/10 hover:text-red-700
              focus:outline-none focus:ring-2 focus:ring-red-400/30
              disabled:cursor-not-allowed disabled:opacity-50
              ${showLabels ? "" : "lg:justify-center"}
            `}
          >
            <LogOut
              size={17}
              className={isLoggingOut ? "animate-pulse" : ""}
            />

            {showLabels && (
              <span>
                {isLoggingOut ? "Signing out..." : "Sign out"}
              </span>
            )}
          </button>
        </div>

        {/* Desktop collapse button */}
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={
            collapsed ? "Expand sidebar" : "Collapse sidebar"
          }
          className="absolute -right-3 top-[88px] hidden h-7 w-7 items-center justify-center rounded-full border border-[#e6dff7] bg-[#ffffff] text-[#4a405e] shadow-xl transition hover:border-violet-700/40 hover:text-[#241b35] lg:flex"
        >
          {collapsed ? (
            <ChevronRight size={14} />
          ) : (
            <ChevronLeft size={14} />
          )}
        </button>
      </aside>

      {/* Main area */}
      <div
        className={`
          min-h-screen transition-[padding] duration-300
          ${collapsed ? "lg:pl-[88px]" : "lg:pl-[280px]"}
        `}
      >
        {/* Top header */}
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-[#e6dff7] bg-[#faf8ff]/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-xl border border-[#e6dff7] bg-[#f1e9fc] p-2.5 text-[#3a3050] transition hover:bg-[#f1e9fc] hover:text-[#241b35] lg:hidden"
            >
              <Menu size={19} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-700">
                <span className="hidden h-1.5 w-1.5 rounded-full bg-violet-700 sm:block" />
                GBYT Global Links Admin
              </div>

              <div className="mt-0.5 flex items-baseline gap-2">
                <h1 className="truncate text-base font-semibold text-[#241b35] sm:text-lg">
                  {pageMeta.label}
                </h1>

                <span className="hidden truncate text-xs text-[#6f6585] xl:inline">
                  {pageMeta.description}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="hidden items-center gap-2 rounded-xl border border-[#e6dff7] bg-[#f1e9fc] px-3.5 py-2 text-xs font-semibold text-[#3a3050] transition hover:border-violet-700/30 hover:bg-violet-500/10 hover:text-violet-700 md:inline-flex"
            >
              <Store size={15} />
              View storefront
            </Link>

            <div className="hidden text-right sm:block">
              <div className="text-xs font-semibold text-[#2a2140]">
                {user.first_name || "Administrator"}
              </div>

              <div className="text-[11px] text-[#6f6585]">
                {user.email}
              </div>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-violet-700/25 bg-violet-500/10 text-sm font-bold text-violet-700">
              {(
                user.first_name?.[0] ||
                user.email?.[0] ||
                "A"
              ).toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="min-h-[calc(100vh-76px)] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1500px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function NavLink({
  item,
  active,
  showLabel,
  onNavigate,
}: {
  item: NavigationItem;
  active: boolean;
  showLabel: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={showLabel ? undefined : item.label}
      aria-current={active ? "page" : undefined}
      className={`
        group relative flex items-center gap-3 overflow-hidden
        rounded-xl border px-3 py-2.5 text-sm font-medium
        transition-all duration-200
        ${showLabel ? "" : "lg:justify-center"}
        ${
          active
            ? "border-violet-700/25 bg-gradient-to-r from-violet-500/15 via-violet-500/[0.06] to-transparent text-[#241b35] shadow-lg shadow-violet-200/20"
            : "border-transparent text-[#4a405e] hover:border-[#e6dff7] hover:bg-[#f1e9fc] hover:text-[#241b35]"
        }
      `}
    >
      {active && (
        <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-violet-700 shadow-[0_0_12px_rgba(103,232,249,0.75)]" />
      )}

      <Icon
        size={18}
        strokeWidth={active ? 2.2 : 1.8}
        className={`
          shrink-0 transition-colors
          ${
            active
              ? "text-violet-700"
              : "text-[#6f6585] group-hover:text-violet-700"
          }
        `}
      />

      {showLabel && (
        <span className="truncate">{item.label}</span>
      )}

      {showLabel && active && (
        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-violet-700 shadow-[0_0_10px_rgba(103,232,249,0.8)]" />
      )}
    </Link>
  );
}
