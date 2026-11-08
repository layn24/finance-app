/**
 * Responsive list → grid. On the phone a grouped card with dividers; from tablet width each
 * item becomes its own card in a 2–3 column grid, so wide screens are actually used.
 * Usage: <Card className={LIST_GRID}> … <Link className={cn(rowClasses, LIST_ITEM)}> …
 */
export const LIST_GRID =
  'stagger divide-y overflow-hidden md:grid md:grid-cols-2 md:gap-3 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:shadow-none 2xl:grid-cols-3'

export const LIST_ITEM =
  'md:rounded-[18px] md:border md:bg-card md:shadow-sm motion-safe:md:transition-[transform,box-shadow] motion-safe:md:hover:-translate-y-0.5 md:hover:shadow-md'

/** Cards that are already separate (goals, loans…): 1 → 2 → 3 columns. */
export const CARD_GRID = 'stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3'

/** KPI tiles: 2 per row on the phone, up to 4 on desktop. */
export const KPI_GRID = 'stagger grid grid-cols-2 gap-3 lg:grid-cols-4'

/** Segmented tabs should not stretch across a desktop screen. */
export const TABS_WIDTH = 'md:max-w-md'

/** Pages with a single form or a short detail: centered column (header included). */
export const NARROW_PAGE = 'mx-auto w-full max-w-2xl'
