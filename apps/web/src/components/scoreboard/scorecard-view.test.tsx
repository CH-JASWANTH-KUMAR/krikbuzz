import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScorecardView } from "@/components/scoreboard/scorecard-view";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";

describe("ScorecardView", () => {
  it("renders accessible batting and bowling tables with captions and column headers", () => {
    const demo = SAMPLE_MATCHES[0]!;
    render(<ScorecardView match={demo} />);

    expect(screen.getByRole("table", { name: /batting scorecard/i })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /bowling figures/i })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Batter" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Bowler" })).toBeInTheDocument();
    expect(screen.getByText(/R\. Menon/)).toBeInTheDocument();
    expect(screen.getByText(/Fall of wickets/i)).toBeInTheDocument();
  });
});
