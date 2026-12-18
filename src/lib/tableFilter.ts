// [SHARED HELPER]
// What: The logic of the search box and filter dropdowns above the Manage tables: which choices
//       each dropdown offers, and which rows stay visible for the words typed and choices picked.
// Why:  Long tables (36 coverage rules, 67 assignments) are easier to work with when the manager
//       can show one brand, pod or employee at a time. Pure functions, so they are easy to test;
//       the server builds the choices and the browser does the filtering, with no page reload.

/** How one filter reads a row: its value(s), and the text shown for a value. */
export type FilterSpec<R> = {
  /** What is filtered, e.g. "pod": the dropdown is read out as "Filter by pod". */
  name: string;
  /** The "show everything" choice, e.g. "All pods". */
  all: string;
  /** The row's value(s), e.g. its pod id. A process run by several brands has several. */
  of: (row: R) => string | string[] | null;
  /** The text shown for a value, e.g. the pod's name. */
  label: (value: string) => string;
  /** Sort the choices by their text (default), or by value (months: "2027-01" before "2027-02"). */
  order?: "label" | "value";
};

/** One dropdown, ready for the browser: no functions, only its choices. */
export type TableFilter = {
  name: string;
  all: string;
  options: { value: string; label: string }[];
};

/** The choice that shows every row. */
export const ALL = "__all";

/**
 * Builds each dropdown's choices from the rows themselves, so every choice shows at least one row,
 * and each row's values per filter (values[row][filter]).
 */
export function buildFilters<R>(
  rows: R[],
  specs: FilterSpec<R>[],
): { filters: TableFilter[]; values: string[][][] } {
  // Each row's values for each filter, with empty values and repeats removed.
  const values = rows.map((row) =>
    specs.map((spec) => [...new Set([spec.of(row) ?? []].flat())].filter(Boolean)),
  );
  const filters = specs.map((spec, i) => {
    const seen = new Set(values.flatMap((v) => v[i]));
    const options = [...seen].map((value) => ({ value, label: spec.label(value) }));
    options.sort((a, b) =>
      spec.order === "value" ? a.value.localeCompare(b.value) : a.label.localeCompare(b.label),
    );
    return { name: spec.name, all: spec.all, options };
  });
  return { filters, values };
}

/**
 * The choice each dropdown really applies: a picked value that is no longer offered (its last row
 * was removed) falls back to "all", so the table never shows empty for a stale choice.
 */
export function activeChoices(filters: TableFilter[], picked: Record<string, string>): string[] {
  return filters.map((f) => {
    const value = picked[f.name];
    return value && f.options.some((o) => o.value === value) ? value : ALL;
  });
}

/** True when a row matches every dropdown (each one "all", or one of the row's values). */
export function rowMatches(rowValues: string[][], active: string[]): boolean {
  return active.every((choice, i) => choice === ALL || (rowValues[i] ?? []).includes(choice));
}

/**
 * True when every word typed appears somewhere in the row's text, ignoring case and accents, in any
 * order ("inkwell cs" finds "Inkwell Books · CS"). An empty search matches every row.
 */
export function matchesSearch(rowText: string, query: string): boolean {
  const fold = (text: string): string =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const haystack = fold(rowText);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
