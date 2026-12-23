import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(main)/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("Home / Match Discovery", () => {
  it("renders the featured live demo match and Match Centre CTA", () => {
    render(<HomePage />);

    expect(screen.getByRole("heading", { name: /featured live match/i })).toBeInTheDocument();
    expect(screen.getByText("Blue Chargers")).toBeInTheDocument();
    expect(screen.getByText("142/4")).toBeInTheDocument();

    const cta = screen.getByRole("link", { name: /open match centre/i });
    expect(cta).toHaveAttribute("href", "/matches/demo");
  });
});
