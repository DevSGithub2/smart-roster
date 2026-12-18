// [FRONTEND · client component (runs in the browser)]
// What: A dropdown you can either scroll and pick from, or type into to filter. Used wherever a
//       list can be long (32 employees, 20 brands): the roster view picker, the Manage forms and
//       the roster cell editor.
// Why:  A plain dropdown with 32 names is slow to scan. Typing "pri" jumps straight to Priya.
//       It keeps a hidden input with the chosen value, so it works inside a normal <form> (the
//       server action still reads it from FormData) and needs no extra library.

"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { cn } from "cn";

export type SearchOption = { value: string; label: string };

type Props = {
  options: SearchOption[];
  /** The chosen value ("" = nothing chosen). */
  value: string;
  onChange: (value: string) => void;
  /** Spoken name of the control for screen readers and tests. */
  ariaLabel: string;
  /** Text shown while nothing is chosen. */
  placeholder?: string;
  /** Form field name: adds a hidden input so a surrounding <form> submits the value. */
  name?: string;
  id?: string;
  required?: boolean;
  className?: string;
};

export function SearchSelect({
  options,
  value,
  onChange,
  ariaLabel,
  placeholder = "Choose…",
  name,
  id,
  required,
  className,
}: Props): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The row highlighted by the arrow keys.
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const listId = useId();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const chosen = options.find((o) => o.value === value);

  // Close when the person clicks anywhere outside the dropdown.
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent): void => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  // Opening focuses the search box so the person can type straight away.
  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  const openList = (): void => {
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pick = (next: string): void => {
    onChange(next);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const row = shown[active];
      if (row) pick(row.value);
    }
  };

  return (
    <div ref={root} className={cn("relative", className)} onKeyDown={open ? onKeyDown : undefined}>
      {name && <input type="hidden" name={name} value={value} required={required} />}
      <button
        type="button"
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        onClick={() => (open ? setOpen(false) : openList())}
        className="border-input bg-background focus-visible:ring-ring/50 flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-2.5 text-left text-sm outline-none focus-visible:ring-3"
      >
        <span className={cn("truncate", !chosen && "text-muted-foreground")}>
          {chosen ? chosen.label : placeholder}
        </span>
        <ChevronDownIcon className="text-muted-foreground size-4 shrink-0" />
      </button>
      {open && (
        <div className="bg-popover text-popover-foreground ring-foreground/10 absolute top-full left-0 z-50 mt-1 w-full min-w-48 rounded-lg shadow-md ring-1">
          <div className="border-b p-1.5">
            <div className="relative">
              <SearchIcon className="text-muted-foreground pointer-events-none absolute top-2 left-2 size-4" />
              <input
                ref={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Type to search…"
                aria-label={`Search ${ariaLabel}`}
                className="bg-background focus-visible:ring-ring/50 h-8 w-full rounded-md border pr-2 pl-8 text-sm outline-none focus-visible:ring-2"
              />
            </div>
          </div>
          <ul id={listId} role="listbox" aria-label={ariaLabel} className="max-h-60 overflow-y-auto p-1">
            {shown.length === 0 && (
              <li className="text-muted-foreground px-2 py-2 text-sm">Nothing matches “{query}”.</li>
            )}
            {shown.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o.value)}
                className={cn(
                  "flex cursor-default items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm",
                  i === active && "bg-accent text-accent-foreground",
                )}
              >
                <span className="truncate">{o.label}</span>
                {o.value === value && <CheckIcon className="size-4 shrink-0" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
