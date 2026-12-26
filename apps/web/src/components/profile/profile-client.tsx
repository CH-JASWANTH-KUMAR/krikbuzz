"use client";

import * as React from "react";
import Link from "next/link";
import { AppIcon, CricketIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FanAvatar } from "@/components/ui/fan-avatar";
import { NotificationPreferences } from "@/components/profile/notification-preferences";
import { useAuth } from "@/providers/auth-provider";

export function ProfileClient() {
  const { user, isAuthenticated, logout } = useAuth();

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full border border-border bg-surface-secondary text-secondary-foreground">
            <AppIcon name="user" size={24} />
          </span>
          <h1 className="mt-4 font-score text-3xl font-bold tracking-wide text-foreground">
            Your Profile
          </h1>
          <p className="mt-2 text-sm text-secondary-foreground">
            Sign in to view your account details, prediction history, and match activity.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/signup">Create account</Link>
            </Button>
          </div>
        </div>
        <NotificationPreferences matchId="demo" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <FanAvatar name={user.name} size={56} />
          <div>
            <h1 className="font-score text-3xl font-bold tracking-wide text-foreground">
              {user.name}
            </h1>
            <p className="text-sm text-secondary-foreground">{user.email}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={logout} className="w-fit">
          <AppIcon name="logout" size={14} />
          Sign out
        </Button>
      </div>

      <section aria-labelledby="account-details-heading" className="grid gap-5 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-5">
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Account Role
          </p>
          <p className="mt-2 font-score text-2xl font-bold tracking-wide text-foreground capitalize">
            {user.role}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Points &amp; Predictions
          </p>
          <p className="mt-2 text-sm text-secondary-foreground">
            Tracked per match inside the Leaderboard and Predictions pages.
          </p>
          <Link
            href="/matches/demo/predictions"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:opacity-80"
          >
            Open Predictions
            <AppIcon name="arrow_right" size={13} />
          </Link>
        </div>
        <div className="rounded-lg border border-border bg-card p-5">
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Recent Activity
          </p>
          <p className="mt-2 text-sm text-secondary-foreground">
            View live match discussions and over-by-over picks in the Match Centre.
          </p>
          <Link
            href="/matches/demo/leaderboard"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:opacity-80"
          >
            View Leaderboard
            <AppIcon name="arrow_right" size={13} />
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="quick-links-heading"
        className="rounded-lg border border-border bg-surface-secondary p-6"
      >
        <h2
          id="quick-links-heading"
          className="font-score text-xl font-bold tracking-wide text-foreground"
        >
          Match Centre Shortcuts
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link
            href="/matches"
            className="flex items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-raised"
          >
            <span className="inline-flex items-center gap-2">
              <CricketIcon name="trophy" size={15} className="text-secondary-foreground" />
              All Matches
            </span>
            <AppIcon name="chevron_right" size={14} className="text-muted-foreground" />
          </Link>
          <Link
            href="/matches/demo"
            className="flex items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-raised"
          >
            <span className="inline-flex items-center gap-2">
              <CricketIcon name="live_match" size={15} className="text-secondary-foreground" />
              Demo Centre
            </span>
            <AppIcon name="chevron_right" size={14} className="text-muted-foreground" />
          </Link>
          <Link
            href="/matches/demo/fan-zone"
            className="flex items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-raised"
          >
            <span className="inline-flex items-center gap-2">
              <AppIcon name="message" size={15} className="text-secondary-foreground" />
              Fan Zone Chat
            </span>
            <AppIcon name="chevron_right" size={14} className="text-muted-foreground" />
          </Link>
        </div>
      </section>
      <NotificationPreferences matchId="demo" />
    </div>
  );
}
