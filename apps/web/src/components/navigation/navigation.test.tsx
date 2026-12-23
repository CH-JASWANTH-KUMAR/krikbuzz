import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MatchTabs } from "@/components/navigation/match-tabs";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/matches/demo/scorecard",
}));

describe("Responsive Navigation", () => {
  it("renders match tabs with accurate active state", () => {
    render(<MatchTabs matchId="demo" />);

    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "/matches/demo");
    expect(screen.getByRole("link", { name: "Scorecard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Commentary" })).toHaveAttribute(
      "href",
      "/matches/demo/commentary",
    );
    expect(screen.getByRole("link", { name: "Predictions" })).toHaveAttribute(
      "href",
      "/matches/demo/predictions",
    );
    expect(screen.getByRole("link", { name: "Leaderboard" })).toHaveAttribute(
      "href",
      "/matches/demo/leaderboard",
    );
  });

  it("renders 4-item mobile bottom navigation preserving matchId", () => {
    render(<MobileBottomNav matchId="demo" />);

    const nav = screen.getByRole("navigation", { name: /mobile navigation/i });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Matches" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Live" })).toHaveAttribute("href", "/matches/demo");
    expect(screen.getByRole("link", { name: "Fan Zone" })).toHaveAttribute(
      "href",
      "/matches/demo/fan-zone",
    );
    expect(screen.getByRole("link", { name: "Ask AI" })).toHaveAttribute(
      "href",
      "/matches/demo/ask",
    );
  });
});
