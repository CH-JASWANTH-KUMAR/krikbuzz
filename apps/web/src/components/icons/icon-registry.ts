/**
 * Centralized icon tokens & TypeScript unions for Krikbuzz Live.
 * Consistent visual weight with Lucide (outline, stroke 1.8, rounded caps/joins).
 */

export const ICON_STROKE_WIDTH = 1.8;

export const ICON_SIZES = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
} as const;

export type IconSizeToken = keyof typeof ICON_SIZES;

export type AppIconName =
  | "home"
  | "matches"
  | "search"
  | "user"
  | "settings"
  | "calendar"
  | "clock"
  | "filter"
  | "refresh"
  | "chevron_right"
  | "arrow_right"
  | "share"
  | "menu"
  | "close"
  | "notification"
  | "connection"
  | "info"
  | "warning"
  | "error"
  | "check"
  | "map_pin"
  | "shield_check"
  | "send"
  | "message"
  | "sparkles"
  | "sun"
  | "moon"
  | "login"
  | "logout"
  | "live"
  | "play"
  | "external";

export type CricketIconName =
  // Equipment
  | "bat"
  | "ball"
  | "stumps"
  | "wicket"
  | "helmet"
  | "gloves"
  | "pads"
  // Gameplay
  | "batsman"
  | "bowler"
  | "umpire"
  | "boundary"
  | "four"
  | "six"
  | "wicket_fallen"
  | "no_ball"
  | "wide_ball"
  | "run_out"
  | "catch"
  | "innings"
  // Match information
  | "scoreboard"
  | "overs"
  | "run_rate"
  | "partnership"
  | "powerplay"
  | "match_result"
  | "live_match"
  // Competitions
  | "trophy"
  | "tournament"
  | "championship"
  | "leaderboard"
  | "winner"
  | "runner_up";

export type DecorativeIconName = "trophy" | "medal" | "target" | "flash" | "chat";

export const DECORATIVE_ICON_PATHS: Record<DecorativeIconName, string> = {
  trophy: "/icons/trophy-dynamic-color.png",
  medal: "/icons/medal-dynamic-color.png",
  target: "/icons/target-dynamic-color.png",
  flash: "/icons/flash-dynamic-color.png",
  chat: "/icons/chat-bubble-dynamic-color.png",
};
