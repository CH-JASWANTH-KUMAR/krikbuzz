"use client";

import * as React from "react";
import {
  AE,
  AF,
  AU,
  BD,
  CA,
  GB,
  HK,
  ID,
  IE,
  IN,
  JP,
  KE,
  LK,
  MY,
  NA,
  NL,
  NP,
  NZ,
  OM,
  PG,
  PH,
  PK,
  SG,
  TH,
  US,
  UZ,
  ZA,
  ZW,
  type FlagComponent,
} from "country-flag-icons/react/3x2";
import { cn } from "@/lib/utils";

/**
 * Maintainable registry mapping international national cricket teams (including
 * Women, U19, A, and XI variants) to MIT-licensed ISO 3166-1 alpha-2 SVG flags.
 *
 * Franchise and domestic teams intentionally DO NOT map to country flags.
 */
const NATIONAL_FLAGS: Record<string, { code: string; Flag: FlagComponent }> = {
  india: { code: "IN", Flag: IN },
  australia: { code: "AU", Flag: AU },
  "sri lanka": { code: "LK", Flag: LK },
  indonesia: { code: "ID", Flag: ID },
  philippines: { code: "PH", Flag: PH },
  thailand: { code: "TH", Flag: TH },
  uzbekistan: { code: "UZ", Flag: UZ },
  england: { code: "GB", Flag: GB },
  scotland: { code: "GB", Flag: GB },
  "new zealand": { code: "NZ", Flag: NZ },
  "south africa": { code: "ZA", Flag: ZA },
  pakistan: { code: "PK", Flag: PK },
  bangladesh: { code: "BD", Flag: BD },
  ireland: { code: "IE", Flag: IE },
  afghanistan: { code: "AF", Flag: AF },
  zimbabwe: { code: "ZW", Flag: ZW },
  netherlands: { code: "NL", Flag: NL },
  nepal: { code: "NP", Flag: NP },
  uae: { code: "AE", Flag: AE },
  "united arab emirates": { code: "AE", Flag: AE },
  oman: { code: "OM", Flag: OM },
  usa: { code: "US", Flag: US },
  "united states": { code: "US", Flag: US },
  canada: { code: "CA", Flag: CA },
  namibia: { code: "NA", Flag: NA },
  kenya: { code: "KE", Flag: KE },
  "hong kong": { code: "HK", Flag: HK },
  malaysia: { code: "MY", Flag: MY },
  singapore: { code: "SG", Flag: SG },
  japan: { code: "JP", Flag: JP },
  "papua new guinea": { code: "PG", Flag: PG },
};

// Reject franchise/domestic suffixes even if a team name contains a city/region token.
const FRANCHISE_GUARD =
  /\b(challengers|royals|super kings|super strikers|indians|knight riders|capitals|giants|titans|chargers|vanguard|fighters|warriors|hawks|sunrisers|kings|knights|stars|scorchers|sixers|thunder|heat|renegades|hurricanes|strikers|mumbai|hyderabad|gujarat|jharkhand|haryana|services|railways|baroda|andhra|vidarbha|uttarakhand|bihar|rajasthan|himachal|saurashtra|jammu|kashmir|madhya pradesh|tamil nadu|bengal|punjab|karnataka|kerala|odisha|delhi)\b/i;

export function resolveNationalFlag(teamName: string): { code: string; Flag: FlagComponent } | null {
  const cleaned = teamName
    .trim()
    .toLowerCase()
    .replace(/\b(women|woman|men|u19|u-19|under-19|a|xi|emerging)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || FRANCHISE_GUARD.test(cleaned)) {
    return null;
  }
  return NATIONAL_FLAGS[cleaned] ?? null;
}

export type TeamIdentitySize = "compact" | "default" | "large";

const SIZE_CLASSES: Record<TeamIdentitySize, { box: string; flag: string; text: string }> = {
  compact: {
    box: "size-6 rounded-[3px] text-[10px]",
    flag: "h-4 w-6 rounded-[2px]",
    text: "text-[10px]",
  },
  default: {
    box: "size-7 rounded-sm text-[11px]",
    flag: "h-[18px] w-7 rounded-[2px]",
    text: "text-[11px]",
  },
  large: {
    box: "size-9 rounded-sm text-sm",
    flag: "h-6 w-9 rounded-[3px]",
    text: "text-sm",
  },
};

export interface TeamIdentityProps {
  name: string;
  code: string;
  imageUrl?: string | null;
  size?: TeamIdentitySize;
  className?: string;
  /** Set true only when no visible team name accompanies the mark. */
  announceLabel?: boolean;
}

/**
 * Reusable team mark component:
 * 1. Verified national teams -> MIT-licensed country-flag-icons SVG flag.
 * 2. Provided crest imageUrl -> image with graceful fallback on error.
 * 3. Domestic, franchise, or unknown teams -> monochrome initials monogram.
 */
export function TeamIdentity({
  name,
  code,
  imageUrl,
  size = "default",
  className,
  announceLabel = false,
}: TeamIdentityProps) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const sz = SIZE_CLASSES[size];
  const national = resolveNationalFlag(name);
  const fallbackCode = (code || name.slice(0, 3)).trim().slice(0, 3).toUpperCase();

  if (national) {
    const { Flag } = national;
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-surface-secondary",
          sz.flag,
          className,
        )}
        aria-hidden={announceLabel ? undefined : true}
        aria-label={announceLabel ? `${name} flag` : undefined}
        role={announceLabel ? "img" : undefined}
      >
        <Flag className="size-full object-cover" />
      </span>
    );
  }

  if (imageUrl && !imgFailed) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-secondary",
          sz.box,
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={announceLabel ? `${name} crest` : ""}
          aria-hidden={announceLabel ? undefined : true}
          onError={() => setImgFailed(true)}
          className="size-full object-contain p-0.5"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-border bg-surface-secondary font-score font-bold tracking-wide text-foreground",
        sz.box,
        sz.text,
        className,
      )}
      aria-hidden={announceLabel ? undefined : true}
      aria-label={announceLabel ? `${name} monogram` : undefined}
    >
      {fallbackCode}
    </span>
  );
}
