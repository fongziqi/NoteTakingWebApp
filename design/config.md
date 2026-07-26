# Applied design configuration (tweaks)

**Superseded 2026-07-26.** The canonical source is no longer the `App.tsx`
React export — it's `../vue-js-note-management-apps/project/Notes App.dc.html`,
a parameterized Claude Design component with its own embedded props schema.
That schema uses the *exact same knob names* the tweaks below were already
written against (`theme`, `surface`, `motion`, `editorContainer`, `fontScale`,
`sidebarWidth`, `listWidth`, `editorMaxWidth`) — so nothing here was wasted,
but several values were previously **approximated** and are now **exact**,
pulled directly from the file's `THEMES` / `SURFACES` / `MOTIONS` objects.

## Exact tweak values (confirmed against the canonical file)

| Knob | Value | Note |
| --- | --- | --- |
| **theme** | `forest` | exact hexes below — supersedes the invented palette |
| **surface** | `glass` | exact tokens below |
| **motion** | `playful` | exact curve/timing below |
| **editorContainer** | `false` (was `true`) | file's own default. We'd overridden it on; reverted 2026-07-26 at the user's request ("remove the white box for content") — the note body now sits directly on the page background with just `margin-bottom:22px`, no `.neu` box/padding/shadow |
| **fontScale** | `0.9` (was `0.8`) | `0.8` **is** the file's own default (its baseline, not a shrink from 1.0). Adjusted on 2026-07-26 for readability — tried `1.2` (too big), then `1.0`, settled on `0.9`. Still within the schema's own supported range (`min:0.8, max:1.4`), so this is a supported tweak value, not a fidelity deviation. Confirmed: affects **text sizes only** — icons, padding, gap, and radius are literal px, untouched by this factor |
| **sidebarWidth** | `209` px (was `190`) | file's own default is `190`; bumped 10% wider on 2026-07-26 |
| **listWidth** | `286` px (was `260`) | file's own default is `260`; bumped 10% wider on 2026-07-26 |
| **editorMaxWidth** | `640` px | file's own default |

## Forest theme (exact, from `THEMES.forest`)

```
from: #059669, to: #65a30d
tint base: rgb(5,150,105)   — used at low opacity for glows/tints/active states
background mesh: linear-gradient(135deg,#ecfdf5 0%,#f0fdf4 30%,#f7fee7 55%,#eff6ff 80%,#ecfeff 100%)
blob 1: rgba(52,211,153,0.32)   — rendered at 0.4 (see "stronger" tweak below)
blob 2: rgba(163,230,53,0.26)   — rendered at 0.33
blob 3: rgba(45,212,191,0.22)   — rendered at 0.28
```

This **replaces** the invented `#2f7d55 → #6ba368` palette locked earlier in
this file — that palette is wrong, superseded, do not use it.

**2026-07-26 — blob layer restored, then intensified.** The three blurred
`blob1/2/3` circles (`NotesView.vue`, 460/380/340px, `blur(70px)`, exact
source positions) had never actually been implemented — the background was
the flat 5-stop gradient only, with zero blob presence. Added them at the
source's exact colors first, then bumped each blob's opacity ~25% above that
per an explicit "make the background stronger" request (values above).

**2026-07-26 — shadows intensified.** Same request, same session: `--glow`
0.35→0.48 and `--glow-soft` 0.08→0.15 (`index.css`), which cascade into
`.glass`/`.neu`/`.neu-raised`/`.brand-fill` automatically; `.dialog-surface`
and the hardcoded per-component shadows (note cards, floating new-note
button, empty-state icon, delete-confirm modal) bumped by a comparable
factor by hand since they don't reference the variables. This is a
deliberate deviation from the source's exact shadow values, not a fidelity
fix — kept in the same tint/hue, just more pronounced.

## Surface: glass (exact, from `SURFACES.glass`)

```
panelBg:          rgba(255,255,255,0.85)   — sidebar & list panel background
panelBorder:      1px solid rgba(255,255,255,0.7)
cardBg:           rgba(255,255,255,0.35)   — inactive note-list row
cardBorder:       1px solid rgba(255,255,255,0.5)
cardActiveBg:     linear-gradient(135deg, rgba(255,255,255,0.9), rgba(255,255,255,0.7))
cardActiveBorder: 1px solid rgba(255,255,255,0.85)
textareaBg:       rgba(255,255,255,0.6)    — matches our existing .neu
dialogBg:         rgba(255,255,255,0.92)   — modals/popovers (new: delete-confirm, color picker, suggestions)
radius multiplier: 1  (glass uses literal px radii, e.g. r(16) = 16px)
```

## Motion: playful (exact, from `MOTIONS.playful`)

```
hover:  translateY(-2px) scale(1.02)
press:  scale(0.96)
duration: .15s
easing:   cubic-bezier(.34, 1.56, .64, 1)   — a "back-out" bounce, overshoots slightly
entrance: card/dialog mount animations enabled (cardIn, popIn keyframes)
```

## Type scale (exact — this is the reconciliation the earlier "scale: 0.8"
tweak was approximating)

`fontScale` multiplies **only** these base sizes — nothing else. **Now set
to 0.9** (2026-07-26 — history: `1.2` too big, `1.0` next, settled on `0.9`).
The file's own default of 0.8 is shown alongside for reference:

| Token | Base | × 0.8 (file default) | × 0.9 (current) | Used for |
| --- | --- | --- | --- | --- |
| `szXs` | 9 | 7.2px | **8.1px** | tag chips on note-list rows |
| `szSm` | 10.5 | 8.4px | **9.5px** | muted meta text, counts, footer |
| `szMd` | 12 | 9.6px | **10.8px** | body text default: brand name, buttons, search input, dialog body |
| `szLg` | 13 | 10.4px | **11.7px** | nav item labels, editor body/textarea (line-height 1.7) |
| `szXl` | 15 | 12px | **13.5px** | dialog title |
| `szTitle` | 24 | 19.2px | **21.6px** | editor title input, weight 800 |

Icons, padding, gap, and border-radius are **fixed literal px** in the source
— confirmed not to pass through `fontScale`, and unaffected by this bump.
**Decision:** the earlier root `font-size: 12.8px` mechanism (Phase 0) scaled
*everything* uniformly and was retired — replaced with named text-size
tokens (`--text-xs/sm/base/md/xl/title` in `client/src/styles/index.css`)
applied only to text. Spacing/icon/radius utility classes stay at their
ordinary (unscaled) Tailwind values regardless of `fontScale`.

## Decisions confirmed 2026-07-26

- **Layout model: responsive, not fixed-canvas.** The file renders as a fixed
  1320×743 "stage" scaled via CSS `transform` to fit the window (a Claude
  Design presentation convention). The production app stays a normal
  responsive fill — the stage-scaling approach isn't adopted.
- **Type scale: reconciled to the exact values above**, decoupled from
  spacing/icon sizing.
- **`#tag` live substring search: added.** Typing `#word` filters live by
  substring across all tags immediately (not gated on picking a suggestion).
  Needs a server-side loose tag-match query param — implemented as
  `tagQuery=` alongside the existing exact `tag=`.
- **Sidebar collapse: full parity.** Collapsing swaps in an alternate
  header — a 3-icon view-segment control (All/Starred/Archive), the search
  box drops to its own row below, a floating circular "+" appears
  bottom-right of the list, and the tag-filter chip only renders in this
  collapsed mode (expanded mode indicates the active tag via highlight in
  the sidebar list itself, no redundant chip).

## Gaps found beyond the original 3 tweaks (now also in scope)

- **Tag delete from the sidebar list.** The file's tag rows have a
  hover-revealed × that removes that tag from every note carrying it. We had
  the store/API wired but no UI trigger anywhere — added.
- **Manual note-color picker.** Click the colored dot in the editor toolbar
  → a popover of the same 5 fixed gradient swatches → pick one to recolor
  the note (persisted). Server needs to accept `colorFrom`/`colorTo` on
  `PATCH /notes/:id`, validated as an exact pair from the fixed 5-preset
  palette (never arbitrary hex).
- **Delete confirmation.** The file confirms before deleting ("Delete
  note? ... This can't be undone.") — we deleted immediately. No server
  change needed; the existing `DELETE /notes/:id` is unchanged, just gated
  behind a client-side confirm step.

## Where we deliberately differ from the file (not gaps — additions kept)

- **Three contextual empty-list messages** ("no notes yet" / "no matches for
  X" / "no notes tagged #Y") vs. the file's one generic "No notes found".
  Kept — this is our own improvement, not a fidelity issue.
- **A "clear search" chip** in the list header. The file has no such chip
  (only a tag-filter chip, and only in collapsed mode). Kept as our own
  addition; harmless alongside the file's tag-chip behaviour.

## Per-note accent gradients — unchanged

Confirmed identical to what we already built — same 5 pairs, same order,
straight from the file's `GRADIENTS` array:

| # | accentFrom | accentTo |
| --- | --- | --- |
| 0 | `#8b5cf6` | `#d946ef` |
| 1 | `#3b82f6` | `#14b8a6` |
| 2 | `#f43f5e` | `#f97316` |
| 3 | `#10b981` | `#84cc16` |
| 4 | `#f59e0b` | `#f97316` |

No re-tuning needed — resolved.
