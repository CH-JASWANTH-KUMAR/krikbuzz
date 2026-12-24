import Image from "next/image";
import { cn } from "@/lib/utils";
import { DECORATIVE_ICON_PATHS, type DecorativeIconName } from "./icon-registry";

export interface DecorativeIconProps {
  name: DecorativeIconName;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Selective wrapper for local CC0 3dicons assets stored under /public/icons/.
 * Reserved for empty states, leaderboard highlights, and feature intros —
 * never used as small navigation or scorecard icons.
 */
export function DecorativeIcon({ name, size = 48, className, alt = "" }: DecorativeIconProps) {
  return (
    <Image
      src={DECORATIVE_ICON_PATHS[name]}
      alt={alt}
      width={size}
      height={size}
      aria-hidden={alt ? undefined : true}
      className={cn("shrink-0 select-none object-contain", className)}
    />
  );
}
