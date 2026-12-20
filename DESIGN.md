---
name: Finanzas Personales
description: A one-person money app where the month reads like a banknote, painted in Sarchí oxcart enamels.
colors:
  rojo-carreta: "#b42318"
  rojo-carreta-dark-fill: "#c8281e"
  rojo-carreta-ink-dark: "#f26b5e"
  billete-green: "#1c6e41"
  billete-green-ink-dark: "#5bc287"
  naranja: "#f08a1c"
  sarchi-yellow: "#f6c230"
  yellow-wash: "#fbe9c2"
  yellow-wash-dark: "#3a2f1a"
  azul-sarchi: "#1f5fa8"
  azul-sarchi-dark: "#6fa0e0"
  carreta-black: "#1b1414"
  carreta-black-deep: "#0a0808"
  ground: "#f3f4f2"
  paper: "#ffffff"
  oxcart-dust: "#eceae6"
  muted-ink: "#5f5452"
  sidebar-muted: "#c9bfbc"
  hairline: "#dedad5"
  field-stroke: "#d4cfc9"
  night-ground: "#120e0e"
  night-card: "#1e1918"
  night-secondary: "#2a2322"
  night-ink: "#f3eeec"
  night-muted-ink: "#b9adaa"
  night-hairline: "#3a3130"
  night-field-stroke: "#4a403e"
typography:
  display:
    fontFamily: "Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 13vw, 3.75rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Atkinson Hyperlegible Next Variable, Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Atkinson Hyperlegible Next Variable, Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
  nav-label:
    fontFamily: "Atkinson Hyperlegible Next Variable, Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  chip: "5px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  card: "18px"
  control: "20px"
  billete: "20px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  card: "20px"
  xl: "24px"
  gutter-desktop: "32px"
  nav-clearance: "112px"
components:
  button-primary:
    backgroundColor: "{colors.rojo-carreta}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.carreta-black}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.yellow-wash}"
    textColor: "{colors.carreta-black}"
  button-link:
    textColor: "{colors.rojo-carreta}"
    height: "44px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.carreta-black}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "44px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.carreta-black}"
    rounded: "{rounded.card}"
    padding: "20px"
  billete-ok:
    backgroundColor: "{colors.billete-green}"
    textColor: "{colors.paper}"
    rounded: "{rounded.billete}"
    padding: "20px"
  billete-tight:
    backgroundColor: "{colors.naranja}"
    textColor: "{colors.carreta-black}"
    rounded: "{rounded.billete}"
    padding: "20px"
  billete-over:
    backgroundColor: "{colors.rojo-carreta}"
    textColor: "{colors.paper}"
    rounded: "{rounded.billete}"
    padding: "20px"
  category-strip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.carreta-black}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
    height: "64px"
  review-band:
    backgroundColor: "{colors.carreta-black}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
    height: "56px"
  bottom-nav:
    backgroundColor: "{colors.carreta-black}"
    textColor: "{colors.paper}"
    typography: "{typography.nav-label}"
  bottom-nav-active-pill:
    backgroundColor: "{colors.sarchi-yellow}"
    textColor: "{colors.carreta-black}"
    rounded: "{rounded.full}"
    size: "48px 28px"
  fab-new:
    backgroundColor: "{colors.rojo-carreta}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    size: "60px"
  currency-toggle-active:
    backgroundColor: "{colors.carreta-black}"
    textColor: "{colors.ground}"
    rounded: "{rounded.full}"
    height: "44px"
---

# Design System: Finanzas Personales

## Overview

**Creative North Star: "Billete de Sarchí"**

The month reads like a banknote. What is left to spend is the denomination: a huge numeral on a flat enamel field whose pigment says how the month is going. Each budget category is a strip in its own color. The palette comes from the oxcarts painted in Sarchí: carreta black, rojo carreta, billete green, naranja and Sarchí yellow, set on a cool neutral ground. A single hand-painted wavy filete is the only ornament, and it appears only on the billete. The world turns down the usual finance-app look of white cards, one accent and a donut chart.

Density is calm and one-handed. On the phone, Inicio answers "¿cuánto me queda?" in one glance (field color plus badge text), then shows what Gmail has waiting, then which category is over. Everything is flat enamel: no gradients, no glass, no glow. The billete sets all money in Bricolage Grotesque with tabular figures. All running text is Atkinson Hyperlegible Next, chosen for legibility outdoors. Light and dark mode carry equal weight. Dark mode keeps the same pigments on a near-black ground.

The system is closed. Every color has a job, and red is the loudest job of all. If a new surface needs a color that is not listed here, it is reusing an existing role or it is wrong.

**Key Characteristics:**
- The billete is the signature: a flat field in green, naranja or rojo carreta, always with an icon plus text badge.
- Carreta black frames the shell (bottom nav, desktop sidebar, Por revisar band). Sarchí yellow marks what is current or counted on black.
- Rojo carreta means "live": the (+), primary actions, selection, focus, and "Te pasaste".
- Categories keep their own database colors, shown as a 14 px chip and a bar, never as a side stripe.
- Tabular figures everywhere money or counts appear. Spending is ink with a true minus sign (U+2212).
- One authored motion moment (the billete counts from the value you last saw), supported by direction-aware screen transitions.

## Colors

A closed oxcart-enamel palette on a cool neutral ground: one black, one red, three state pigments, one yellow and one chart blue. Categories add their own colors from the database.

### Primary
- **Rojo Carreta** (`rojo-carreta`): every live and destructive state. Used for the raised (+), primary buttons, the selected/focus ring, the caret, text selection, links, the "Te pasaste" text and over-budget bars, and the over billete field. In dark mode, fills use `rojo-carreta-dark-fill` with white text, while red *text*, links and the focus ring use `rojo-carreta-ink-dark` (the `--primary-ink` token), because the fill red fails AA as text on the dark ground.

### Secondary
- **Billete Green** (`billete-green`): the month is on track. Used for the ok billete field, income amounts (with "+"), "Vas bien" badges and ok budget bars. In dark mode, income text uses `billete-green-ink-dark` for AA; the billete field itself stays `billete-green`.
- **Naranja** (`naranja`): reserved for the "Vas justo" billete and the "Cerca del límite" budget bar. Text on naranja is carreta black, never white. Naranja is never used for spending amounts or general warnings.

### Tertiary
- **Sarchí Yellow** (`sarchi-yellow`): what is current or counted, on black. Used for the filete, the active bottom-nav pill, the active sidebar icon, the Por revisar count disc and its "Revisar" link, the billete's "today" tick, and the focus outline on black surfaces. `yellow-wash` (dark: `yellow-wash-dark`) is its pale form, used as the hover fill for ghost and outline buttons.
- **Azul Sarchí** (`azul-sarchi`, dark `azul-sarchi-dark`): the budget series in charts only. It pairs with carreta ink for the spending series.

### Warnings
- **Amber warning** (`--warning-*` tokens in `src/index.css`, Tailwind `warning-*`): non-budget warnings only — overdue loans, offline, missing account or category in Por revisar, "Nunca" bloquear, Gmail setup. `warning-ink` for text on the page; `warning-surface` + `warning-surface-foreground` + `warning-border` for a boxed notice (always with an icon); `warning-muted` + `warning-muted-foreground` for a small label. Light and dark values are Tailwind amber (AA verified). Never naranja, which stays reserved for "Vas justo".

### Neutral
- **Carreta Black** (`carreta-black`): the ink of the whole app. Used for body text, expense amounts, the chart spending series, and the shell (bottom nav, sidebar, Por revisar band, no-budget billete). In dark mode the shell goes one step deeper (`carreta-black-deep`) so it still reads as a frame against `night-ground`.
- **Cool Ground** (`ground`): the page background. **Paper** (`paper`): cards, strips, inputs, popovers.
- **Oxcart Dust** (`oxcart-dust`): secondary and muted fills: bar tracks, the currency toggle track, row hover.
- **Muted Ink** (`muted-ink`): secondary text, meta lines, column labels like "Quedan". `sidebar-muted` is the same role on black.
- **Hairline** (`hairline`) and **Field Stroke** (`field-stroke`): card and divider borders, and input borders.
- **Night set** (`night-ground`, `night-card`, `night-secondary`, `night-ink`, `night-muted-ink`, `night-hairline`, `night-field-stroke`): the same roles in dark mode.
- **Category colors** come from the database and are never tokens. They appear as the 14 px chip, the strip or budget bar fill (unless that category is over budget), and the transaction avatar.

### Named Rules
**The Live Red Rule.** Rojo carreta marks only things that are live or destructive: the (+), primary actions, selection, focus, and being over budget. Decorative icons are neutral (muted ink or the category's own color), never red.

**The Ink Spending Rule.** Expense amounts are carreta ink with a typographic minus (−, U+2212), not red and not naranja. Income is billete green with "+". Red is saved for "Te pasaste".

**The Never Color Alone Rule.** Every state pairs a lucide icon with Spanish text: CircleCheck "Vas bien", TriangleAlert "Vas justo" / "Cerca del límite", OctagonAlert "Te pasaste". A colored field or bar is never the only signal.

**The Two Inks Rule.** Each red role has two tokens: the fill (`--primary`) and the ink (`--primary-ink`). Text, links, rings and carets always use the ink, so that AA holds in both modes.

## Typography

**Display Font:** Bricolage Grotesque Variable (with ui-sans-serif, system-ui)
**Body Font:** Atkinson Hyperlegible Next Variable (with Bricolage Grotesque Variable, then ui-sans-serif, system-ui)

**Character:** Bricolage brings a slightly wonky, hand-cut grotesque voice to numerals and titles, close to the painted oxcart. Atkinson keeps every sentence readable in sunlight. Both are self-hosted woff2 variable fonts (latin + latin-ext). Bricolage sits second in the text stack on purpose: Atkinson has no ₡ (U+20A1), so the colón sign falls back to Bricolage inside running text.

### Hierarchy
- **Display** (800, clamp(2.75rem, 13vw, 3.75rem), line-height 1, -0.03em, tabular): the billete numeral only. This is the denomination.
- **Headline** (800, 1.75rem, rising to 1.875rem at ≥ 1024 px, -0.015em, balanced wrap): page titles in the PageHeader, for example the month name on Inicio.
- **Title** (700, 1.0625rem; section headings 1.125rem): card titles ("Últimos movimientos") and section headings ("Presupuestos"). All h1 to h3 use Bricolage.
- **Body** (400 to 600, 1rem): running text, row titles, strip names (600). The billete's sentence lines are 15 to 16 px bold or semibold.
- **Label** (600, 0.875rem): legends, meta lines, badges ("Vas bien" at 700), column labels. Bottom-nav labels are 12 px, 500, rising to 600 when active.

### Named Rules
**The Tabular Money Rule.** Every amount, percentage and count uses tabular figures (the `tabular` utility in running text, `numeral` for display figures), so columns of money align.

**The Banknote Sign Rule.** On the billete, the currency sign is raised and set smaller before the figure (0.74em, raised 0.24em, weight 500). A heavier weight merges the ₡ strokes into a ¢, so the sign stays at medium weight.

**The Honest Figure Rule.** Whole colones drop ",00"; céntimos appear only when they exist. USD always keeps cents. Headline figures (the billete) truncate toward zero, so they never show more than there is. Negatives always use U+2212, never a hyphen.

## Layout

Mobile-first for 360 to 412 px. On the phone the page is one column with a 16 px gutter (24 px from 768 px, 32 px from 1024 px). Each page starts with a PageHeader: the title on the left, actions on the right (for example the ₡/$ segmented toggle), 44 px tall. Content stacks with 12 to 16 px gaps. The bottom of the page keeps 112 px of clearance so the fixed bottom nav and raised (+) never cover content, and scroll padding keeps focused fields above it. The bottom nav hides while a field has typing focus.

From 1024 px the bottom nav is replaced by a 256 px carreta-black sidebar, and Inicio splits into two columns: the billete, Por revisar band and strips on the left, recent movements, savings and accounts on the right. Content is capped at 1280 px. Single-form pages center in a 672 px column with their header. Lists are one grouped card with dividers on the phone. From 768 px each item becomes its own card in a 2-column grid (3 columns from 1536 px). KPI tiles run 2 per row on the phone and 4 on desktop.

Touch targets are at least 44 px everywhere: buttons, inputs, nav items, toggles, links inside the billete.

## Elevation & Depth

The system is flat enamel. Depth comes from pigment and tonal layering (paper on cool ground, carreta black framing the shell), not from light. Cards, buttons and inputs carry only Tailwind's faint `shadow-sm` to lift them off the ground. The billete, strips and Por revisar band have no shadow at all. There are two exceptions. The raised (+) uses one soft drop shadow plus a 6 px ring in the ground color, which cuts it out of the nav. Desktop list cards lift 2 px with a medium shadow on hover. In dark mode, black shell surfaces get a 10 % white hairline instead of a shadow.

### Shadow Vocabulary
- **Resting lift** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): cards, outline/primary buttons, inputs.
- **Raised (+)** (`box-shadow: 0 8px 18px -6px rgb(27 20 20 / 0.55)`, plus a 6 px ground-colored ring): only the bottom-nav new-movement button.
- **Hover lift** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`, with translateY(-2px)): desktop list-item cards on hover only.

### Named Rules
**The Flat Enamel Rule.** Fields are painted, not lit: no gradients, no glass or backdrop blur, no glow, no hard offset shadows. A surface separates by pigment or by being paper on ground.

## Shapes

Generous, banknote-like corners. The billete has 20 px corners, cards 18 px, category strips and the Por revisar band 16 px. Buttons, inputs and nav items use the control radius (20 px, from `--radius` + 4 px). At 44 px tall this reads as a soft, almost-pill shape. Badges, the currency toggle, the active nav pill, the (+) and progress bars are full pills. The category chip is a 14 px square with 5 px corners: a painted swatch, not a dot. Borders are hairlines, used only on cards and inputs, and the color-bearing elements (billete, strips, chips) have none. Color never runs along one edge of a container.

## Components

### Buttons
Confident and quiet: one red action per view, everything else neutral.
- **Shape:** control radius (20 px), at least 44 px tall (48 px for `lg`), 44 px square for icon buttons.
- **Primary:** rojo carreta fill with white text, 14 px weight 500, padding 8 px 16 px. Hover shows the fill at 90 %. Press scales to 0.97 (motion-safe).
- **Focus:** 2 px outline in the red ink with a 2 px offset. On carreta black surfaces the outline switches to Sarchí yellow.
- **Outline:** paper with a hairline border and resting lift. Hover fills with the yellow wash.
- **Ghost:** no fill. Hover fills with the yellow wash.
- **Link:** red ink text, underline on hover. Used for "Ver todos" and "Ver metas".
- **Destructive:** same red family as primary. In dark mode it uses the lighter ink with dark text.

### Chips
- **Category chip:** a 14 px swatch with 5 px corners in the category's own color, placed before the category name. This is how category color enters a row.
- **State badge (billete):** a full pill in 20 % black over the field, 14 px bold, icon plus text, top right.
- **State badge (budgets):** inline icon plus "Vas bien · 42 %" text in the state's ink (green ink, carreta ink for "Cerca del límite", red ink for "Te pasaste").

### Cards / Containers
- **Corner Style:** 18 px.
- **Background:** paper (night-card in dark).
- **Shadow Strategy:** resting lift (see Elevation & Depth).
- **Border:** hairline.
- **Internal Padding:** 20 px. Header and list rows are divided by hairlines, and list rows are at least 56 px tall.

### Inputs / Fields
- **Style:** paper fill, field-stroke border, control radius, at least 44 px tall, 16 px text (so mobile browsers do not zoom), resting lift. The caret is red ink.
- **Focus:** 2 px red-ink outline with a 2 px offset.
- **Error / Disabled:** `aria-invalid` turns the border to destructive red. Disabled fields drop to 50 % opacity.

### Navigation
- **Bottom nav (< 1024 px):** fixed carreta-black bar with safe-area padding, four tabs and a raised (+) in the center. Tabs are at least 56 px tall with a 20 px icon over a 12 px label. Inactive tabs are sidebar-muted. The active tab is white, and its icon sits on a 48 × 28 px Sarchí-yellow pill that scales in from 0.9. The (+) is a 60 px rojo carreta disc lifted 28 px above the bar, cut out by a ground-colored ring, with `aria-label="Nuevo movimiento"`.
- **Sidebar (≥ 1024 px):** 256 px carreta black. It holds the wordmark ("Finanzas", Bricolage 800) beside a yellow tile with a wallet glyph, a full-width red "Nuevo movimiento" button, then 44 px nav rows. The active row gets a 10 % white fill and a Sarchí-yellow icon.
- **Currency toggle:** a segmented ₡ / $ control on an oxcart-dust pill. The active segment is a carreta-black pill with ground-colored text.

### Billete (signature)
The month as a banknote. It is a 20 px-corner field painted by state: green when on track, naranja when tight, rojo carreta when over. Contents, top to bottom:
- A badge at the top right.
- The sentence that opens the figure ("Te quedan" or "Te pasaste por", 15 px bold).
- The display numeral, with the banknote sign rule applied.
- "de ₡X este mes".
- The filete.
- A 10 px spent bar on a 20 % black track, with the fill in white (carreta black on naranja) and a yellow "today" tick at the share of the month already gone.
- A tabular legend: "Gastado ₡X · N %" and "Día N de M".

State logic: **over** when spent > limit. **Tight** when 80 % or more is used, or spending runs more than 10 % ahead of the month's pace. **Ok** otherwise. Integer math only. With no budget in that currency, the billete is painted carreta black and shows the month's balance with a yellow "Definir presupuesto" link.

### Filete
The billete's only ornament. It is an uneven thick-thin brush wave (four beats of different length and height, each swelling on the up-stroke and thinning to a hairline), with a painted dot in every other trough. It tiles between two curl terminals and is never stretched. Sarchí yellow, or carreta black on naranja.

### Category Strip
A budget as a strip: a paper container (16 px corners, at least 64 px tall, padding 12 px 16 px). It holds the category chip, the name (600), the remaining amount (700, tabular) at the right, and a 6 px bar in the category's color below. Over-budget strips sort first, switch the bar to rojo carreta and show OctagonAlert with "Te pasaste ₡X" in red ink. The amount wraps under the name on narrow screens instead of truncating it.

### Por revisar Band
Gmail imports waiting: a carreta-black band (16 px corners, at least 56 px tall). It has a 32 px Sarchí-yellow count disc in the display face, the title plus a muted "Llegaron desde Gmail", and a yellow "Revisar ›" at the right. It is hidden when the count is zero.

### Motion
The focal moment: after a new movement, the billete numeral counts from the value last seen on Inicio to the new value (900 ms, exponential ease-out, integer steps). The last-seen values live in memory only and are cleared on lock and sign-out, never written to disk (SEGURIDAD §3).

Supporting motion, added at the user's request (2026-11-08) so navigation has a sense of place:
- **Screens enter from where they belong** (`app/routeDirection.ts`, `.route-enter` in `index.css`). On phone, bottom tabs slide in their order (to a tab on the right: from the right; back: from the left), sub-pages push in from the right and pop back from the left (28 px, 340 ms, `cubic-bezier(0.16, 1, 0.3, 1)`); unrelated screens at the same level rise 10 px and fade (300 ms). At ≥ 1024 px every screen only rises (280 ms): the side nav implies no left/right.
- **Lists appear once as lists**: `.stagger` children rise 6 px, 35 ms apart, capped at 210 ms (movement lists, budget strips, the category grid, Inicio's right column).
- **Bars fill**: budget, goal, billete and strip bars grow from 0 on first sight, or from their last-seen width after a change (700 ms ease-out).
- **State colors cross-fade**: the billete field changes pigment over 500 ms (state or ₡/$ switch). Dialogs open with a 220 ms rise-and-scale. Presses scale to 0.97–0.985. Routine state changes run at 150 to 300 ms.

Entrances use `animation-fill-mode: backwards`, never `both`: a transform left on the screen wrapper would break `position: fixed`/`sticky` inside it. Reduced motion removes all movement: screens cross-fade in 150 ms, values and bars land directly, color changes stay.

## Do's and Don'ts

### Do:
- **Do** paint state on the billete field (billete green / naranja / rojo carreta) and always pair it with the icon-plus-text badge ("Vas bien", "Vas justo", "Te pasaste").
- **Do** use the one state vocabulary everywhere: "Vas bien / Cerca del límite / Te pasaste" for categories (80 % threshold), and the billete's pace-based "Vas bien / Vas justo / Te pasaste".
- **Do** show category color as the 14 px chip (5 px corners) plus a category-colored bar.
- **Do** use `--primary-ink` (not `--primary`) for any red text, link, ring or caret, so dark mode stays AA (fill #c8281e with white text, ink #f26b5e).
- **Do** format money with `formatMoney` / `formatMoneyHeadline`: whole colones without ",00", USD with cents, headlines truncated toward zero, negatives with U+2212, tabular figures.
- **Do** keep every touch target at 44 px or more and every text pair at WCAG AA or better, in both modes.
- **Do** self-host every font and asset; the CSP allows only self for scripts and styles.
- **Do** respect `prefers-reduced-motion`: no movement; screens cross-fade in 150 ms; values and bars land directly.

### Don't:
- **Don't** put category color on a colored side stripe or border-left accent; use the chip and the bar.
- **Don't** use rojo carreta for decoration or decorative icons; it means live, selected, focused, destructive or over budget.
- **Don't** use naranja anywhere except the "Vas justo" billete and the "Cerca del límite" bar, and don't color expense amounts red or orange.
- **Don't** signal a state by color alone.
- **Don't** use gradients, glass, backdrop blur, glow or hard offset shadows.
- **Don't** repeat the filete outside the billete (the app icon is a billete, so it carries one too).
- **Don't** add entrance motion outside the route wrapper and `.stagger` lists (no scroll reveals, hover lifts or per-card choreography), and don't persist last-seen figures beyond memory.
- **Don't** load fonts, icons or styles from a CDN.
- **Don't** turn the billete's opening sentence ("Te quedan") into a general eyebrow or kicker label for other surfaces.
