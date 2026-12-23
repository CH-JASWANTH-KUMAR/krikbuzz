import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FanZoneChat } from "@/components/fan-zone/fan-zone-chat";
import { SAMPLE_CHAT_MESSAGES } from "@/lib/mocks/fixtures";

describe("FanZoneChat", () => {
  it("posts valid messages locally in preview mode", async () => {
    const user = userEvent.setup();
    render(<FanZoneChat initialMessages={SAMPLE_CHAT_MESSAGES} />);

    const input = screen.getByRole("textbox", { name: /chat message/i });
    await user.type(input, "What a crisp cover drive!");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    expect(screen.getByText("What a crisp cover drive!")).toBeInTheDocument();
    expect(input).toHaveValue("");
  });

  it("retains the draft on moderation preview rejection (HTTP 422)", async () => {
    const user = userEvent.setup();
    render(<FanZoneChat initialMessages={SAMPLE_CHAT_MESSAGES} />);

    const input = screen.getByRole("textbox", { name: /chat message/i });
    await user.type(input, "That call was stupid");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/422/);
    expect(input).toHaveValue("That call was stupid");
  });
});
