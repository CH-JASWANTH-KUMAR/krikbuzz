"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, Radio, ShieldCheck, UserCircle2 } from "lucide-react";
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

export function AppHeader() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();
  const isHome = pathname === "/";
  const isDemo = pathname.startsWith("/matches/demo");

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className="flex size-8 items-center justify-center rounded-lg bg-primary font-score text-lg font-extrabold tracking-tight text-primary-foreground"
              aria-hidden="true"
            >
              KB
            </span>
            <span className="font-score text-xl font-bold tracking-wide text-foreground">
              KRIKBUZZ <span className="text-accent">LIVE</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            <Link
              href="/"
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                isHome
                  ? "bg-surface-selected text-foreground"
                  : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
              )}
            >
              Matches
            </Link>
            <Link
              href="/matches/demo"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                isDemo
                  ? "bg-surface-selected text-foreground"
                  : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
              )}
            >
              <Radio className="size-3.5 text-danger" aria-hidden="true" />
              Live Demo
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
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
            <div className="hidden items-center gap-2 md:flex">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
              <Button
                size="sm"
                asChild
                className="bg-primary text-primary-foreground hover:bg-primary-hover"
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
                className="size-10 rounded-full text-foreground md:size-9"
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
