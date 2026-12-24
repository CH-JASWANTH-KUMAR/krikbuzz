"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MoreHorizontal } from "lucide-react";

const PRIMARY_TABS = [
  { key: "overview", label: "Overview", segment: "" },
  { key: "scorecard", label: "Scorecard", segment: "/scorecard" },
  { key: "commentary", label: "Commentary", segment: "/commentary" },
  { key: "predictions", label: "Predictions", segment: "/predictions" },
  { key: "leaderboard", label: "Leaderboard", segment: "/leaderboard" },
] as const;

export function MatchTabs({ matchId }: { matchId: string }) {
  const pathname = usePathname();
  const basePath = `/matches/${matchId}`;

  return (
    <div className="flex items-center justify-between gap-2 border-b border-border">
      <nav
        aria-label="Match sections"
        className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto py-1"
      >
        {PRIMARY_TABS.map((tab) => {
          const href = `${basePath}${tab.segment}`;
          const isActive =
            tab.segment === ""
              ? pathname === basePath
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={tab.key}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative inline-flex min-h-[40px] shrink-0 items-center rounded-sm px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {isActive && (
                <span
                  className="absolute inset-x-3 -bottom-1 h-[2px] bg-foreground"
                  aria-hidden="true"
                />
              )}
            </Link>
          );
        })}

        {/* Direct tabs visible on laptop (1024-1279px); hidden on mobile (bottom nav) and 1280px+ (side rail) */}
        <Link
          href={`${basePath}/fan-zone`}
          aria-current={pathname === `${basePath}/fan-zone` ? "page" : undefined}
          className={cn(
            "relative hidden min-h-[40px] shrink-0 items-center gap-1.5 rounded-sm px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex min-[1280px]:hidden",
            pathname === `${basePath}/fan-zone`
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <AppIcon name="message" size={14} />
          Fan Zone
          {pathname === `${basePath}/fan-zone` && (
            <span
              className="absolute inset-x-3 -bottom-1 h-[2px] bg-foreground"
              aria-hidden="true"
            />
          )}
        </Link>
        <Link
          href={`${basePath}/ask`}
          aria-current={pathname === `${basePath}/ask` ? "page" : undefined}
          className={cn(
            "relative hidden min-h-[40px] shrink-0 items-center gap-1.5 rounded-sm px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex min-[1280px]:hidden",
            pathname === `${basePath}/ask`
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <AppIcon name="sparkles" size={14} />
          Ask Match
          {pathname === `${basePath}/ask` && (
            <span
              className="absolute inset-x-3 -bottom-1 h-[2px] bg-foreground"
              aria-hidden="true"
            />
          )}
        </Link>
      </nav>

      {/* Tablet contextual More menu (768-1023px) */}
      <div className="hidden shrink-0 md:flex lg:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" aria-label="More match sections">
              <MoreHorizontal className="size-4" aria-hidden="true" />
              More
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="border-border bg-popover text-popover-foreground">
            <DropdownMenuItem asChild>
              <Link href={`${basePath}/fan-zone`} className="cursor-pointer">
                <AppIcon name="message" size={14} />
                Fan Zone
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`${basePath}/ask`} className="cursor-pointer">
                <AppIcon name="sparkles" size={14} />
                Ask the Match
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
