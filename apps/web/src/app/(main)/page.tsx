import { Suspense } from "react";
import { HomeClient } from "@/components/match/home-client";
import { SiteFooter } from "@/components/layout/site-footer";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { HeroSkeleton } from "@/components/states/view-states";

export default function HomePage() {
  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 md:pb-12">
        <Suspense fallback={<HeroSkeleton />}>
          <HomeClient />
        </Suspense>
        <Suspense fallback={null}>
          <MobileBottomNav matchId="demo" />
        </Suspense>
      </div>
      <div className="hidden md:block">
        <SiteFooter />
      </div>
    </>
  );
}
