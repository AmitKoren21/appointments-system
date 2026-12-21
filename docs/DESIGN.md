# Design system

All styling lives in `client/style.css`. The top of the file holds the **design tokens** (CSS
variables); every rule below uses them, so the whole look changes from one place.

## Tokens

| Group | Variables | Notes |
| --- | --- | --- |
| Brand colors | `--color-primary`, `--color-primary-dark`, `--color-accent`, `--color-accent-hover`, `--color-accent-light`, `--color-accent-soft` | Teal palette. Primary = header and titles, accent = buttons, links, focus |
| Neutrals | `--color-background`, `--color-surface`, `--color-surface-muted`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-border-strong` | Page, cards, table header, text, lines |
| Feedback | `--color-danger*`, `--color-success*` | Messages, status badges, delete/cancel buttons |
| On the header | `--color-on-dark*` | Text and lines on the dark gradient |
| Type | `--font-family` (Heebo), `--font-size-sm/md/lg/xl` | Fields stay at `md` (16px) so iOS doesn't zoom |
| Spacing | `--space-1` … `--space-6` (4, 8, 12, 16, 24, 32 px) | Every margin, padding and gap uses one of these |
| Shape | `--radius-sm/md/lg/full`, `--shadow-card`, `--focus-ring` | |
| Sizes | `--tap-target` (44px), `--page-width`, `--narrow-width` | |

Font: Heebo, from the `@fontsource-variable/heebo` package. Vite copies the font files into
`dist/`, so the app needs no internet connection at the demo.

## Components

| Class | Where | What it looks like |
| --- | --- | --- |
| `header`, `.brand`, `.brand-mark` | Both pages | Dark teal gradient bar; the mark is a small calendar drawn in CSS |
| `header.hero` | Login and booking page | Tall centered header; the first card rises over its bottom edge |
| `nav .tab` | Business screen | Segmented control: one rounded strip, the active tab is white |
| `.card` | Everywhere | White, rounded 16px, soft shadow |
| `button` | | Main action, accent color |
| `button.secondary` | | Light teal, for less important actions |
| `button.danger` | | Red, for delete / cancel |
| `button.small` | Table rows | Compact; `small.danger` is light red until hovered |
| `.table-wrap` + `table` | Lists | Framed, light header, row hover, one line per row (scrolls on a phone) |
| `.badge.scheduled` / `.badge.cancelled` | Appointment status | Green / grey pill |
| `.message.success` / `.error` | Feedback | Colored box with a side stripe |
| `.booking-link` | Business screen | Dashed light-teal bar with the copy button |
| `.success-card` | Booking page | Centered, with a round check mark (`--icon-check`) |

## Rules

- No color outside the tokens: a new color gets a new variable. Spacing and corners use the `--space-*` and `--radius-*` scales.
- RTL: one-side spacing uses logical properties (`margin-inline-start`, `border-inline-start`).
- Phones (`max-width: 600px`): smaller header padding, tabs fill the width, cards get less padding.
