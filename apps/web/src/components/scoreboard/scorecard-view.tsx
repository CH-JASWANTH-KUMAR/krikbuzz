"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { EmptyState } from "@/components/states/view-states";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatEconomy, formatOvers, formatStrikeRate } from "@/lib/formatters/cricket";
import type { InningsSummary, MatchDetail } from "@/lib/mocks/types";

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
      <div className="border-b border-border bg-surface-raised/60 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">
          {innings.teamName} Batting
        </h3>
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
              return (
                <React.Fragment key={row.id}>
                  <TableRow className="border-border/70 hover:bg-surface-hover/50">
                    <TableCell className="font-medium text-foreground">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className="flex w-full items-center gap-1.5 text-left focus-visible:ring-2 focus-visible:ring-ring md:cursor-default"
                        aria-expanded={isExpanded}
                      >
                        <span>
                          {row.name}
                          {!row.isOut && <span className="ml-1 text-accent">*</span>}
                        </span>
                        <span className="ml-auto text-muted-foreground md:hidden" aria-hidden="true">
                          {isExpanded ? (
                            <ChevronUp className="size-3.5" />
                          ) : (
                            <ChevronDown className="size-3.5" />
                          )}
                        </span>
                      </button>
                      <span className="block text-xs text-text-subtle md:hidden">
                        {row.dismissal}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {row.dismissal}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground tabular-stats">
                      {row.runs}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-stats">
                      {row.balls}
                    </TableCell>
                    <TableCell className="hidden text-right text-muted-foreground tabular-stats sm:table-cell">
                      {row.fours}
                    </TableCell>
                    <TableCell className="hidden text-right text-muted-foreground tabular-stats sm:table-cell">
                      {row.sixes}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-stats">
                      {formatStrikeRate(row.runs, row.balls)}
                    </TableCell>
                  </TableRow>
                  {isExpanded && (
                    <TableRow className="border-border/70 bg-surface-raised/50 sm:hidden">
                      <TableCell colSpan={4} className="py-2 text-xs text-muted-foreground tabular-stats">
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
        <span className="font-semibold text-foreground tabular-stats">
          Total: {innings.runs}/{innings.wickets} ({formatOvers(innings.legalBalls)} ov)
        </span>
      </div>
    </div>
  );
}

function BowlingTable({ innings }: { innings: InningsSummary }) {
  if (innings.bowling.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="border-b border-border bg-surface-raised/60 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">Bowling</h3>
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
              <TableRow key={row.id} className="border-border/70 hover:bg-surface-hover/50">
                <TableCell className="font-medium text-foreground">
                  {row.name}
                  {row.isCurrent && (
                    <span className="ml-1.5 rounded bg-surface-selected px-1.5 py-0.5 text-[10px] font-bold text-accent">
                      Bowling
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-stats">
                  {formatOvers(row.legalBalls)}
                </TableCell>
                <TableCell className="hidden text-right text-muted-foreground tabular-stats sm:table-cell">
                  {row.maidens}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-stats">
                  {row.runs}
                </TableCell>
                <TableCell className="text-right font-semibold text-foreground tabular-stats">
                  {row.wickets}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-stats">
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
    <Tabs defaultValue={defaultTab} className="space-y-4">
      <TabsList className="bg-surface-raised p-1">
        {match.innings.map((innings) => (
          <TabsTrigger
            key={innings.number}
            value={String(innings.number)}
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            {innings.teamCode} {innings.runs}/{innings.wickets}
          </TabsTrigger>
        ))}
      </TabsList>

      {match.innings.map((innings) => (
        <TabsContent key={innings.number} value={String(innings.number)} className="space-y-4">
          <BattingTable innings={innings} />
          <BowlingTable innings={innings} />

          {innings.fallOfWickets.length > 0 && (
            <section
              aria-label="Fall of wickets"
              className="rounded-xl border border-border bg-card p-4"
            >
              <h3 className="text-sm font-semibold text-foreground">Fall of wickets</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {innings.fallOfWickets.map((fow) => (
                  <span
                    key={`${fow.wicket}-${fow.over}`}
                    className="rounded-lg border border-border bg-surface-raised px-2.5 py-1.5 text-xs text-muted-foreground tabular-stats"
                  >
                    <strong className="text-danger">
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
  );
}
