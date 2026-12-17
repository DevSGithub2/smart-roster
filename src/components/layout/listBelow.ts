// [FRONTEND · helper]
// What: How our dropdown lists open: below their box, left edges lined up, at least as wide as
//       the box, with padding round the items and a capped height (long lists scroll).
// Why:  The roster view picker and the filters on the Manage pages look and behave the same. The
//       shadcn default ("item-aligned") drew the list on top of its box, a few pixels off.

/** Spread onto <SelectContent {...LIST_BELOW}>. */
export const LIST_BELOW = {
  position: "popper",
  align: "start",
  // The padding goes on the inner viewport (already exactly the box's width), so the list doesn't
  // stick out past the box's right edge. It closes at once, without a fade-out: picking an option
  // may change page, and Next.js keeps the old page (with its just-closed list) hidden for the
  // Back button. With a fade-out, pressing Back would replay it and flash the old list.
  className:
    "max-h-[min(20rem,var(--radix-select-content-available-height))] [&_[data-radix-select-viewport]]:p-1 data-closed:animate-none",
} as const;
