export type UserRole = "fan" | "admin";

export type MatchStatus = "upcoming" | "live" | "innings_break" | "completed";

export type PredictionBucket = "0-5" | "6-10" | "11+";

export type BallEventType =
  | "dot"
  | "single"
  | "double"
  | "triple"
  | "four"
  | "six"
  | "wicket"
  | "wide"
  | "no_ball"
  | "bye"
  | "leg_bye";

export interface ApiErrorShape {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface WsEnvelope<TType extends string = string, TPayload = unknown> {
  type: TType;
  timestamp: string;
  matchId?: string;
  seq?: number;
  payload: TPayload;
}
