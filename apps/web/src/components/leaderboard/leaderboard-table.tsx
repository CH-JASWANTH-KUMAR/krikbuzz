import * as React from "react";
import { ArrowDown, ArrowUp, Minus, Trophy } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/states/view-states";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { LeaderboardEntry } from "@/lib/mocks/types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function LeaderboardTable({
  entries,
  isSample = false,
}: {
  entries: LeaderboardEntry[];
  isSample?: boolean;
}) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Trophy className="size-6" />}
        title="No rankings yet"
        description="Leaderboard standings populate as soon as the first over prediction settles."
      />
    );
  }

  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-4">
      {topThree.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {topThree.map((entry) => (
            <div
              key={`podium-${entry.userId}`}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4",
                entry.rank === 1
                  ? "border-warning/45 bg-warning-surface/50"
                  : "border-border bg-card",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  entry.rank === 1
                    ? "/icons/trophy-dynamic-color.png"
                    : "/icons/medal-dynamic-color.png"
                }
                alt=""
                aria-hidden="true"
                className="size-10 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-muted-foreground tabular-stats">
                  Rank #{entry.rank}
                </p>
                <p className="truncate text-sm font-semibold text-foreground">{entry.name}</p>
                <p className="font-score text-xl font-bold text-foreground tabular-stats">
                  {entry.points} pts
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Match Leaderboard</h2>
          <span className="text-xs text-text-subtle">
            {isSample ? "Sample standings" : "Live prediction rankings"}
          </span>
        </div>

        <Table>
          <caption className="sr-only">Match prediction leaderboard rankings</caption>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead
                scope="col"
                className="w-16 text-xs font-semibold text-muted-foreground"
              >
                Rank
              </TableHead>
              <TableHead scope="col" className="text-xs font-semibold text-muted-foreground">
                Fan
              </TableHead>
              <TableHead
                scope="col"
                className="hidden text-right text-xs font-semibold text-muted-foreground sm:table-cell"
              >
                Exact
              </TableHead>
              <TableHead
                scope="col"
                className="hidden text-right text-xs font-semibold text-muted-foreground sm:table-cell"
              >
                Played
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                Points
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow
                key={entry.userId}
                className={cn(
                  "border-border/70",
                  entry.isCurrentUser
                    ? "bg-surface-selected hover:bg-surface-selected"
                    : "hover:bg-surface-hover/40",
                )}
              >
                <TableCell className="font-score text-lg font-bold text-foreground tabular-stats">
                  <span className="inline-flex items-center gap-1.5">
                    #{entry.rank}
                    {entry.rankDelta > 0 ? (
                      <ArrowUp
                        className="size-3.5 text-success"
                        aria-label={`Up ${entry.rankDelta} places`}
                      />
                    ) : entry.rankDelta < 0 ? (
                      <ArrowDown
                        className="size-3.5 text-danger"
                        aria-label={`Down ${Math.abs(entry.rankDelta)} places`}
                      />
                    ) : (
                      <Minus className="size-3 text-text-subtle" aria-label="No rank change" />
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-8 border border-border">
                      <AvatarFallback className="bg-surface-raised text-xs font-semibold text-foreground">
                        {initials(entry.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{entry.name}</p>
                      <p className="text-xs text-muted-foreground sm:hidden tabular-stats">
                        {entry.exactCount} exact · {entry.predictionsCount} played
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden text-right text-sm text-muted-foreground tabular-stats sm:table-cell">
                  {entry.exactCount}
                </TableCell>
                <TableCell className="hidden text-right text-sm text-muted-foreground tabular-stats sm:table-cell">
                  {entry.predictionsCount}
                </TableCell>
                <TableCell className="text-right font-score text-xl font-bold text-foreground tabular-stats">
                  {entry.points}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
