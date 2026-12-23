"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  LogIn,
  LogOut,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  UserCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { ConnectionIndicator } from "./connection-indicator";

const NAV_ITEMS = [
  { href: "/", label: "Matches", match: (p: string) => p === "/" },
  {
    href: "/matches/demo",
    label: "Live Match",
    icon: Radio,
    isLive: true,
    match: (p: string) => p === "/matches/demo",
  },
  {
    href: "/matches/demo/scorecard",
    label: "Scorecard",
    icon: ClipboardList,
    match: (p: string) => p.startsWith("/matches/demo/scorecard"),
  },
  {
    href: "/matches/demo/commentary",
    label: "Commentary",
    icon: MessageSquare,
    match: (p: string) => p.startsWith("/matches/demo/commentary"),
  },
  {
    href: "/matches/demo/predictions",
    label: "Predictions",
    icon: Target,
    match: (p: string) => p.startsWith("/matches/demo/predictions"),
  },
  {
    href: "/matches/demo/ask",
    label: "Ask Match",
    icon: Sparkles,
    match: (p: string) => p.startsWith("/matches/demo/ask"),
  },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-5 lg:gap-7">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className="flex size-8 items-center justify-center rounded-md bg-primary font-score text-lg font-extrabold tracking-tight text-primary-foreground"
              aria-hidden="true"
            >
              KB
            </span>
            <span className="font-score text-xl font-bold tracking-wide text-foreground">
              KRIKBUZZ <span className="text-accent">LIVE</span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              const Icon = "icon" in item ? item.icon : null;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex h-14 items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    item.href === "/matches/demo/commentary" && "hidden lg:inline-flex",
                    item.href === "/matches/demo/ask" && "hidden xl:inline-flex",
                  )}
                >
                  {Icon && (
                    <Icon
                      className={cn(
                        "size-3.5",
                        "isLive" in item && item.isLive
                          ? "text-danger"
                          : active
                            ? "text-accent"
                            : "text-text-subtle",
                      )}
                      aria-hidden="true"
                    />
                  )}
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-accent"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden sm:inline-flex">
            <ConnectionIndicator />
          </span>
          <span className="inline-flex sm:hidden">
            <ConnectionIndicator compact />
          </span>

          {isAuthenticated && user ? (
            <span className="hidden text-xs font-semibold text-foreground md:inline-flex">
              {user.name}
            </span>
          ) : (
            <div className="hidden items-center gap-1.5 md:flex">
              <Button variant="ghost" size="sm" asChild className="h-8 text-xs">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button
                size="sm"
                asChild
                className="h-8 bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                <Link href="/signup">Sign up</Link>
              </Button>
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-9 rounded-full text-foreground"
                aria-label="Account menu"
              >
                <UserCircle2 className="size-5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-52 border-border bg-popover text-popover-foreground"
            >
              <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                {user ? `${user.name} (${user.role})` : "Account"}
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              {isAuthenticated ? (
                <DropdownMenuItem onClick={logout} className="cursor-pointer">
                  <LogOut className="size-4" aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/login" className="cursor-pointer">
                      <LogIn className="size-4" aria-hidden="true" />
                      Sign in
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/signup" className="cursor-pointer">
                      <UserCircle2 className="size-4" aria-hidden="true" />
                      Create account
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem asChild>
                <Link href="/admin" className="cursor-pointer text-muted-foreground">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Admin controls
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
