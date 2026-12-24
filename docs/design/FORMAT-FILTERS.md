# Format Filters (Phase 8.8)

The Matches page (`apps/web/src/components/match/matches-client.tsx`) features a 4-tile monochrome visual format selector:

- **All Formats** (`/images/cricket/venues/stadium-floodlights.svg`)
- **ODI** (`/images/formats/odi-format.svg`)
- **T20** (`/images/formats/t20-format.svg`)
- **Test** (`/images/formats/test-format.svg`)

Each tile displays the format label, short subtitle, live backend match count, selected border/badge state, and keyboard focus ring. Selections sync to URL query parameters (`?format=ODI|T20|TEST`) and compose cleanly with search, status, and competition filters.

> **Note on Raster Generation:** AI raster photo generation via `gemini-nano-banana-3` returned `HTTP 503: No capacity available on the server` during this session. Original 16:9 monochrome editorial SVGs are used as clean vector artwork with zero external copyright risk, and can be swapped for raster WebP images when capacity returns.
