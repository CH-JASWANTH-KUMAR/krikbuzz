"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon, CricketIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export function MobileBottomNav({ matchId = "demo" }: { matchId?: string }) {
  const pathname = usePathname();
  const basePath = `/matches/${matchId}`;

  const items = [
    {
      label: "Matches",
      href: "/",
      icon: "matches" as const,
      active: pathname === "/" || pathname === "/matches",
    },
    {
      label: "Live",
      href: basePath,
      icon: "live" as const,
      active:
        pathname === basePath ||
        pathname === `${basePath}/scorecard` ||
        pathname === `${basePath}/commentary` ||
        pathname === `${basePath}/predictions` ||
        pathname === `${basePath}/leaderboard`,
    },
    {
      label: "Fan Zone",
      href: `${basePath}/fan-zone`,
      icon: "fan_zone" as const,
      active: pathname === `${basePath}/fan-zone`,
    },
    {
      label: "Ask AI",
      href: `${basePath}/ask`,
      icon: "ask" as const,
      active: pathname === `${basePath}/ask`,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-navigation md:hidden"
    >
      <div className="grid grid-cols-4 px-2 pt-1.5">
        {items.map((item) => {
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                item.active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.icon === "matches" && <CricketIcon name="trophy" size={17} />}
              {item.icon === "live" && <CricketIcon name="live_match" size={17} />}
              {item.icon === "fan_zone" && <AppIcon name="message" size={17} />}
              {item.icon === "ask" && <AppIcon name="sparkles" size={17} />}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
