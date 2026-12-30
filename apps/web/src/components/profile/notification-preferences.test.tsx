import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NotificationPreferences } from "./notification-preferences";

const mockUseAuth = vi.fn();
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("NotificationPreferences", () => {
  const originalNotification = globalThis.Notification;
  const originalServiceWorker = navigator.serviceWorker;
  const originalPushManager = (globalThis as { PushManager?: unknown }).PushManager;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ isAuthenticated: true, token: "jwt-test-token" });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "Notification", {
      value: originalNotification,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      value: originalServiceWorker,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "PushManager", {
      value: originalPushManager,
      configurable: true,
      writable: true,
    });
    globalThis.fetch = originalFetch;
  });

  it("requests permission only on click, subscribes via PushManager, saves to backend, and unsubscribes", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    const subJson = {
      endpoint: "https://push.example.com/sub-1",
      keys: { p256dh: "p256dh-test-key-1234", auth: "auth-test-1234" },
    };
    const unsubscribeMock = vi.fn().mockResolvedValue(true);
    const pushSub = {
      endpoint: subJson.endpoint,
      toJSON: () => subJson,
      unsubscribe: unsubscribeMock,
    };
    const subscribeMock = vi.fn().mockResolvedValue(pushSub);
    let currentSub: typeof pushSub | null = null;
    const registration = {
      pushManager: {
        getSubscription: vi.fn().mockImplementation(() => Promise.resolve(currentSub)),
        subscribe: vi.fn().mockImplementation((opts: unknown) => {
          subscribeMock(opts);
          currentSub = pushSub;
          return Promise.resolve(pushSub);
        }),
      },
    };
    let registeredReg: typeof registration | null = null;
    const registerMock = vi.fn().mockImplementation(() => {
      registeredReg = registration;
      return Promise.resolve(registration);
    });

    Object.defineProperty(globalThis, "Notification", {
      value: { permission: "default", requestPermission },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "PushManager", {
      value: function PushManager() {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      value: {
        getRegistration: vi.fn().mockImplementation(() => Promise.resolve(registeredReg)),
        register: registerMock,
        ready: Promise.resolve(registration),
      },
      configurable: true,
      writable: true,
    });

    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/api/push/status")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              configured: true,
              vapidPublicKey: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U",
              subscribed: false,
            }),
        });
      }
      if (url.includes("/api/push/subscribe") && init?.method === "POST") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ configured: true }),
        });
      }
      if (url.includes("/api/push/unsubscribe") && init?.method === "DELETE") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ removed: 1 }),
        });
      }
      return Promise.resolve({ ok: false });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    render(<NotificationPreferences matchId="demo" />);

    // Permission MUST NOT be requested on initial render.
    expect(requestPermission).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Enable wicket alerts/i }));

    await waitFor(() => {
      expect(screen.getByText(/Wicket alerts enabled for this match/i)).toBeTruthy();
    });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(registerMock).toHaveBeenCalledWith("/sw.js");
    expect(subscribeMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/push/subscribe"),
      expect.objectContaining({ method: "POST" }),
    );

    // Disable flow calls backend unsubscribe AND browser PushSubscription.unsubscribe.
    fireEvent.click(screen.getByRole("button", { name: /Disable alerts/i }));
    await waitFor(() => {
      expect(screen.getByText(/Wicket alerts disabled for this match/i)).toBeTruthy();
    });
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/push/unsubscribe"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows authentication-required message when signed out", async () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false, token: null });
    Object.defineProperty(globalThis, "Notification", {
      value: { permission: "default", requestPermission: vi.fn() },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "PushManager", {
      value: function PushManager() {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "serviceWorker", {
      value: { getRegistration: vi.fn().mockResolvedValue(null) },
      configurable: true,
      writable: true,
    });

    render(<NotificationPreferences matchId="demo" />);
    fireEvent.click(screen.getByRole("button", { name: /Enable wicket alerts/i }));

    await waitFor(() => {
      expect(screen.getByText(/Sign in to enable wicket push alerts/i)).toBeTruthy();
    });
  });
});
