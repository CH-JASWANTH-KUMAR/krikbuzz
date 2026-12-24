# Krikbuzz Live — SEO & Social Metadata (Phase 8.8)

Configured using the official Next.js App Router Metadata API:

- **Root metadata** (`apps/web/src/app/layout.tsx`): `applicationName`, title template (`%s · Krikbuzz Live`), description, SVG/ICO icons, `openGraph`, `twitter` (`summary_large_image`), and conditional `metadataBase` driven by `NEXT_PUBLIC_SITE_URL` (never hardcoded to `localhost`).
- **Web App Manifest** (`apps/web/src/app/manifest.ts`): `#080909` background/theme, standalone display, SVG favicon.
- **Route metadata:**
  - `/matches`: dedicated title and description for live scores, fixtures, and results across ODI/T20/Test.
  - `/profile`: `robots: { index: false, follow: false }`.
  - `/admin`: `robots: { index: false, follow: false }`.
- **Social artwork:** `apps/web/public/og/krikbuzz-og.svg` (`1200×630`).
