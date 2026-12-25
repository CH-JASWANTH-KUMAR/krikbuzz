"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { AppIcon, CricketIcon } from "@/components/icons";
import { FadeContent } from "@/components/react-bits/fade-content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import { IS_DEMO_MODE } from "@/lib/config";
import { useAuth } from "@/providers/auth-provider";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const router = useRouter();
  const { login, signup } = useAuth();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSignup && name.trim().length < 2) {
      setError("Please enter your display name (at least 2 characters).");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (IS_DEMO_MODE) {
      toast.info(
        `Demo mode active: ${isSignup ? "POST /api/auth/signup" : "POST /api/auth/login"} not called.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = isSignup
        ? await signup({ email: email.trim(), password, name: name.trim() })
        : await login({ email: email.trim(), password });
      toast.success(isSignup ? `Welcome, ${res.user.name}!` : `Signed in as ${res.user.name}`);
      router.push("/profile");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to reach the authentication server. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FadeContent className="grid w-full max-w-3xl overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[0.95fr_1.05fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-neutral-950 p-8 md:flex">
        <Image
          src="/media/cricket/stadium-dusk.webp"
          alt="Cricket stadium at twilight under floodlights"
          fill
          sizes="(min-width: 768px) 380px, 100vw"
          className="pointer-events-none object-cover grayscale-[45%] opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/45"
        />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-white/25 bg-black/60 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-white/90 uppercase">
            <CricketIcon name="ball" size={12} />
            Match Access
          </span>
          <h2 className="mt-5 font-score text-3xl leading-tight font-bold tracking-wide text-white">
            Every ball. Every over. Every call.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            Sign in to submit next-over predictions, track your match points, and join Fan Zone
            discussions.
          </p>
        </div>

        <ul className="relative z-10 mt-8 space-y-2.5 text-xs text-white/85">
          <li className="flex items-center gap-2">
            <AppIcon name="shield_check" size={14} className="text-foreground" />
            Server-side authentication &amp; RBAC
          </li>
          <li className="flex items-center gap-2">
            <CricketIcon name="powerplay" size={14} className="text-foreground" />
            Next-over 10/3/0 prediction scoring
          </li>
          <li className="flex items-center gap-2">
            <AppIcon name="message" size={14} className="text-foreground" />
            Persistent WebSocket Fan Zone chat
          </li>
        </ul>
      </div>

      <div className="p-6 sm:p-8">
        <h1 className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
          {isSignup ? "Create account" : "Sign in"}
        </h1>
        <p className="mt-1 text-sm text-secondary-foreground">
          {isSignup
            ? "Join Krikbuzz Live to participate in predictions and Fan Zone."
            : "Access your predictions, profile, and live match discussions."}
        </p>

        {IS_DEMO_MODE && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-border bg-surface-secondary px-3 py-2 text-xs text-secondary-foreground">
            <AppIcon name="info" size={14} className="mt-0.5 text-foreground" />
            <span>
              Demo mode is enabled (<code className="font-mono text-foreground">NEXT_PUBLIC_DEMO_MODE=true</code>).
            </span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
          {isSignup && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="text-xs font-medium text-foreground">
                Display name
              </label>
              <Input
                id="auth-name"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cricket Fan"
                className="h-10 border-input bg-background text-foreground placeholder:text-muted-foreground"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="text-xs font-medium text-foreground">
              Email address
            </label>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="h-10 border-input bg-background text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="text-xs font-medium text-foreground">
              Password
            </label>
            <div className="relative">
              <Input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="h-10 border-input bg-background pr-10 text-foreground placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-danger/35 bg-danger-surface px-3 py-2 text-xs font-medium text-danger"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="h-10 w-full bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            {submitting
              ? isSignup
                ? "Creating account…"
                : "Signing in…"
              : isSignup
                ? "Create account"
                : "Sign in"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          {isSignup ? (
            <>
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-foreground hover:underline">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to Krikbuzz Live?{" "}
              <Link href="/signup" className="font-semibold text-foreground hover:underline">
                Create account
              </Link>
            </>
          )}
        </p>
      </div>
    </FadeContent>
  );
}
