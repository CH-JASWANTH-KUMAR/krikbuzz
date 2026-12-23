import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeClient } from "@/components/match/home-client";
import { AppProviders } from "@/providers/app-providers";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("Home / Match Discovery", () => {
  it("renders the featured live demo match and Match Centre CTA in demo mode", () => {
    const qc = new QueryClient();
    render(
      <AppProviders>
        <QueryClientProvider client={qc}>
          <HomeClient forceDemo />
        </QueryClientProvider>
      </AppProviders>,
    );

    expect(screen.getByRole("heading", { name: /featured live match/i })).toBeInTheDocument();
    expect(screen.getByText("Blue Chargers")).toBeInTheDocument();
    expect(screen.getByText("142/4")).toBeInTheDocument();

    const cta = screen.getByRole("link", { name: /open match centre/i });
    expect(cta).toHaveAttribute("href", "/matches/demo");
  });
});
