import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MatchShell } from "./match-shell";

const mockUseLiveMatchContext = vi.fn();
vi.mock("@/providers/live-match-provider", () => ({
  useLiveMatchContext: () => mockUseLiveMatchContext(),
}));

vi.mock("@/components/profile/notification-preferences", () => ({
  NotificationPreferences: ({ matchId, compact }: { matchId?: string; compact?: boolean }) => (
    <div data-testid="wicket-alerts-control" data-match-id={matchId} data-compact={String(Boolean(compact))}>
      Wicket Alerts ({matchId})
    </div>
  ),
}));

vi.mock("@/components/match/match-hero", () => ({
  MatchHero: () => <div data-testid="match-hero" />,
}));
vi.mock("@/components/navigation/match-tabs", () => ({
  MatchTabs: () => <div data-testid="match-tabs" />,
}));
vi.mock("@/components/navigation/mobile-bottom-nav", () => ({
  MobileBottomNav: () => <div data-testid="mobile-nav" />,
}));
vi.mock("@/components/navigation/connection-indicator", () => ({
  ConnectionIndicator: () => <div data-testid="conn-indicator" />,
}));
vi.mock("@/components/match/match-route-clients", () => ({
  FanZoneClient: () => <div data-testid="fan-zone" />,
}));
vi.mock("@/components/ask-match/ask-match-panel", () => ({
  AskMatchPanel: () => <div data-testid="ask-match" />,
}));

function makeMatch(id: string) {
  return {
    id,
    isSampleData: false,
    series: "Series",
    venue: "Venue",
    format: "T20",
    status: "live",
    currentInnings: 1,
    innings: [{ number: 1, teamCode: "RYT", runs: 20, wickets: 1, legalBalls: 12 }],
    recentBalls: [],
  };
}

describe("MatchShell Wicket Alerts placement", () => {
  it("renders compact NotificationPreferences with matchId='demo' in Demo Centre", () => {
    mockUseLiveMatchContext.mockReturnValue({
      match: makeMatch("demo"),
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(
      <MatchShell matchId="demo">
        <div>Child content</div>
      </MatchShell>,
    );

    const control = screen.getByTestId("wicket-alerts-control");
    expect(control.getAttribute("data-match-id")).toBe("demo");
    expect(control.getAttribute("data-compact")).toBe("true");
  });

  it("does not render Wicket Alerts control on real provider matches", () => {
    mockUseLiveMatchContext.mockReturnValue({
      match: makeMatch("cricketdata_123"),
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    render(
      <MatchShell matchId="cricketdata_123">
        <div>Child content</div>
      </MatchShell>,
    );

    expect(screen.queryByTestId("wicket-alerts-control")).toBeNull();
  });
});
