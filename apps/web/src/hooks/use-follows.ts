"use client";

import * as React from "react";

const STORAGE_KEY = "krikbuzz_follows_v1";

export interface FollowState {
  teams: string[];
  competitions: string[];
}

const EMPTY_FOLLOWS: FollowState = { teams: [], competitions: [] };

function readStoredFollows(): FollowState {
  if (typeof window === "undefined") return EMPTY_FOLLOWS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_FOLLOWS;
    const parsed = JSON.parse(raw) as Partial<FollowState>;
    return {
      teams: Array.isArray(parsed.teams) ? parsed.teams.filter((v): v is string => typeof v === "string") : [],
      competitions: Array.isArray(parsed.competitions)
        ? parsed.competitions.filter((v): v is string => typeof v === "string")
        : [],
    };
  } catch {
    return EMPTY_FOLLOWS;
  }
}

export function useFollows() {
  const [follows, setFollows] = React.useState<FollowState>(EMPTY_FOLLOWS);

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setFollows(readStoredFollows());
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = React.useCallback((next: FollowState) => {
    setFollows(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors.
    }
  }, []);

  const toggleTeam = React.useCallback(
    (teamName: string) => {
      const normalized = teamName.trim();
      if (!normalized) return;
      const exists = follows.teams.includes(normalized);
      persist({
        ...follows,
        teams: exists
          ? follows.teams.filter((t) => t !== normalized)
          : [...follows.teams, normalized],
      });
    },
    [follows, persist],
  );

  const toggleCompetition = React.useCallback(
    (series: string) => {
      const normalized = series.trim();
      if (!normalized) return;
      const exists = follows.competitions.includes(normalized);
      persist({
        ...follows,
        competitions: exists
          ? follows.competitions.filter((c) => c !== normalized)
          : [...follows.competitions, normalized],
      });
    },
    [follows, persist],
  );

  return {
    follows,
    toggleTeam,
    toggleCompetition,
    isFollowingTeam: React.useCallback(
      (teamName: string) => follows.teams.includes(teamName.trim()),
      [follows.teams],
    ),
    isFollowingCompetition: React.useCallback(
      (series: string) => follows.competitions.includes(series.trim()),
      [follows.competitions],
    ),
  };
}
