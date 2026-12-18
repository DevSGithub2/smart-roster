// [TEST · unit (Vitest)]
// What: Checks the search box and filter dropdowns of the Manage tables: the choices offered and
//       the rows shown.
// Why:  A filter that hides the wrong rows would make the manager think data is missing.

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { nodeText } from "./nodeText";
import {
  ALL,
  activeChoices,
  buildFilters,
  matchesSearch,
  rowMatches,
  type FilterSpec,
} from "./tableFilter";

type Row = { name: string; pod: string; brands: string[]; month: string };
const rows: Row[] = [
  { name: "Priya", pod: "p2", brands: ["b1", "b2", "b1"], month: "2027-02" },
  { name: "Arjun", pod: "p1", brands: [], month: "2027-01" },
  { name: "Meera", pod: "p2", brands: ["b2"], month: "2026-12" },
];
const names: Record<string, string> = { p1: "Pod Beta", p2: "Pod Alpha", b1: "Zest", b2: "Aura" };
const label = (v: string): string => names[v] ?? v;
const specs: FilterSpec<Row>[] = [
  { name: "pod", all: "All pods", of: (r) => r.pod, label },
  { name: "brand", all: "All brands", of: (r) => r.brands, label },
  { name: "month", all: "All months", of: (r) => r.month, label: (m) => m, order: "value" },
];

describe("buildFilters", () => {
  const { filters, values } = buildFilters(rows, specs);

  it("offers only values that appear in the rows, sorted by their text", () => {
    expect(filters[0].options).toEqual([
      { value: "p2", label: "Pod Alpha" },
      { value: "p1", label: "Pod Beta" },
    ]);
    expect(filters[1].options.map((o) => o.label)).toEqual(["Aura", "Zest"]);
  });

  it("sorts by value when asked, so months run in date order", () => {
    expect(filters[2].options.map((o) => o.value)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });

  it("keeps each row's values per filter, without repeats", () => {
    expect(values[0]).toEqual([["p2"], ["b1", "b2"], ["2027-02"]]);
    expect(values[1][1]).toEqual([]);
  });
});

describe("activeChoices and rowMatches", () => {
  const { filters, values } = buildFilters(rows, specs);
  const shown = (picked: Record<string, string>): string[] => {
    const active = activeChoices(filters, picked);
    return rows.filter((_, i) => rowMatches(values[i], active)).map((r) => r.name);
  };

  it("shows every row when nothing is picked", () => {
    expect(activeChoices(filters, {})).toEqual([ALL, ALL, ALL]);
    expect(shown({})).toEqual(["Priya", "Arjun", "Meera"]);
  });

  it("shows only the matching rows, and every filter must match", () => {
    expect(shown({ pod: "p2" })).toEqual(["Priya", "Meera"]);
    expect(shown({ brand: "b2" })).toEqual(["Priya", "Meera"]);
    expect(shown({ pod: "p2", brand: "b1" })).toEqual(["Priya"]);
  });

  it("treats a choice that is no longer offered as 'all'", () => {
    expect(activeChoices(filters, { pod: "deleted-pod" })[0]).toBe(ALL);
    expect(shown({ pod: "deleted-pod" })).toEqual(["Priya", "Arjun", "Meera"]);
  });
});

describe("matchesSearch", () => {
  const row = "Inkwell Books · CS 365 days Tanvi Kulkarni";

  it("matches every typed word in any order, ignoring case", () => {
    expect(matchesSearch(row, "inkwell")).toBe(true);
    expect(matchesSearch(row, "cs INKWELL")).toBe(true);
    expect(matchesSearch(row, "inkwell acc")).toBe(false);
  });

  it("matches everything when nothing is typed, and ignores accents", () => {
    expect(matchesSearch(row, "   ")).toBe(true);
    expect(matchesSearch("Zoë Fernandes", "zoe")).toBe(true);
  });
});

describe("nodeText", () => {
  it("reads the text of strings, numbers and nested elements, skipping empty values", () => {
    const cell = createElement("span", null, "Pod ", createElement("strong", null, "Alpha"), null);
    expect(nodeText(cell)).toBe("Pod  Alpha");
    expect(nodeText([3, false, "days"])).toBe("3 days");
    expect(nodeText(undefined)).toBe("");
  });
});
