# Applied design configuration (tweaks)

These override the imported prototype's defaults. Requested by the user on
2026-07-26. The imported files (`App.reference.tsx`, `theme.css`) are kept
verbatim; this file is the authoritative set of overrides for the Vue build.

## Exact, unambiguous overrides — apply as-is

| Knob | Value | Overrides prototype default | Where it lands in the Vue build |
| --- | --- | --- | --- |
| **Surface** | glass | (same — glassmorphism kept) | Frosted panels stay: `backdrop-blur`, translucent white fills, 1px white borders |
| **Motion** | playful | (same family, dialled up) | Springy hovers/taps, layout transitions, wobble on star, etc. Use `@vueuse/motion`; keep it lively, not subtle |
| **Editor container** | on | prototype editor is full-bleed centered | Editor content sits inside a discrete contained surface (a bounded glass card), not open on the page |
| **Scale** | 0.8 | 1.0 | Global density factor 0.8 — multiply the base spacing/type scale (e.g. root `font-size: 12.8px` off 16px, or an equivalent token scale). Pin the exact mechanism when the client is scaffolded |
| **Sidebar width** | 190px | 230px | Sidebar fixed width |
| **List width** | 260px | 288px (`w-72`) | Note-list column fixed width |
| **Editor max width** | 640px | 672px (`max-w-2xl`) | Max width of the editor content column |

## Forest theme (LOCKED)

The **forest** theme replaces the prototype's purple/pink brand with the green
palette below. **Locked 2026-07-26** — these are the authoritative chrome tokens
for the Vue build. Everywhere the imported files use a purple hue or a
`rgba(103,80,232,…)` glow, substitute the forest equivalent.

| Token | Was (purple) | Forest (locked) |
| --- | --- | --- |
| `--primary` | `#6750e8` | `#2f7d55` (forest green) |
| `--primary-foreground` | `#ffffff` | `#ffffff` |
| `--accent` | `#e8509a` | `#6ba368` (moss/leaf) |
| `--accent-foreground` | `#ffffff` | `#ffffff` |
| `--background` | `#eef0f8` | `#eef3ee` (misty green-white) |
| `--foreground` | `#1c1a2e` | `#1b2a20` (deep pine) |
| `--muted-foreground` | `#7b7897` | `#6c7d70` |
| `--secondary` | `#f0edff` | `#e7f0e7` |
| `--ring` / `--sidebar-primary` | `#6750e8` | `#2f7d55` |
| `--border` | `rgba(103,80,232,0.12)` | `rgba(47,125,85,0.12)` |
| brand gradient | `#6750e8 → #e8509a` | `#2f7d55 → #6ba368` |
| glow / shadow tint | `rgba(103,80,232,…)` | `rgba(47,125,85,…)` |
| app bg mesh | violet/pink/cyan/emerald | shift toward greens (pine / moss / sage / teal), same low opacities |

## Remaining minor open item

### Per-note accent gradients
The 5 per-note gradients (violet/blue/rose/emerald/amber) are a **separate**
palette from the chrome theme. Open question: keep the rainbow set as-is under a
forest theme, or re-tune them to green-leaning naturals? Default assumption:
**keep as-is** unless you say otherwise.

## Not specified (left at prototype defaults)
- Dark mode: prototype runs light-only; `theme.css` has a dark block but it's
  unused. No instruction given — staying light-only.
- Font: Inter (unchanged).
