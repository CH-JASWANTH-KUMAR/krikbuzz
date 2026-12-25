"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import { TeamIdentity } from "@/components/match/team-identity";
import { FadeContent } from "@/components/react-bits/fade-content";
import { EmptyState } from "@/components/states/view-states";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatEconomy,
  formatOvers,
  formatRunRate,
  formatStrikeRate,
} from "@/lib/formatters/cricket";
import { cn } from "@/lib/utils";
import type { InningsSummary, MatchDetail } from "@/lib/mocks/types";

function InningsSummaryBanner({ innings }: { innings: InningsSummary }) {
  const totalExtras =
    innings.extras.wides +
    innings.extras.noBalls +
    innings.extras.byes +
    innings.extras.legByes;

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-4">
      <div className="sm:col-span-2">
        <div className="flex items-center gap-2">
          <TeamIdentity name={innings.teamName} code={innings.teamCode} size="compact" />
          <p className="text-[11px] font-semibold text-muted-foreground">
            Innings {innings.number} · {innings.teamName}
          </p>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
          <span className="font-score text-3xl font-extrabold text-foreground tabular-stats">
            {innings.runs}/{innings.wickets}
          </span>
          <span className="text-sm font-medium text-muted-foreground tabular-stats">
            ({formatOvers(innings.legalBalls)} ov)
          </span>
        </div>
      </div>
      <div className="flex flex-col justify-center rounded-lg bg-surface-raised/70 px-3 py-2">
        <span className="text-[11px] font-medium text-muted-foreground">Run rate</span>
        <span className="font-score text-xl font-bold text-foreground tabular-stats">
          {formatRunRate(innings.runs, innings.legalBalls)}
        </span>
      </div>
      <div className="flex flex-col justify-center rounded-lg bg-surface-raised/70 px-3 py-2">
        <span className="text-[11px] font-medium text-muted-foreground">Extras</span>
        <span className="font-score text-xl font-bold text-foreground tabular-stats">
          {totalExtras}
          <span className="ml-1.5 font-sans text-[11px] font-normal text-muted-foreground">
            (wd {innings.extras.wides}, nb {innings.extras.noBalls})
          </span>
        </span>
      </div>
    </div>
  );
}

function BattingTable({ innings }: { innings: InningsSummary }) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const totalExtras =
    innings.extras.wides +
    innings.extras.noBalls +
    innings.extras.byes +
    innings.extras.legByes;

  if (innings.batting.length === 0) {
    return (
      <EmptyState
        title="Batting card not available"
        description="Ball-by-ball batting statistics will appear once deliveries are recorded for this innings."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">{innings.teamName} Batting</h3>
        <span className="text-[11px] font-medium text-text-subtle">
          {innings.batting.length} batters
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <caption className="sr-only">{innings.teamName} batting scorecard</caption>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead scope="col" className="text-xs font-semibold text-muted-foreground">
                Batter
              </TableHead>
              <TableHead
                scope="col"
                className="hidden text-xs font-semibold text-muted-foreground md:table-cell"
              >
                Dismissal
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                R
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                B
              </TableHead>
              <TableHead
                scope="col"
                className="hidden text-right text-xs font-semibold text-muted-foreground sm:table-cell"
              >
                4s
              </TableHead>
              <TableHead
                scope="col"
                className="hidden text-right text-xs font-semibold text-muted-foreground sm:table-cell"
              >
                6s
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                SR
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {innings.batting.map((row) => {
              const isExpanded = expandedId === row.id;
              const srValue = row.balls > 0 ? (row.runs / row.balls) * 100 : 0;
              return (
                <React.Fragment key={row.id}>
                  <TableRow
                    className={cn(
                      "border-border/70 transition-colors hover:bg-surface-hover/50",
                      !row.isOut && "bg-surface-selected/20",
                    )}
                  >
                    <TableCell className="font-medium text-foreground">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className="flex w-full items-center gap-2 text-left focus-visible:ring-2 focus-visible:ring-ring md:cursor-default"
                        aria-expanded={isExpanded}
                      >
                        <span className="font-semibold text-foreground">{row.name}</span>
                        {!row.isOut && (
                          <Badge
                            variant="outline"
                            className="border-accent/40 bg-surface-selected px-1.5 py-0 text-[10px] font-semibold text-accent"
                          >
                            Not out
                          </Badge>
                        )}
                        <span
                          className="ml-auto text-muted-foreground md:hidden"
                          aria-hidden="true"
                        >
                          {isExpanded ? (
                            <ChevronUp className="size-3.5" />
                          ) : (
                            <ChevronDown className="size-3.5" />
                          )}
                        </span>
                      </button>
                      <span className="mt-0.5 block text-xs text-text-subtle md:hidden">
                        {row.dismissal}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {row.dismissal}
                    </TableCell>
                    <TableCell className="text-right font-score text-xl font-bold text-foreground tabular-stats">
                      {row.runs}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground tabular-stats">
                      {row.balls}
                    </TableCell>
                    <TableCell className="hidden text-right text-sm text-muted-foreground tabular-stats sm:table-cell">
                      {row.fours}
                    </TableCell>
                    <TableCell className="hidden text-right text-sm text-muted-foreground tabular-stats sm:table-cell">
                      {row.sixes}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right text-sm font-medium tabular-stats",
                        srValue >= 150 ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {formatStrikeRate(row.runs, row.balls)}
                    </TableCell>
                  </TableRow>
                  {isExpanded && (
                    <TableRow className="border-border/70 bg-surface-raised/50 sm:hidden">
                      <TableCell
                        colSpan={4}
                        className="py-2.5 text-xs text-muted-foreground tabular-stats"
                      >
                        4s: <strong className="text-foreground">{row.fours}</strong> · 6s:{" "}
                        <strong className="text-foreground">{row.sixes}</strong> · Dismissal:{" "}
                        {row.dismissal}
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-raised/40 px-4 py-3 text-sm">
        <span className="text-muted-foreground tabular-stats">
          Extras: <strong className="text-foreground">{totalExtras}</strong> (wd{" "}
          {innings.extras.wides}, nb {innings.extras.noBalls}, b {innings.extras.byes}, lb{" "}
          {innings.extras.legByes})
        </span>
        <span className="font-score text-lg font-bold text-foreground tabular-stats">
          Total {innings.runs}/{innings.wickets} ({formatOvers(innings.legalBalls)} ov)
        </span>
      </div>
    </div>
  );
}

function BowlingTable({ innings }: { innings: InningsSummary }) {
  if (innings.bowling.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">Bowling Figures</h3>
        <span className="text-[11px] font-medium text-text-subtle">
          {innings.bowling.length} bowlers
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <caption className="sr-only">Bowling figures for {innings.teamName} innings</caption>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead scope="col" className="text-xs font-semibold text-muted-foreground">
                Bowler
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                O
              </TableHead>
              <TableHead
                scope="col"
                className="hidden text-right text-xs font-semibold text-muted-foreground sm:table-cell"
              >
                M
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                R
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                W
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-xs font-semibold text-muted-foreground"
              >
                Econ
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {innings.bowling.map((row) => (
              <TableRow
                key={row.id}
                className={cn(
                  "border-border/70 transition-colors hover:bg-surface-hover/50",
                  row.isCurrent && "bg-surface-selected/20",
                )}
              >
                <TableCell className="font-medium text-foreground">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{row.name}</span>
                    {row.isCurrent && (
                      <Badge
                        variant="outline"
                        className="border-accent/40 bg-surface-selected px-1.5 py-0 text-[10px] font-semibold text-accent"
                      >
                        Bowling
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-stats">
                  {formatOvers(row.legalBalls)}
                </TableCell>
                <TableCell className="hidden text-right text-sm text-muted-foreground tabular-stats sm:table-cell">
                  {row.maidens}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-stats">
                  {row.runs}
                </TableCell>
                <TableCell className="text-right font-score text-xl font-bold text-foreground tabular-stats">
                  {row.wickets > 0 ? (
                    <span className="inline-flex min-w-7 items-center justify-center rounded-md bg-danger-surface px-1.5 py-0.5 text-danger">
                      {row.wickets}
                    </span>
                  ) : (
                    row.wickets
                  )}
                </TableCell>
                <TableCell className="text-right text-sm font-medium text-muted-foreground tabular-stats">
                  {formatEconomy(row.runs, row.legalBalls)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function ScorecardView({ match }: { match: MatchDetail }) {
  if (match.innings.length === 0) {
    return (
      <EmptyState
        title="Match has not started"
        description="Full batting and bowling scorecards will appear once the first innings begins."
      />
    );
  }

  const defaultTab = String(match.currentInnings);

  return (
    <FadeContent>
      <Tabs defaultValue={defaultTab} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="bg-surface-raised p-1">
            {match.innings.map((innings) => (
              <TabsTrigger
                key={innings.number}
                value={String(innings.number)}
                className="tabular-stats data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                {innings.teamCode} {innings.runs}/{innings.wickets}
              </TabsTrigger>
            ))}
          </TabsList>
          <span className="inline-flex items-center gap-1.5 text-xs text-text-subtle">
            <ShieldCheck className="size-3.5 text-accent" aria-hidden="true" />
            Derived from persisted deliveries
          </span>
        </div>

        {match.innings.map((innings) => (
          <TabsContent key={innings.number} value={String(innings.number)} className="space-y-4">
            <InningsSummaryBanner innings={innings} />
            <BattingTable innings={innings} />
            <BowlingTable innings={innings} />

            {innings.fallOfWickets.length > 0 && (
              <section
                aria-label="Fall of wickets"
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Fall of wickets</h3>
                  <span className="text-[11px] text-text-subtle tabular-stats">
                    {innings.fallOfWickets.length} fallen
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {innings.fallOfWickets.map((fow) => (
                    <span
                      key={`${fow.wicket}-${fow.over}`}
                      className="rounded-lg border border-danger/25 bg-danger-surface/40 px-2.5 py-1.5 text-xs text-muted-foreground tabular-stats"
                    >
                      <strong className="font-score text-sm text-danger">
                        {fow.wicket}-{fow.score}
                      </strong>{" "}
                      ({fow.batter}, {fow.over} ov)
                    </span>
                  ))}
                </div>
              </section>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </FadeContent>
  );
}
