import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MatchesClient } from "./matches-client";

const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/matches",
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => new URLSearchParams(),
}));

const mockUseMatches = vi.fn();
vi.mock("@/hooks/use-krikbuzz-queries", () => ({
  useMatches: () => mockUseMatches(),
}));

describe("MatchesClient — provider status & source separation", () => {
  it("shows quota-protected stale indicator, empty-live explanation, and Demo Centre link", () => {
    mockUseMatches.mockReturnValue({
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      data: {
        lastSyncedAt: "2026-12-27T10:00:00.000Z",
        providerStatus: {
          provider: "cricketdata",
          enabled: true,
          configured: true,
          pollingEnabled: false,
          lastSuccessfulSyncAt: "2026-12-27T10:00:00.000Z",
          lastError: null,
          quotaExhausted: true,
          providerHitsToday: 80,
          providerHitsLimit: 100,
        },
        matches: [
          {
            id: "cricketdata_u1",
            source: "provider_live",
            series: "Test Series 2026",
            venue: "Eden Gardens",
            format: "TEST",
            status: "upcoming",
            teamAName: "India",
            teamACode: "IND",
            teamBName: "Australia",
            teamBCode: "AUS",
            currentInnings: 1,
            oversPerInnings: 90,
            scores: [],
            score: { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", runRate: 0 },
            lastSyncedAt: "2026-12-27T10:00:00.000Z",
          },
        ],
      },
    });

    render(<MatchesClient />);

    expect(screen.getByText(/Real provider data · CricketData\.org/i)).toBeTruthy();
    expect(screen.getByText(/Quota protected · Stale/i)).toBeTruthy();
    expect(screen.getByText(/No live real-world matches are currently in progress/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open Demo Centre \(Simulation\)/i }).getAttribute("href")).toBe(
      "/matches/demo",
    );
  });
});
