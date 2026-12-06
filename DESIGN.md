# StudyFlow design system — dark-first technical

Direction: a focus tool, not a toy. Near-black neutral surfaces, one teal accent, flat fills, hairline borders. Dark is the default theme; light is supported. Source of truth for values: `sf-theme.css` (CSS variables `--sf-*`). Pages use the variable names, never raw hex.

Note: this pass changed colors only. Layout, sizes, spacing, radius and fonts (Cairo) are unchanged.

## Color

| Token | Dark | Light | Role |
|---|---|---|---|
| `--sf-bg` | #09090b | #fafafa | page background |
| `--sf-surface` | #111113 | #ffffff | cards, panels |
| `--sf-surface-2` | #151518 | #f6f6f7 | inputs, chips |
| `--sf-surface-3` | #1a1a1e | #f0f0f2 | hover, tracks, kbd |
| `--sf-border` | white 8% | #e4e4e7 | default hairline |
| `--sf-border-2` | white 14% | #d4d4d8 | emphasized border |
| `--sf-text` | #ededef | #18181b | primary text |
| `--sf-text-2` | #c4c4cb | #3f3f46 | secondary text |
| `--sf-muted` | #8e8e99 | #62626c | captions, placeholders |
| `--sf-accent` | #2dd4bf | #0f766e | primary buttons, active states, charts |
| `--sf-accent-2` | #14b8a6 | #115e59 | accent hover |
| `--sf-accent-text` | #5eead4 | #0f766e | links and accent text |
| `--sf-accent-soft` | teal 12% | teal 10% | active nav bg, soft fills |
| `--sf-ring` | teal 50% | teal 40% | focus ring |
| `--sf-ok` / `--sf-warn` / `--sf-bad` | #4ade80 / #f0b060 / #f87171 | #17945f / #b4741a / #cf3f4a | status only |

Rules: one accent. `--sf-grad` is now a solid alias of the accent (name kept so existing rules still work). No gradients, no glow, no glass. Text on a dark-mode teal fill is ink `#04110f`, not white; in light mode it is white on #0f766e.

## Typography

Cairo (Arabic + Latin), weights 400/500/600/700/800. Unchanged in this pass.

## Shape and depth

Hairline 1px borders carry the structure. Shadows are one subtle `--sf-shadow` (light) or none (dark). No colored shadows.

## Components

- Primary button: solid accent, ink text in dark, hover to `--sf-accent-2`, no shadow.
- Active nav item / chip / preset: accent fill or `--sf-accent-soft` with a 1px accent inset.
- Cards and panels: `--sf-surface` + `--sf-border`, flat.
- Hero banner: flat surface with hairline border; the orb is a solid accent disc with a soft ring.
- Charts: accent at 55% for bars, solid accent for today; green/amber/red only for status.

## Icons and imagery

Unchanged. `assets/` icons and `og-1200x630.png` still use the old navy/lavender look; regenerate them with `npm run assets` after updating `tools/make-assets.mjs` if you want them to match.
