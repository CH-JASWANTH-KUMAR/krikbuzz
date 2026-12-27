import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CommentaryFeed } from "./commentary-feed";
import type { BallRecord } from "@/lib/mocks/types";

function makeRecord(seq: number, isAiGenerated: boolean): BallRecord {
  return {
    seq,
    innings: 1,
    overLabel: `0.${seq}`,
    overNumber: 1,
    runs: seq % 2 === 0 ? 4 : 1,
    eventType: seq % 2 === 0 ? "four" : "single",
    label: seq % 2 === 0 ? "4" : "1",
    isWicket: false,
    isBoundary: seq % 2 === 0,
    batter: "R. Menon",
    bowler: "T. Iqbal",
    commentary: `Ball #${seq} commentary`,
    isAiGenerated,
    timestamp: new Date().toISOString(),
  };
}

describe("CommentaryFeed", () => {
  it("renders balls in strict descending seq order and distinguishes AI vs Live fallback", () => {
    // Provide intentionally out-of-order array
    const balls = [makeRecord(2, true), makeRecord(3, false), makeRecord(1, true)];
    render(<CommentaryFeed balls={balls} matchId="demo" matchTitle="Demo Match" />);

    const seqTags = screen.getAllByText(/^#[123]$/).map((el) => el.textContent);
    expect(seqTags).toEqual(["#3", "#2", "#1"]);

    expect(screen.getAllByText("AI")).toHaveLength(2);
    expect(screen.getAllByText("Live")).toHaveLength(1);
  });
});
