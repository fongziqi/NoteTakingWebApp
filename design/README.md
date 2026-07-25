# Design reference — "Noted?" note app

> **Superseded 2026-07-26.** The authoritative design source is now
> [`../vue-js-note-management-apps/project/Notes App.dc.html`](../vue-js-note-management-apps/project/Notes%20App.dc.html)
> — a later, parameterized Claude Design handoff bundle, not the `App.tsx`
> export below. Its own bundled README instructs reading that file first.
> `App.reference.tsx` (this folder) is kept for history but is **not** the
> primary reference anymore — see [`config.md`](config.md) for the exact,
> reconciled tokens now in force. The brand name in the canonical file is
> **"Noted?"**, matching what we already built; "Marginalia" (used in
> `App.reference.tsx`) was this project's working name at an earlier point
> in the same design iteration.

Originally imported from the Claude Design project **"Vue.js note management
apps"** (`b655f4d6-4ed6-47c7-ba4a-fdd411571158`). Originated in Figma,
prototyped in Claude Design as a React + TypeScript + Tailwind bundle.

**This is reference only.** The build target is **Vue 3 + plain JavaScript** (see
`../plan.md`). The design files are the source of truth for *look and behaviour*,
to be **translated** into Vue SFCs — not copied.

## Chosen direction

The glassmorphic **"Marginalia"** prototype (`App.reference.tsx`). The design
project also held three unrelated print-style design systems (modernist /
classical / broadsheet under `_ds/`); those were **not** chosen and are not
imported. They remain viewable at the design URL if ever needed.

## The look

Glassmorphism + soft neumorphism:
- Frosted glass panels (`backdrop-blur`, translucent white fills, 1px white borders)
- Soft inset/outset shadows in the brand purple (`rgba(103,80,232,0.08)`)
- Four slow animated mesh-gradient background blobs (violet / pink / cyan / emerald)
- Motion on nearly everything (hover lift, tap scale, layout transitions)

## Layout

Three panes, left → right:
1. **Sidebar** (190px, collapsible — full parity, see `config.md`): logo
   "Noted?" + note count, "New note" gradient button, nav (All / Starred /
   Archive with live counts), collapsible Tags list (each row has a
   hover-revealed delete ×), user footer. **Collapsing swaps in an
   alternate list-panel header**: a 3-icon view-segment control, the search
   box drops to its own row, a floating "+" appears bottom-right, and the
   tag-filter chip only shows in this collapsed mode.
2. **Note list** (260px): search field ("Search… (# for tags)"), count,
   cards showing title, 2-line body preview, relative date, up to 2 tag
   chips; active card lifts with a gradient accent strip. Typing `#word`
   live-filters by substring across tags.
3. **Editor**: toolbar (a *clickable* gradient dot opening a 5-swatch color
   picker, timestamp, word count, star/archive/delete — delete asks for
   confirmation first), gradient title-bar accent, large title input,
   autosize body textarea in a neumorphic surface (`editorContainer: true`),
   tag editor with autocomplete, created/char-count footer.

> **All tokens now live in [`config.md`](config.md)**, pulled exactly from
> the canonical `Notes App.dc.html` — forest theme, glass surface, playful
> motion, the exact type scale, and the confirmed scope decisions. This
> section is kept for the overall layout description only; don't read
> colors/sizes off it.

## Tokens (from `theme.css`)

| Role | Light value |
| --- | --- |
| `--background` | `#eef0f8` (app uses a 135° multi-stop mesh gradient) |
| `--foreground` | `#1c1a2e` |
| `--primary` | `#6750e8` (brand purple) |
| `--accent` | `#e8509a` (brand pink) |
| `--muted-foreground` | `#7b7897` |
| `--destructive` | `#e03d3d` |
| `--radius` | `1rem` |
| `--border` | `rgba(103,80,232,0.12)` |

Brand gradient: `linear-gradient(135deg, #6750e8 0%, #e8509a 100%)`.
A dark theme is defined in `theme.css` but the prototype runs light-only.

## Type

- **Inter** 300/400/500/600 — all UI (loaded in `fonts.css`)
- **DM Mono** — available (loaded), unused in the prototype
- Icons: **Lucide**

## Per-note gradient palette (answers plan.md #4)

Five fixed presets; each note stores `accentFrom` / `accentTo` (maps to the
plan's `color_from` / `color_to`). New notes pick one at random.

| # | Gradient (Tailwind, decorative) | accentFrom | accentTo |
| --- | --- | --- | --- |
| 0 | violet → purple → fuchsia | `#8b5cf6` | `#d946ef` |
| 1 | blue → cyan → teal | `#3b82f6` | `#14b8a6` |
| 2 | rose → pink → orange | `#f43f5e` | `#f97316` |
| 3 | emerald → green → lime | `#10b981` | `#84cc16` |
| 4 | amber → yellow → orange | `#f59e0b` | `#f97316` |

## Data model (validates plan.md §3)

The prototype's `Note` shape lines up with the planned `notes` table:
`id, title, body, tags[], starred, archived, createdAt, updatedAt` + the two
gradient accent colors. No `category` in the prototype — that's a plan addition.

## Translation notes (React → Vue)

- `motion/react` (Framer Motion) → **`@vueuse/motion`** or `@formkit/auto-animate`,
  or plain CSS transitions where cheaper. Decide per component; don't pull in a
  heavy animation lib if CSS suffices.
- `lucide-react` → **`lucide-vue-next`**.
- React `useState`/`useCallback` local state → Vue `ref`/`computed`; app-level
  state (notes, tags, auth) lives in **Pinia** per the plan, not in the component.
- Inline `style={{…}}` objects → Vue `:style` bindings or scoped CSS.
- Tailwind utility classes carry over as-is if Tailwind is added to the client.
  **Open question:** the plan doesn't mention Tailwind — see plan.md §7.

## Files here

- `App.reference.tsx` — the full prototype (verbatim, reference only)
- `theme.css` — shadcn design tokens (light + dark)
- `fonts.css` — the two @font-face imports (Inter, DM Mono)
