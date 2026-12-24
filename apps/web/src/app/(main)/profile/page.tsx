import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileClient } from "@/components/profile/profile-client";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";

export const metadata: Metadata = {
  title: "Profile",
  description: "Manage your Krikbuzz Live account and match centre preferences.",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-8 pb-24 sm:px-6 lg:px-8 md:pb-12">
      <Suspense fallback={<div className="h-40 rounded-lg border border-border bg-card" />}>
        <ProfileClient />
      </Suspense>
      <Suspense fallback={null}>
        <MobileBottomNav matchId="demo" />
      </Suspense>
    </div>
  );
}
