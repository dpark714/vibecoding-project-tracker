# Vibecoding Project Tracker — Design

**Status:** Hackathon starter design doc · fill in the **`<TODO>`** sections before you tag `design-done`.

**Why this file exists.** This tracker is your tool. It should look like *your* tool — not a generic Kanban with default Tailwind blue. Twenty minutes of design decisions here will be visible on every screen for as long as you use this tracker.

**Who owns this.** You. Fill it in right after (or alongside) the PRD review in M2. Before you start M4 (`data-model`), this file should be filled in and the colors should already be in `tailwind.config.js`.

---

## 1. Mood / vibe

One sentence that captures the feeling the tracker should leave you with.

Calm, focused and quietly fast — like a clean desk at 11pm where the only thing that stands out is the next task.

Two or three references that capture the vibe (links to dribbble shots, screenshots of apps you admire, Pinterest boards — anything visual):

- Linear([https://linear.app/](https://linear.app/)) — quiet greys, one confident accent color, dense but never cramped.
- Things 3 ([https://culturedcode.com/things/](https://culturedcode.com/things/)) - generous whitespace, soft cards, friendly empty states.
- Vercel dashboard ([https://vercel.com/dpark714s-projectscrisp](https://vercel.com/dpark714s-projects)) - typography, 1px borders instead of heavy shadows.
Anti-references — what we are explicitly **not** trying to look like:

- Jira / classic Trello: busy toolbars, saturated blue everywhere, heavy drop shadows, rainbow labels on every card.

## 2. Color palette

These are the colors the build milestones will reference. Once chosen, paste the hex values into `tailwind.config.js` so you and your AI teammates can use Tailwind utility classes (e.g. `bg-brand-primary`, `border-due-warning`).

### Brand

| Token | Hex | Where it shows up |
|---|---|---|
| `brand-primary` | #4A42DB | Header, "+" button, focus rings |
| `brand-accent` |	#0F766E | Highlights, hover states, links |
| `surface-page` | #F7F7F8 | Page background |
| `surface-card` | #FFFFFF| Card background |
| `text-primary` | #18181B | Body text |
| `text-muted` |#6B6B76 | Captions, dates, counts |

### Task type (M6 `tag-style`)

| Token | Hex | When used |
|---|---|---|
| `type-feature` | #0091FF | Cards tagged `feature` (accent stripe + icon) |
| `type-bug` | #E5484D | Cards tagged `bug` (accent stripe + icon) |

### Due-date states (M8 `due-tint`)

| Token | Hex | When used |
|---|---|---|
| `due-safe` | 	#30A46C| More than 2 days out |
| `due-warning` | 	#F5A524 | Less than 24 hours |
| `due-overdue` | #CE2C31 | Past due |
| `due-neutral` | 	#A1A1AA | Done (overrides date) |

## 3. Typography

| Role | Font | Why |
|---|---|---|
| Heading | Geist (semibold) | (semibold)	Geometric and slightly tight, so headings feel modern without shouting. |
| Body | Inter| Extremely readable at 12–14 px, which is where almost all board text lives. |
| Monospace (tags, badges, code) | Geist Mono | 	Pairs with the heading font and makes tags and IDs feel like a developer tool. |

Suggested sizes (override only if the design demands it):

- Page title: 24 px / semibold
- Section header: 16 px / semibold uppercase
- Card title: 14 px / medium
- Body: 14 px / regular
- Caption: 12 px / regular muted

## 4. Component principles

One short sentence per element. These set the tone for the build phase. The modal and the anchor board should both feel like they came from this doc, whichever AI teammate generated them.

- **Cards:** White on a light-grey page, 1px zinc-200 border, rounded-lg, no shadow except a soft shadow-sm on hover.
- **Buttons:** Solid brand-primary fill with white text for the main action, ghost (text + hover background) for everything else; rounded-md, no gradients.
- **Modal:** Centered, max-w-md, white with rounded-xl, zinc-900 backdrop at 40% opacity, closes on Esc and backdrop click.
- **Empty states:** Dashed 1px border, muted text, one encouraging line — never sad, never an illustration.
- **Drag affordance (if used):** Cards drag between columns; the dragged card lifts with shadow-md and slight tilt, and the target column gets a brand-primary 2px dashed outline. A status dropdown in the modal is the keyboard-accessible fallback.

## 5. Voice / microcopy

Three lines of microcopy that capture the tone of the product. Keep it short — these are the words a stressed user reads at 11pm.

| Where | Text |
|---|---|
| "+" button label |+ Task  |
| Empty column placeholder | Nothing here yet — drop a card in. |
| Toast after "Copy as Prompt Context" | Copied. Paste it into your AI teammate. |
| Confirm-delete message |	Delete this task? This can't be undone. |
| Handoff toast (M7 `task-owner`) | Handed off to {name}. They've got it. |

## 6. Logo / wordmark

The tracker probably doesn't need a logo, but it does need a name and a wordmark style.

- **Product name:** grabIT (match PRD §11 project identity)
- **Wordmark style:** Just the name in Geist semibold, text-primary, with a small brand-accent dot after it ("grabIT"). No icon.

## 7. Out of scope (this hackathon)

To keep design tight, the following are explicitly not part of `design-done`:

- ~~A dark mode toggle. Pick one mode and ship it.~~ Added in M12 secret-sauce (see §8).
- ~~Multiple themes. One brand, applied consistently.~~ Added in M12 secret-sauce (see §8).
- Animations beyond a 200 ms fade on toast notifications.
- A custom icon set. Use [Lucide icons](https://lucide.dev) via Tailwind classes if you need any.

## 8. Themes (M12 secret-sauce)

Three themes, switched from the sidebar and saved in the browser. The §2 palette above is **Calm**, the default. Task-type and due-state colors stay the same in every theme; only surfaces, text, borders and the brand pair change.

| Token | Calm | Sunny (lively light) | Night Owl (dark) |
|---|---|---|---|
| `brand-primary` | #4A42DB | #FF4F7B | #8C84FF |
| `brand-accent` | #0F766E | #00A39B | #F2B544 |
| `surface-page` | #F7F7F8 | #F4F8FF | #0D1424 |
| `surface-card` | #FFFFFF | #FFFFFF | #152036 |
| `text-primary` | #18181B | #1B2559 | #E8ECF5 |
| `text-muted` | #6B6B76 | #5B6690 | #8C98B3 |

- **Sunny:** an airy blue page with a bubblegum-pink primary, plus a smiling sun in the sidebar.
- **Night Owl:** deep navy with a lamp-amber accent, plus an owl still working at its laptop in the sidebar.
- The values live as CSS variables in `src/index.css`; `tailwind.config.js` maps the tokens to them.

---

*DESIGN.md version: hackathon-starter v1*
