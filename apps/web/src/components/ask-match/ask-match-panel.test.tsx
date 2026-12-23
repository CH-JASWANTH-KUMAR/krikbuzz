import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AskMatchPanel } from "@/components/ask-match/ask-match-panel";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";

describe("AskMatchPanel", () => {
  it("answers suggested questions from stored sample data and refuses unsupported questions", async () => {
    const user = userEvent.setup();
    const demo = SAMPLE_MATCHES[0]!;
    render(<AskMatchPanel match={demo} useRealApi={false} />);

    await user.click(screen.getByRole("button", { name: /who is the top scorer/i }));
    expect(screen.getByText(/R\. Menon is the top scorer with 58 runs/i)).toBeInTheDocument();

    const input = screen.getByRole("textbox", { name: /ask the match question/i });
    await user.type(input, "Who will win next year's World Cup?");
    await user.click(screen.getByRole("button", { name: /submit question/i }));

    expect(screen.getByText(/insufficient stored data/i)).toBeInTheDocument();
  });
});
