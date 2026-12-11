"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Database,
  HardDrive,
  KeyRound,
  BarChart3,
  Plug,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  Plus,
  BookOpen,
} from "lucide-react";
import { DevLKIcon, DevLKWordmark } from "@/components/brand/devlk-brand";
import { cn } from "@/lib/format";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
  { label: "Projects", href: "/dashboard/projects", icon: FolderKanban },
  { label: "Integrations", href: "/dashboard/integrations", icon: Plug },
  { label: "Database", href: "/dashboard/database", icon: Database },
  { label: "File Storage", href: "/dashboard/storage", icon: HardDrive },
  { label: "API Keys", href: "/dashboard/api-keys", icon: KeyRound },
  { label: "Usage Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
  { label: "Documentation", href: "/docs", icon: BookOpen },
];

export function DashboardShell({
  userName,
  userEmail,
  workspaceName,
  children,
}: {
  userName: string;
  userEmail: string;
  workspaceName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2.5 border-b border-[var(--border-subtle)] px-4">
        <DevLKIcon className="h-7 w-7 shrink-0" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <DevLKWordmark className="h-4 w-auto" />
            <span className="text-xs font-medium text-[var(--text-muted)]">ImageHub</span>
          </div>
          <span className="block truncate text-[11px] text-[var(--text-muted)] leading-none mt-0.5">
            {workspaceName}
          </span>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors duration-150",
                active
                  ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-sunken)] hover:text-[var(--text-primary)]"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-3">
        <div className="mb-2 px-2">
          <p className="truncate text-xs font-medium text-[var(--text-primary)]">{userName}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">{userEmail}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          loading={loggingOut}
          onClick={handleLogout}
          className="w-full justify-start text-[var(--text-secondary)]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign out</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:block">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-64 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex justify-end p-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-sunken)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sunken)] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Workspace: <strong className="text-[var(--text-primary)]">{workspaceName}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sunken)] cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <Link href="/dashboard/projects/new">
              <Button size="sm" variant="primary">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Project</span>
              </Button>
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
