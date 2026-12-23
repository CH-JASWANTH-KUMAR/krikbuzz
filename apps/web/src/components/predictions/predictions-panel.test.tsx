import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PredictionsPanel } from "@/components/predictions/predictions-panel";
import { SAMPLE_PREDICTIONS } from "@/lib/mocks/fixtures";

describe("PredictionsPanel", () => {
  it("allows selecting a bucket and clearly shows preview-only confirmation", async () => {
    const user = userEvent.setup();
    render(<PredictionsPanel predictions={SAMPLE_PREDICTIONS} />);

    const bucket6to10 = screen.getByRole("radio", { name: /6–10 runs/i });
    const submit = screen.getByRole("button", { name: /lock in prediction/i });

    expect(submit).toBeDisabled();
    await user.click(bucket6to10);
    expect(bucket6to10).toHaveAttribute("aria-checked", "true");
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(screen.getByText(/not persisted to backend/i)).toBeInTheDocument();
    expect(screen.getByText("Locked")).toBeInTheDocument();
    expect(screen.getByText(/8 runs · \+10 pts/)).toBeInTheDocument();
  });
});
