
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuthContext } from "@/providers/auth-provider";

interface StaffLayoutProps {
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
}

const navigation: NavigationItem[] = [
  {
    label: "Dashboard",
    href: "/staff",
    icon: LayoutDashboard,
  },
  {
    label: "Orders",
    href: "/staff/orders",
    icon: ClipboardList,
  },
  {
    label: "Inventory",
    href: "/staff/inventory",
    icon: Boxes,
  },
];

export default function StaffLayout({
  children,
}: StaffLayoutProps) {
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

  const isRegularStaff =
    user?.role === "STAFF" && !user.is_admin;

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !user) {
      router.replace(
        `/login?next=${encodeURIComponent(pathname || "/staff")}`,
      );
      return;
    }

    if (user.role === "STAFF" && user.is_admin) {
      router.replace("/admin");
      return;
    }

    if (user.role !== "STAFF") {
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
    if (isLoggingOut) return;

    try {
      setIsLoggingOut(true);
      await logout();
      router.replace("/login");
    } catch (error) {
      console.error("Staff logout failed:", error);
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  function isActive(href: string) {
    if (href === "/staff") {
      return pathname === "/staff";
    }

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  const activePage =
  navigation.find((item) => isActive(item.href))?.label ||
  "Staff Workspace";

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8ff] text-[#241b35]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative h-12 w-12">
            <div className="h-12 w-12 rounded-full border-2 border-[#e6dff7]" />
            <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#6f4aa8]" />
          </div>
          <p className="text-sm text-[#241b35]/50">
            Verifying staff access...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isRegularStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8ff] text-[#241b35]">
        <div className="text-center">
          <ShieldCheck
            size={28}
            className="mx-auto text-[#6f4aa8]"
          />
          <h1 className="mt-4 text-lg font-semibold">
            Checking access
          </h1>
          <p className="mt-1 text-sm text-[#241b35]/45">
            Redirecting you to the appropriate area...
          </p>
        </div>
      </div>
    );
  }

  const initials = (
    user.first_name?.[0] ||
    user.email?.[0] ||
    "S"
  ).toUpperCase();

  const employeeName =
    [user.first_name, user.last_name]
      .filter(Boolean)
      .join(" ") || user.email;

  return (
    <div className="min-h-screen bg-[#faf8ff] text-[#241b35]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          flex flex-col
          border-r border-[#e6dff7]
          bg-[#ffffff]/95
          shadow-2xl shadow-[#8e6bc8]/30
          backdrop-blur-2xl
          transition-all duration-300
          ${collapsed ? "w-[84px]" : "w-[270px]"}
          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }
        `}
      >
        <div
          className={`
            flex h-[76px] shrink-0 items-center
            border-b border-[#e6dff7] px-5
            ${collapsed ? "justify-center" : "justify-between"}
          `}
        >
          <Link
            href="/staff"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6f4aa8]/20 bg-[#a584dd]/10">
              <ShieldCheck
                size={21}
                className="text-[#6f4aa8]"
              />
            </div>

            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-wide">
                  GBYT Global Links
                </div>
                <div className="truncate text-[10px] font-medium uppercase tracking-[0.18em] text-[#241b35]/35">
                  Staff Workspace
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-[#241b35]/40 hover:bg-[#f1e9fc] lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">
          {!collapsed && (
            <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#241b35]/25">
              Workspace
            </div>
          )}

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={`
                    group flex items-center gap-3 rounded-xl
                    px-3 py-2.5 text-sm font-medium
                    transition-all duration-200
                    ${collapsed ? "lg:justify-center" : ""}
                    ${
                      active
                        ? "border border-[#a584dd]/20 bg-[#a584dd]/10 text-[#241b35]"
                        : "text-[#241b35]/45 hover:bg-[#f1e9fc] hover:text-[#241b35]/85"
                    }
                  `}
                >
                  <Icon
                    size={18}
                    strokeWidth={active ? 2.2 : 1.8}
                    className={
                      active
                        ? "shrink-0 text-[#6f4aa8]"
                        : "shrink-0 text-[#241b35]/35 group-hover:text-[#241b35]/70"
                    }
                  />

                  {!collapsed && (
                    <span className="truncate">
                      {item.label}
                    </span>
                  )}

                  {!collapsed && active && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#6f4aa8]" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="shrink-0 border-t border-[#e6dff7] p-3">
          {!collapsed && (
            <div className="mb-2 rounded-xl border border-[#e6dff7] bg-[#f1e9fc] p-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#a584dd] to-[#8e6bc8] text-xs font-bold">
                  {initials}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">
                    {employeeName}
                  </div>
                  <div className="truncate text-[10px] text-[#241b35]/35">
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="mt-2 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-700/70">
                  Staff Member
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            title={collapsed ? "Sign out" : undefined}
            className={`
              flex w-full items-center gap-3 rounded-xl
              px-3 py-2.5 text-sm text-[#241b35]/45
              transition hover:bg-red-400/10 hover:text-red-700
              disabled:cursor-not-allowed disabled:opacity-50
              ${collapsed ? "lg:justify-center" : ""}
            `}
          >
            <LogOut
              size={17}
              className={isLoggingOut ? "animate-pulse" : ""}
            />
            {!collapsed && (
              <span>
                {isLoggingOut ? "Signing out..." : "Sign out"}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-[88px] hidden h-7 w-7 items-center justify-center rounded-full border border-[#e6dff7] bg-[#ffffff] text-[#241b35]/45 shadow-lg hover:text-[#241b35] lg:flex"
        >
          {collapsed ? (
            <ChevronRight size={14} />
          ) : (
            <ChevronLeft size={14} />
          )}
        </button>
      </aside>

      <div
        className={`
          min-h-screen transition-[padding] duration-300
          ${collapsed ? "lg:pl-[84px]" : "lg:pl-[270px]"}
        `}
      >
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#e6dff7] bg-[#faf8ff]/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-xl border border-[#e6dff7] bg-[#f1e9fc] p-2.5 text-[#241b35]/50 hover:bg-[#f1e9fc] lg:hidden"
            >
              <Menu size={19} />
            </button>

            <div>
              <div className="text-xs font-medium uppercase tracking-[0.16em] text-[#241b35]/25">
                GBYT Global Links Staff
              </div>
              <div className="mt-0.5 text-sm font-semibold">
                {activePage}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium text-[#241b35]/75">
                {employeeName}
              </div>
              <div className="text-[10px] text-[#241b35]/30">
                {user.staff_profile?.job_title || "Staff Member"}
              </div>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#a584dd]/20 bg-[#a584dd]/10 text-xs font-bold text-[#6f4aa8]">
              {initials}
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-76px)] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
