"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, MessageSquare, Radio, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileBottomNav({ matchId = "demo" }: { matchId?: string }) {
  const pathname = usePathname();
  const basePath = `/matches/${matchId}`;

  const items = [
    {
      label: "Matches",
      href: "/",
      icon: LayoutGrid,
      active: pathname === "/",
    },
    {
      label: "Live",
      href: basePath,
      icon: Radio,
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
      icon: MessageSquare,
      active: pathname === `${basePath}/fan-zone`,
    },
    {
      label: "Ask AI",
      href: `${basePath}/ask`,
      icon: Sparkles,
      active: pathname === `${basePath}/ask`,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md md:hidden"
    >
      <div className="grid grid-cols-4 px-2 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                item.active ? "text-accent" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4.5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
