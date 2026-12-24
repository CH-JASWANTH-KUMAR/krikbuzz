"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon, CricketIcon } from "@/components/icons";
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
import { ThemeToggle } from "./theme-toggle";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: "home", match: (p: string) => p === "/" },
  {
    href: "/matches",
    label: "Matches",
    icon: "trophy",
    match: (p: string) => p === "/matches" || (p.startsWith("/matches/") && !p.startsWith("/matches/demo")),
  },
  {
    href: "/matches/demo",
    label: "Demo Centre",
    icon: "live_match",
    match: (p: string) => p.startsWith("/matches/demo"),
  },
  {
    href: "/profile",
    label: "Profile",
    icon: "user",
    match: (p: string) => p === "/profile",
  },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-navigation">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-6 lg:gap-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className="flex size-7 items-center justify-center rounded-sm bg-primary font-score text-sm font-extrabold tracking-tight text-primary-foreground"
              aria-hidden="true"
            >
              KB
            </span>
            <span className="font-score text-lg font-bold tracking-[0.06em] text-foreground">
              KRIKBUZZ{" "}
              <span className="font-sans text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Live
              </span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-14 items-center gap-1.5 px-3 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.icon === "home" && (
                    <AppIcon
                      name="home"
                      size={15}
                      className={active ? "text-foreground" : "text-muted-foreground"}
                    />
                  )}
                  {item.icon === "trophy" && (
                    <CricketIcon
                      name="trophy"
                      size={15}
                      className={active ? "text-foreground" : "text-muted-foreground"}
                    />
                  )}
                  {item.icon === "live_match" && (
                    <CricketIcon
                      name="live_match"
                      size={15}
                      className={active ? "text-foreground" : "text-muted-foreground"}
                    />
                  )}
                  {item.icon === "user" && (
                    <AppIcon
                      name="user"
                      size={15}
                      className={active ? "text-foreground" : "text-muted-foreground"}
                    />
                  )}
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0 h-[2px] bg-foreground"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <span className="hidden sm:inline-flex">
            <ConnectionIndicator />
          </span>
          <span className="inline-flex sm:hidden">
            <ConnectionIndicator compact />
          </span>

          <ThemeToggle />

          {isAuthenticated && user ? (
            <Link
              href="/profile"
              className="hidden text-xs font-medium text-secondary-foreground transition-colors hover:text-foreground md:inline-flex"
            >
              {user.name}
            </Link>
          ) : (
            <div className="hidden items-center gap-1.5 md:flex">
              <Button variant="ghost" size="sm" asChild className="h-8 px-2.5 text-xs">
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
                className="size-8 rounded-full text-foreground"
                aria-label="Account menu"
              >
                <AppIcon name="user" size={18} />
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
              <DropdownMenuItem asChild>
                <Link href="/profile" className="cursor-pointer">
                  <AppIcon name="user" size={15} />
                  Profile
                </Link>
              </DropdownMenuItem>
              {isAuthenticated ? (
                <DropdownMenuItem onClick={logout} className="cursor-pointer">
                  <AppIcon name="logout" size={15} />
                  Sign out
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/login" className="cursor-pointer">
                      <AppIcon name="login" size={15} />
                      Sign in
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/signup" className="cursor-pointer">
                      <AppIcon name="user" size={15} />
                      Create account
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
              {user?.role === "admin" && (
                <>
                  <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="cursor-pointer text-muted-foreground">
                      <AppIcon name="shield_check" size={15} />
                      Admin controls
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
