"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { ProviderMatchCard } from "@/components/match/provider-match-card";
import { TeamIdentity } from "@/components/match/team-identity";
import { useFollows } from "@/hooks/use-follows";
import type { ApiMatchRecord } from "@/lib/api/types";

const QUICK_TEAMS = [
  { name: "India", code: "IND" },
  { name: "Australia Women", code: "AUS" },
  { name: "Sri Lanka Women", code: "SLW" },
  { name: "Thailand", code: "THAI" },
  { name: "Indonesia Women", code: "IDW" },
  { name: "Philippines Women", code: "PHW" },
];

export function YourMatchday({ matches }: { matches: ApiMatchRecord[] }) {
  const { follows, toggleTeam, isFollowingTeam } = useFollows();
  const hasFollows = follows.teams.length > 0;

  const followedMatches = React.useMemo(() => {
    if (!hasFollows) return [];
    const set = new Set(follows.teams.map((t) => t.toLowerCase()));
    return matches
      .filter(
        (m) =>
          set.has(m.teamAName.toLowerCase()) ||
          set.has(m.teamBName.toLowerCase()) ||
          follows.competitions.includes(m.series),
      )
      .sort((a, b) => {
        const rank = (s: ApiMatchRecord["status"]) =>
          s === "live" || s === "innings_break" ? 0 : s === "upcoming" ? 1 : 2;
        return rank(a.status) - rank(b.status);
      })
      .slice(0, 3);
  }, [matches, follows, hasFollows]);

  return (
    <section aria-labelledby="matchday-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="matchday-heading"
            className="flex items-center gap-2 font-score text-2xl font-bold tracking-wide text-foreground"
          >
            <Star className="size-4 text-secondary-foreground" aria-hidden="true" />
            Your Matchday
          </h2>
          <p className="mt-0.5 text-xs text-secondary-foreground">
            {hasFollows
              ? `Following ${follows.teams.length} ${follows.teams.length === 1 ? "team" : "teams"}. Saved locally on this device.`
              : "Choose your teams and make Krikbuzz yours."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_TEAMS.map((team) => {
          const active = isFollowingTeam(team.name);
          return (
            <button
              key={team.name}
              type="button"
              aria-pressed={active}
              onClick={() => toggleTeam(team.name)}
              className={
                active
                  ? "inline-flex items-center gap-2 rounded-full border border-foreground bg-surface-selected px-3 py-1.5 text-xs font-semibold text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  : "inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-surface-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              }
            >
              <TeamIdentity name={team.name} code={team.code} size="compact" />
              <span>{team.name}</span>
            </button>
          );
        })}
      </div>

      {followedMatches.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {followedMatches.map((m) => (
            <ProviderMatchCard key={m.id} match={m} />
          ))}
        </div>
      )}
    </section>
  );
}
