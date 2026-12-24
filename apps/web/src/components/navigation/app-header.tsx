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
  { href: "/", label: "Home", icon: "app:home", match: (p: string) => p === "/" },
  { href: "/matches", label: "Matches", icon: "cricket:trophy", match: (p: string) => p === "/matches" },
  {
    href: "/matches/demo",
    label: "Demo Centre",
    icon: "cricket:live_match",
    match: (p: string) => p.startsWith("/matches/demo"),
  },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-navigation/95 backdrop-blur-md">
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

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex h-14 items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.icon === "app:home" && (
                    <AppIcon
                      name="home"
                      size={16}
                      className={active ? "text-accent" : "text-muted-foreground"}
                    />
                  )}
                  {item.icon === "cricket:trophy" && (
                    <CricketIcon
                      name="trophy"
                      size={16}
                      className={active ? "text-accent" : "text-muted-foreground"}
                    />
                  )}
                  {item.icon === "cricket:live_match" && (
                    <CricketIcon
                      name="live_match"
                      size={16}
                      className={active ? "text-accent" : "text-muted-foreground"}
                    />
                  )}
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-primary"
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
                <AppIcon name="user" size={20} />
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
                  <AppIcon name="logout" size={16} />
                  Sign out
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/login" className="cursor-pointer">
                      <AppIcon name="login" size={16} />
                      Sign in
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/signup" className="cursor-pointer">
                      <AppIcon name="user" size={16} />
                      Create account
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem asChild>
                <Link href="/admin" className="cursor-pointer text-muted-foreground">
                  <AppIcon name="shield_check" size={16} />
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
