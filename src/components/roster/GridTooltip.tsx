// [FRONTEND · client component (runs in the browser)]
// What: One small tooltip for the whole roster grid. Pointing at (or tabbing to) any element with a
//       data-tip attribute shows its text at once, just above it.
// Why:  The grid used the browser's own title tooltips, which only appear after a 1–2 second wait
//       that the page cannot shorten. Dev asked for the detail to show faster. One shared tooltip
//       with one listener keeps it cheap: there are about a thousand cells and none gets its own
//       JavaScript.

"use client";

import { useEffect, useState } from "react";

/** What is shown: the text and the point (viewport pixels) it sits above. */
type Tip = { text: string; x: number; y: number; below: boolean };

// The tooltip's maximum width (matches max-w-64 below): used to keep it inside the window.
const HALF_WIDTH = 128;

// Finds the nearest element with a data-tip from the one under the pointer, and places the tip
// centred above it (or below it when there's no room above, e.g. the first rows on a phone).
function tipFor(target: EventTarget | null): Tip | null {
  const el = target instanceof Element ? target.closest<HTMLElement>("[data-tip]") : null;
  const text = el?.dataset.tip;
  if (!el || !text) return null;
  const box = el.getBoundingClientRect();
  const x = Math.min(
    Math.max(box.left + box.width / 2, HALF_WIDTH + 8),
    innerWidth - HALF_WIDTH - 8,
  );
  const below = box.top < 72;
  return { text, x, y: below ? box.bottom + 6 : box.top - 6, below };
}

/** Wraps the grid: shows any cell's data-tip immediately on hover or keyboard focus. */
export function GridTooltip({ children }: { children: React.ReactNode }): React.ReactElement {
  const [tip, setTip] = useState<Tip | null>(null);

  // The tip is fixed to the window, so it would drift away from its cell when the page or the grid
  // scrolls: hide it instead (capture catches the grid's own scrolling too).
  useEffect(() => {
    if (!tip) return;
    const hide = (): void => setTip(null);
    addEventListener("scroll", hide, true);
    return () => removeEventListener("scroll", hide, true);
  }, [tip]);

  // Hovering and focus both bubble up to this one wrapper; leaving the grid hides the tip.
  const show = (event: React.SyntheticEvent): void => setTip(tipFor(event.target));
  const hide = (): void => setTip(null);

  return (
    <div onPointerOver={show} onFocus={show} onPointerLeave={hide} onBlur={hide}>
      {children}
      {tip && (
        <div
          role="tooltip"
          style={{ left: tip.x, top: tip.y }}
          className={`bg-popover text-popover-foreground pointer-events-none fixed z-50 max-w-64 -translate-x-1/2 rounded-md border px-2 py-1 text-xs shadow-md ${tip.below ? "" : "-translate-y-full"}`}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
