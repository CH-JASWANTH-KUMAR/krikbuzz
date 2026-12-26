"use client";

import * as React from "react";
import { apiClient } from "@/lib/api/client";
import { useAuth } from "@/providers/auth-provider";

const STORAGE_KEY = "krikbuzz_follows_v1";

export interface FollowState {
  teams: string[];
  competitions: string[];
}

const EMPTY_FOLLOWS: FollowState = { teams: [], competitions: [] };

type ServerFollow = {
  kind: "team" | "player" | "competition" | "match";
  entityId: string;
  label: string;
};

function normalizeId(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, "-");
}

function readStoredFollows(): FollowState {
  if (typeof window === "undefined") return EMPTY_FOLLOWS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_FOLLOWS;
    const parsed = JSON.parse(raw) as Partial<FollowState>;
    return {
      teams: Array.isArray(parsed.teams)
        ? parsed.teams.filter((v): v is string => typeof v === "string")
        : [],
      competitions: Array.isArray(parsed.competitions)
        ? parsed.competitions.filter((v): v is string => typeof v === "string")
        : [],
    };
  } catch {
    return EMPTY_FOLLOWS;
  }
}

function writeStoredFollows(next: FollowState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors.
  }
}

function toServerItems(state: FollowState): ServerFollow[] {
  const items: ServerFollow[] = [];
  for (const team of state.teams) {
    const label = team.trim();
    if (label) items.push({ kind: "team", entityId: normalizeId(label), label });
  }
  for (const comp of state.competitions) {
    const label = comp.trim();
    if (label) items.push({ kind: "competition", entityId: normalizeId(label), label });
  }
  return items;
}

function fromServerItems(items: ServerFollow[]): FollowState {
  const teams = new Set<string>();
  const competitions = new Set<string>();
  for (const item of items) {
    if (item.kind === "team") teams.add(item.label);
    if (item.kind === "competition") competitions.add(item.label);
  }
  return {
    teams: Array.from(teams),
    competitions: Array.from(competitions),
  };
}

export function useFollows() {
  const { token, isAuthenticated, isHydrated } = useAuth();
  const [follows, setFollows] = React.useState<FollowState>(EMPTY_FOLLOWS);
  const syncedTokenRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const stored = readStoredFollows();
    queueMicrotask(() => {
      if (active) setFollows(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  // Reconcile guest localStorage follows into PostgreSQL once per authenticated token.
  React.useEffect(() => {
    if (!isHydrated || !isAuthenticated || !token) {
      syncedTokenRef.current = null;
      return;
    }
    if (syncedTokenRef.current === token) return;
    syncedTokenRef.current = token;

    let active = true;
    const localItems = toServerItems(readStoredFollows());

    const reconcile = async () => {
      try {
        const res =
          localItems.length > 0
            ? await apiClient.syncFollows(localItems, token)
            : await apiClient.getFollows(token);
        if (!active) return;
        const merged = fromServerItems(res.follows);
        setFollows(merged);
        writeStoredFollows(merged);
      } catch {
        // Preserve localStorage follows when API is temporarily unreachable.
      }
    };

    void reconcile();
    return () => {
      active = false;
    };
  }, [isHydrated, isAuthenticated, token]);

  const persist = React.useCallback((next: FollowState) => {
    setFollows(next);
    writeStoredFollows(next);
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
      if (isAuthenticated && token) {
        const entityId = normalizeId(normalized);
        const op = exists
          ? apiClient.removeFollow({ kind: "team", entityId }, token)
          : apiClient.addFollow({ kind: "team", entityId, label: normalized }, token);
        void op.catch(() => {
          // Keep optimistic local preference if network fails.
        });
      }
    },
    [follows, persist, isAuthenticated, token],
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
      if (isAuthenticated && token) {
        const entityId = normalizeId(normalized);
        const op = exists
          ? apiClient.removeFollow({ kind: "competition", entityId }, token)
          : apiClient.addFollow({ kind: "competition", entityId, label: normalized }, token);
        void op.catch(() => {
          // Keep optimistic local preference if network fails.
        });
      }
    },
    [follows, persist, isAuthenticated, token],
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
