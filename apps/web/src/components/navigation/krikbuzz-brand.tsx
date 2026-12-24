import Image from "next/image";
import { cn } from "@/lib/utils";

export function KrikbuzzBrand({
  size = "sm",
  className,
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  const iconSize = size === "md" ? 32 : 28;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2.5", className)}>
      <Image
        src="/brand/krikbuzz-symbol.svg"
        alt="Krikbuzz emblem"
        width={iconSize}
        height={iconSize}
        className="shrink-0"
        priority
      />
      <span
        className={cn(
          "font-score font-bold tracking-[0.06em] text-foreground",
          size === "md" ? "text-xl" : "text-lg",
        )}
      >
        KRIKBUZZ{" "}
        <span className="font-sans text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Live
        </span>
      </span>
    </span>
  );
}
