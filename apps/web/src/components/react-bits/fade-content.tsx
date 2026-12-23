"use client";

import * as React from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

/**
 * Adapted from @react-bits/FadeContent-TS-TW (official shadcn registry).
 * Uses the installed `gsap` + `@gsap/react` packages and respects `prefers-reduced-motion`.
 */
export interface FadeContentProps extends React.HTMLAttributes<HTMLDivElement> {
  duration?: number;
  delay?: number;
  offsetY?: number;
}

export function FadeContent({
  className,
  children,
  duration = 0.35,
  delay = 0,
  offsetY = 10,
  ...props
}: FadeContentProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          containerRef.current,
          { opacity: 0, y: offsetY },
          { opacity: 1, y: 0, duration, delay, ease: "power2.out", clearProps: "transform" },
        );
      });
      return () => mm.revert();
    },
    { scope: containerRef },
  );

  return (
    <div ref={containerRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}
