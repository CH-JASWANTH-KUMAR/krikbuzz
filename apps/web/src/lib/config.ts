/**
 * Explicit frontend mode switch.
 * - When NEXT_PUBLIC_DEMO_MODE="true", UI runs in clearly labelled sample preview mode.
 * - Otherwise (default "false" in real deployments), UI calls the real REST API & WebSocket.
 *   Missing backend configuration surfaces explicit error states rather than silent fixtures.
 */
export const IS_DEMO_MODE =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_DEMO_MODE === "true";
