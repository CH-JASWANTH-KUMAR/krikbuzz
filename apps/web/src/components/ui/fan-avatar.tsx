import Image from "next/image";
import { cn } from "@/lib/utils";

const AVATAR_FILES = [
  "/images/cricket/avatars/peep-1.svg",
  "/images/cricket/avatars/peep-2.svg",
  "/images/cricket/avatars/peep-3.svg",
  "/images/cricket/avatars/peep-4.svg",
];

function pickAvatarSrc(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_FILES[hash % AVATAR_FILES.length]!;
}

export function FanAvatar({
  name,
  size = 36,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const src = pickAvatarSrc(name || "fan");
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 overflow-hidden rounded-full border border-border bg-surface-secondary",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src={src}
        alt={`${name} avatar`}
        width={size}
        height={size}
        className="size-full object-cover"
      />
    </span>
  );
}
