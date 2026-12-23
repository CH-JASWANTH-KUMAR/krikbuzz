import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FanZoneChat } from "@/components/fan-zone/fan-zone-chat";
import { PredictionsPanel } from "@/components/predictions/predictions-panel";
import { apiClient, ApiError } from "@/lib/api/client";
import { AuthProvider } from "@/providers/auth-provider";

const AUTH_STORAGE_KEY = "krikbuzz_auth_session";

function seedSession(token = "test-jwt-token") {
  window.localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      token,
      user: { id: "u-1", email: "fan@example.com", name: "Test Fan", role: "fan" },
    }),
  );
}

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Real-mode PredictionsPanel", () => {
  it("prompts unauthenticated fans to sign in before submitting", () => {
    renderWithProviders(
      <PredictionsPanel predictions={[]} matchId="demo" targetInnings={1} targetOver={3} isRealMode />,
    );
    expect(screen.getByText(/sign in to lock in your prediction/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /lock in prediction/i })).toBeDisabled();
  });

  it("submits to backend and shows server-confirmed prediction", async () => {
    seedSession();
    const spy = vi.spyOn(apiClient, "submitPrediction").mockResolvedValue({
      prediction: {
        id: "p-1",
        matchId: "demo",
        userId: "u-1",
        inningsNumber: 1,
        overNumber: 3,
        bucket: "6-10",
        status: "pending",
        actualRuns: null,
        actualBucket: null,
        pointsAwarded: null,
        createdAt: new Date().toISOString(),
        settledAt: null,
      },
    });

    renderWithProviders(
      <PredictionsPanel predictions={[]} matchId="demo" targetInnings={1} targetOver={3} isRealMode />,
    );

    const radio = screen.getByRole("radio", { name: /6–10 runs/i });
    await waitFor(() => expect(radio).toBeEnabled());
    fireEvent.click(radio);
    fireEvent.click(screen.getByRole("button", { name: /lock in prediction/i }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        "demo",
        { innings: 1, over: 3, bucket: "6-10" },
        "test-jwt-token",
      );
      expect(screen.getByText(/confirmed by server/i)).toBeInTheDocument();
    });
  });

  it("surfaces server lock error without marking prediction submitted", async () => {
    seedSession();
    vi.spyOn(apiClient, "submitPrediction").mockRejectedValue(
      new ApiError(409, "PREDICTION_LOCKED", "Predictions are locked once the target over has started."),
    );

    renderWithProviders(
      <PredictionsPanel predictions={[]} matchId="demo" targetInnings={1} targetOver={3} isRealMode />,
    );

    const radio = screen.getByRole("radio", { name: /11\+ runs/i });
    await waitFor(() => expect(radio).toBeEnabled());
    fireEvent.click(radio);
    fireEvent.click(screen.getByRole("button", { name: /lock in prediction/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/locked once the target over has started/i);
    });
    expect(screen.queryByText(/confirmed by server/i)).not.toBeInTheDocument();
  });
});

describe("Real-mode FanZoneChat", () => {
  it("deduplicates history and live messages by id", () => {
    renderWithProviders(
      <FanZoneChat
        matchId="demo"
        isRealMode
        initialMessages={[
          { id: "m-1", userId: "u-2", userName: "Asha", text: "What a shot!", timestamp: "2026-12-23T10:00:00.000Z" },
        ]}
        liveMessages={[
          { id: "m-1", userId: "u-2", userName: "Asha", text: "What a shot!", timestamp: "2026-12-23T10:00:00.000Z" },
          { id: "m-2", userId: "u-3", userName: "Ravi", text: "Huge six!", timestamp: "2026-12-23T10:00:05.000Z" },
        ]}
      />,
    );

    expect(screen.getAllByText("What a shot!")).toHaveLength(1);
    expect(screen.getByText("Huge six!")).toBeInTheDocument();
  });

  it("retains draft and shows alert on HTTP 422, 429, and 503", async () => {
    seedSession();
    const sendSpy = vi
      .spyOn(apiClient, "sendChat")
      .mockRejectedValueOnce(new ApiError(422, "MODERATION_REJECTED", "Rejected by moderation."))
      .mockRejectedValueOnce(new ApiError(429, "RATE_LIMITED", "Max 5 messages per 10s."))
      .mockRejectedValueOnce(new ApiError(503, "MODERATION_UNAVAILABLE", "Moderation unavailable."));

    renderWithProviders(<FanZoneChat matchId="demo" isRealMode initialMessages={[]} />);

    const box = screen.getByRole("textbox", { name: /chat message/i });
    const btn = screen.getByRole("button", { name: /send message/i });
    await waitFor(() => expect(box).toBeEnabled());

    fireEvent.change(box, { target: { value: "Draft message" } });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/rejected by moderation/i));
    expect(box).toHaveValue("Draft message");

    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/max 5 messages/i));
    expect(box).toHaveValue("Draft message");

    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/moderation unavailable/i));
    expect(box).toHaveValue("Draft message");
    expect(sendSpy).toHaveBeenCalledTimes(3);
  });

  it("clears draft and displays message only after server approval", async () => {
    seedSession();
    vi.spyOn(apiClient, "sendChat").mockResolvedValue({
      message: {
        id: "m-approved",
        matchId: "demo",
        userId: "u-1",
        userName: "Test Fan",
        text: "Great bowling!",
        createdAt: "2026-12-23T10:01:00.000Z",
      },
    });

    renderWithProviders(<FanZoneChat matchId="demo" isRealMode initialMessages={[]} />);

    const box = screen.getByRole("textbox", { name: /chat message/i });
    await waitFor(() => expect(box).toBeEnabled());
    fireEvent.change(box, { target: { value: "Great bowling!" } });
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => {
      expect(screen.getByText("Great bowling!")).toBeInTheDocument();
      expect(box).toHaveValue("");
    });
  });
});
