# Resource Inventory — Krikbuzz Live

Snapshot of everything installed and prepared during the project bootstrap.

## 1. Active Antigravity Skills (`.agents/skills/`)

| Skill | Source | Contents |
| --- | --- | --- |
| `ui-ux-pro-max` | `ui-ux-pro-max-cli@2.15.0` (`uipro init --ai antigravity`) | `SKILL.md`, `scripts/`, `data/` (+ companion `banner-design`, `brand`, `design`, `design-system`, `slides`, `ui-styling`) |
| `frontend-design` | `anthropics/skills` (`skills/frontend-design`) | `SKILL.md`, `LICENSE.txt` |
| `gsap-core`, `gsap-timeline`, `gsap-react`, `gsap-utils`, `gsap-performance`, `gsap-scrolltrigger`, `gsap-frameworks`, `gsap-plugins` | `greensock/gsap-skills` (`npx skills add ... --agent antigravity`) | Full official skill instructions |

## 2. Reference Repositories (`tooling/reference-libraries/`, gitignored)

| Directory | Upstream Repository | Mode | Approx. Size |
| --- | --- | --- | --- |
| `ui-ux-pro-max-skill` | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | shallow | 33M |
| `anthropic-skills` | https://github.com/anthropics/skills | sparse (`skills/frontend-design`) | 416K |
| `gsap-skills` | https://github.com/greensock/gsap-skills | shallow | 612K |
| `uiverse-galaxy` | https://github.com/uiverse-io/galaxy | sparse | 17M |
| `shadcn-ui` | https://github.com/shadcn-ui/ui | sparse | 23M |
| `lucide` | https://github.com/lucide-icons/lucide | sparse | 22M |

*(Removed oversized 852M `react-bits` clone. Use the selective `@react-bits` registry in `apps/web/components.json` — see [REACT-BITS-COMPONENT-STRATEGY.md](../design/REACT-BITS-COMPONENT-STRATEGY.md).)*

## 3. Design Assets (`tooling/design-assets/`)

- **3Dicons V1 (CC0-1.0):** 14 free `dynamic-color` PNGs in `tooling/design-assets/3dicons/selected/` (`trophy`, `medal`, `crown`, `star`, `chat`, `chat-bubble`, `chat-text`, `target`, `fire`, `flash`, `chart`, `tick`, `sphere`, `megaphone`). Manifest: `tooling/manifests/3dicons-selected.json`. License: `tooling/design-assets/3dicons/LICENSE-CC0-1.0.txt`. No premium assets downloaded.
- **Open Peeps (CC0-1.0):** Manual checkout download required from https://www.openpeeps.com/ — see `tooling/design-assets/open-peeps/README.md`.

## 4. Workspace Packages

| Package | Path | Purpose |
| --- | --- | --- |
| `@krikbuzz/web` | `apps/web` | Next.js 16.5.3 App Router, React 19, Tailwind CSS v4, shadcn/ui, GSAP, Lucide, React Query, Zustand, Zod, RHF |
| `@krikbuzz/api` | `apps/api` | Express 5, `ws`, Helmet, CORS, Pino, Zod, `jose`, `bcryptjs`, `express-rate-limit`, `@google/genai`, `ioredis` (optional) |
| `@krikbuzz/shared` | `packages/shared` | Zod schemas, shared TypeScript types, WebSocket event constants |
| `@krikbuzz/database` | `packages/database` | Drizzle ORM, `pg`, `drizzle-kit`, Supabase PostgreSQL config parser & tests |
