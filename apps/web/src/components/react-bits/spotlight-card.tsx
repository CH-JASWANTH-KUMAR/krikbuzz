"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Adapted from @react-bits/SpotlightCard-TS-TW (official shadcn registry).
 * Tailored to Krikbuzz's black monochrome surface tokens with zero external dependencies
 * and full `prefers-reduced-motion` compliance.
 */
export interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  spotlightColor?: string;
}

export function SpotlightCard({
  className,
  children,
  spotlightColor = "rgba(244, 244, 241, 0.06)",
  onPointerMove,
  onPointerLeave,
  ...props
}: SpotlightCardProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [spot, setSpot] = React.useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, visible: true });
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(e);
    setSpot((prev) => ({ ...prev, visible: false }));
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/50",
        className,
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.visible ? 1 : 0,
          background: `radial-gradient(260px circle at ${spot.x}px ${spot.y}px, ${spotlightColor}, transparent 72%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
