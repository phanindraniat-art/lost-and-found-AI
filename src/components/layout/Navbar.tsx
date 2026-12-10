"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/report-lost", label: "Report Lost" },
  { href: "/report-found", label: "Report Found" },
  { href: "/matches", label: "Find Matches" },
  { href: "/my-reports", label: "My Reports" },
  { href: "/notifications", label: "Notifications" },
  { href: "/recovery", label: "Recovery Center" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

interface NavbarProps {
  profile: Profile | null;
  unreadCount: number;
}

export function Navbar({ profile, unreadCount }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setMenuOpen(false);
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />

        {/* Desktop navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden xl:flex items-center gap-0.5"
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-blue-500/15 text-cyan-300"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.label}
                  {item.href === "/notifications" && unreadCount > 0 && (
                    <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cyan-500 px-1 text-[10px] font-bold text-slate-950">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Auth / User dropdown */}
        <div className="flex items-center gap-2">
          {profile ? (
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-700 hover:bg-slate-800 transition-colors"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-500 text-xs font-bold text-white">
                  {(profile.full_name || profile.email || "U")
                    .charAt(0)
                    .toUpperCase()}
                </div>
                <span className="max-w-[120px] truncate text-xs font-medium">
                  {profile.full_name || profile.email}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-800 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl"
                >
                  <div className="border-b border-slate-800 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-white">
                      {profile.full_name || "Account"}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {profile.email}
                    </p>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-cyan-400" />
                    Dashboard
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    <User className="h-3.5 w-3.5 text-blue-400" />
                    Profile & Preferences
                  </Link>
                  <Link
                    href="/notifications"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      <Bell className="h-3.5 w-3.5 text-violet-400" />
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                  {(profile.role === "admin" || profile.role === "moderator") && (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-amber-300 hover:bg-slate-800"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Admin Supervision
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-slate-800 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth/login">Login</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/auth/register">Register</Link>
              </Button>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex xl:hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-slate-200 hover:bg-slate-800"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-slate-800 bg-slate-950/95 px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium",
                    active
                      ? "bg-blue-500/15 text-cyan-300"
                      : "text-slate-300 hover:bg-slate-900"
                  )}
                >
                  <span>{item.label}</span>
                  {item.href === "/notifications" && unreadCount > 0 && (
                    <span className="rounded-full bg-cyan-500 px-1.5 text-[10px] font-bold text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="border-t border-slate-800 pt-3 flex flex-col gap-2">
            {profile ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 text-sm text-slate-200"
                >
                  <User className="h-4 w-4 text-cyan-400" />
                  Profile ({profile.full_name || profile.email})
                </Link>
                {(profile.role === "admin" || profile.role === "moderator") && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-sm text-amber-300"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Admin Dashboard
                  </Link>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleLogout}
                  className="w-full"
                >
                  Sign Out
                </Button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" asChild>
                  <Link href="/auth/login" onClick={() => setMobileOpen(false)}>
                    Login
                  </Link>
                </Button>
                <Button asChild>
                  <Link
                    href="/auth/register"
                    onClick={() => setMobileOpen(false)}
                  >
                    Register
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
