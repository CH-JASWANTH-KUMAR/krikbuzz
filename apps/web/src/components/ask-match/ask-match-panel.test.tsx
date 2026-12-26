import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

  it("supports browser speech recognition into an editable question field", async () => {
    const user = userEvent.setup();
    const startSpy = vi.fn();

    class MockSpeechRecognition {
      lang = "en-US";
      interimResults = false;
      maxAlternatives = 1;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null =
        null;
      onerror: ((ev: { error?: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        startSpy();
        this.onresult?.({ results: [[{ transcript: "What is the run rate?" }]] });
        this.onend?.();
      }
      stop() {}
    }

    (window as unknown as { SpeechRecognition?: typeof MockSpeechRecognition }).SpeechRecognition =
      MockSpeechRecognition;

    render(<AskMatchPanel match={SAMPLE_MATCHES[0]!} useRealApi={false} />);
    await user.click(screen.getByRole("button", { name: /ask with voice/i }));

    expect(startSpy).toHaveBeenCalledTimes(1);
    const input = screen.getByRole("textbox", { name: /ask the match question/i });
    expect(input).toHaveValue("What is the run rate?");

    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });
});
