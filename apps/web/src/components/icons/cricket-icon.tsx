import { cn } from "@/lib/utils";
import { ICON_STROKE_WIDTH, type CricketIconName } from "./icon-registry";

export interface CricketIconProps {
  name: CricketIconName;
  size?: number;
  className?: string;
  label?: string;
  strokeWidth?: number;
}

/**
 * Original 24×24 outline SVG cricket icon collection engineered to match
 * Lucide's visual weight (stroke 1.8, rounded joins/caps, currentColor).
 */
function renderPaths(name: CricketIconName) {
  switch (name) {
    case "bat":
      return (
        <>
          <path d="M16.5 3.5l4 4-3 3-4-4 3-3z" />
          <path d="M13.5 6.5l4 4-8.5 8.5a2 2 0 0 1-2.83 0l-1.17-1.17a2 2 0 0 1 0-2.83l8.5-8.5z" />
          <path d="M18 5l-1.5 1.5" />
        </>
      );
    case "ball":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M6.2 7.2c3.2 2.4 8.4 2.4 11.6 0" />
          <path d="M6.2 16.8c3.2-2.4 8.4-2.4 11.6 0" />
        </>
      );
    case "stumps":
      return (
        <>
          <path d="M7 20V5" />
          <path d="M12 20V5" />
          <path d="M17 20V5" />
          <path d="M6 5h12" />
          <path d="M5 20h14" />
        </>
      );
    case "wicket":
    case "wicket_fallen":
      return (
        <>
          <path d="M7 20V6" />
          <path d="M12 20L14 6" />
          <path d="M17 20V7" />
          <path d="M6 4l4 1.5" />
          <path d="M15 3.5l3.5 2" />
          <path d="M5 20h14" />
        </>
      );
    case "helmet":
      return (
        <>
          <path d="M5 13a7 7 0 0 1 14 0v2H5v-2z" />
          <path d="M12 15h8v2a3 3 0 0 1-3 3h-5" />
          <path d="M15 17h4" />
          <path d="M5 15l2 4" />
        </>
      );
    case "gloves":
      return (
        <>
          <path d="M8 11V6a1.5 1.5 0 0 1 3 0v4" />
          <path d="M11 10V4.5a1.5 1.5 0 0 1 3 0V10" />
          <path d="M14 10V6a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6H9a4 4 0 0 1-4-4v-3a1.5 1.5 0 0 1 3 0" />
        </>
      );
    case "pads":
      return (
        <>
          <rect x="5" y="4" width="5.5" height="16" rx="2" />
          <rect x="13.5" y="4" width="5.5" height="16" rx="2" />
          <path d="M5 10h5.5M5 14h5.5M13.5 10H19M13.5 14H19" />
        </>
      );
    case "batsman":
      return (
        <>
          <circle cx="10" cy="5.5" r="2" />
          <path d="M10 8v5l-3 7" />
          <path d="M10 13l3 7" />
          <path d="M7.5 10.5L13 11l5 6" />
        </>
      );
    case "bowler":
      return (
        <>
          <circle cx="12" cy="5.5" r="2" />
          <path d="M12 8l-1 5-3 7" />
          <path d="M11 13l4 7" />
          <path d="M12 9.5L17 6" />
          <circle cx="19" cy="5" r="1.2" />
        </>
      );
    case "umpire":
      return (
        <>
          <path d="M9 5h6" />
          <path d="M10 5a2 2 0 1 0 4 0" />
          <circle cx="12" cy="8.5" r="1.8" />
          <path d="M12 11v9" />
          <path d="M8 14l4-2 4-5" />
        </>
      );
    case "boundary":
      return (
        <>
          <rect x="3.5" y="6.5" width="17" height="11" rx="5.5" />
          <rect x="9.5" y="10" width="5" height="4" rx="1" />
        </>
      );
    case "four":
      return (
        <>
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <path d="M13.5 16V8l-4.5 5.5h6" />
        </>
      );
    case "six":
      return (
        <>
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <path d="M14.5 8.5a2.5 2.5 0 0 0-5 0v5a2.5 2.5 0 1 0 5 0v-.5a2.5 2.5 0 0 0-5 0" />
        </>
      );
    case "no_ball":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M7 17L17 7" />
        </>
      );
    case "wide_ball":
      return (
        <>
          <path d="M4 12h16" />
          <path d="M7.5 8.5L4 12l3.5 3.5" />
          <path d="M16.5 8.5L20 12l-3.5 3.5" />
        </>
      );
    case "run_out":
      return (
        <>
          <path d="M5 17h4l3-7" />
          <path d="M16 19V7" />
          <path d="M19 19V8" />
          <circle cx="12" cy="6" r="1.5" />
        </>
      );
    case "catch":
      return (
        <>
          <circle cx="12" cy="6.5" r="2.5" />
          <path d="M5 14c1.5 3.5 4.2 5 7 5s5.5-1.5 7-5" />
          <path d="M7.5 13.5c1 2 2.5 3 4.5 3s3.5-1 4.5-3" />
        </>
      );
    case "innings":
      return (
        <>
          <path d="M4 7h12" />
          <path d="M13 4l3 3-3 3" />
          <path d="M20 17H8" />
          <path d="M11 14l-3 3 3 3" />
        </>
      );
    case "scoreboard":
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 10h18" />
          <path d="M12 10v9" />
          <path d="M6.5 7.5h2M15.5 7.5h2" />
        </>
      );
    case "overs":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7v5l3.5 2" />
          <path d="M16.5 4.5L19 7" />
        </>
      );
    case "run_rate":
      return (
        <>
          <path d="M4 19h16" />
          <path d="M5 15l4-4 3 3 7-7" />
          <path d="M15 7h4v4" />
        </>
      );
    case "partnership":
      return (
        <>
          <circle cx="8" cy="8" r="2.5" />
          <circle cx="16" cy="8" r="2.5" />
          <path d="M4 19a4 4 0 0 1 8 0" />
          <path d="M12 19a4 4 0 0 1 8 0" />
        </>
      );
    case "powerplay":
      return <path d="M13 2.5L4.5 13H11l-1 8.5L19.5 11H13l0-8.5z" />;
    case "match_result":
      return (
        <>
          <path d="M5 4v16" />
          <path d="M5 5h12l-2 4 2 4H5" />
        </>
      );
    case "live_match":
      return (
        <>
          <circle cx="12" cy="12" r="2.2" />
          <path d="M7.5 16.5a6.4 6.4 0 0 1 0-9" />
          <path d="M16.5 7.5a6.4 6.4 0 0 1 0 9" />
          <path d="M4.5 19.5a10.6 10.6 0 0 1 0-15" />
          <path d="M19.5 4.5a10.6 10.6 0 0 1 0 15" />
        </>
      );
    case "trophy":
      return (
        <>
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H4v2a3 3 0 0 0 3 3" />
          <path d="M17 6h3v2a3 3 0 0 1-3 3" />
          <path d="M12 14v4" />
          <path d="M8 20h8" />
        </>
      );
    case "tournament":
      return (
        <>
          <path d="M4 6h5v12H4" />
          <path d="M9 12h4" />
          <path d="M13 8h7" />
          <path d="M13 16h7" />
        </>
      );
    case "championship":
      return (
        <>
          <path d="M4 17l2-9 4 4 2-6 2 6 4-4 2 9H4z" />
          <path d="M5 20h14" />
        </>
      );
    case "leaderboard":
      return (
        <>
          <rect x="3.5" y="12" width="4.5" height="8" rx="1" />
          <rect x="9.75" y="6" width="4.5" height="14" rx="1" />
          <rect x="16" y="10" width="4.5" height="10" rx="1" />
        </>
      );
    case "winner":
      return (
        <>
          <circle cx="12" cy="9" r="5" />
          <path d="M9 14l-1 6 4-2 4 2-1-6" />
          <path d="M11 8h1v3" />
        </>
      );
    case "runner_up":
      return (
        <>
          <circle cx="12" cy="9" r="5" />
          <path d="M9 14l-1 6 4-2 4 2-1-6" />
          <path d="M10.5 7.5a1.5 1.5 0 0 1 3 0c0 1.2-3 1.5-3 3h3" />
        </>
      );
  }
}

export function CricketIcon({
  name,
  size = 20,
  className,
  label,
  strokeWidth = ICON_STROKE_WIDTH,
}: CricketIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {renderPaths(name)}
    </svg>
  );
}
