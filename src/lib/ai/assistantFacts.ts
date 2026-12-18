// [SHARED · pure function]
// What: Builds the fact sheet the roster assistant answers from: the rule book, the month's
//       numbers, the team, every brand-process's calendar and staff, leave, open errors, and, for
//       whoever and whatever the question names, their day-by-day roster.
// Why:  The assistant must answer from this app's own rules and saved roster, not from general
//       knowledge. The facts are worked out here, in code, from the same data the engine uses; the
//       AI only puts them into words. Pure (no I/O), so it is unit-tested like the engine.

import { formatMonth, type MonthKey } from "@/lib/month";
import type { PodInfo } from "@/lib/roster/types";
import { MUST_HOLD, PREFERENCES, WHO_WINS } from "@/lib/rules/ruleBook";
import { formatDay, isInMonth, monthDays } from "@/lib/scheduler/dates";
import type {
  BrandProcess,
  CoverageCell,
  RosterEntry,
  SchedulerInput,
} from "@/lib/scheduler/types";

/** One open conflict as the Overview shows it, names instead of ids. */
export type AssistantConflict = {
  severity: "error" | "warning";
  label: string;
  dayLabel: string;
  message: string;
  howToFix: string;
  candidates: string[];
  employeeId: string | null;
  brandProcessId: string | null;
  date: string;
};

/** Everything the fact sheet is built from, loaded once by the assistant service. */
export type AssistantSource = {
  month: MonthKey;
  input: SchedulerInput;
  pods: PodInfo[];
  /** null while no roster exists for the month. */
  roster: {
    status: "draft" | "published";
    entries: RosterEntry[];
    coverage: CoverageCell[];
    coveragePct: number;
    errors: number;
    notes: number;
  } | null;
  conflicts: AssistantConflict[];
};

/** Who and what a question names. */
export type Mentions = { employeeIds: string[]; brandIds: string[]; dates: string[] };

// Caps keep one question well inside the free Groq quota.
const MAX_PEOPLE_IN_DETAIL = 6;
const MAX_DATES_IN_DETAIL = 3;
const MAX_NOTES = 5;
export const MAX_FACTS_CHARS = 14_000;

// Short calendar names; the fact sheet explains them once (CALENDAR_LEGEND).
const CALENDAR_TEXT: Record<string, string> = {
  ALL_DAYS: "365-day",
  HOLIDAYS_OFF: "holidays off",
  SUNDAYS_AND_HOLIDAYS_OFF: "Sundays and holidays off",
};
const CALENDAR_LEGEND =
  "Calendars: 365-day = open every day, Sundays and public holidays included; holidays off = every day except public holidays; Sundays and holidays off = Monday to Saturday, closed on Sundays and public holidays.";
const STATUS_TEXT: Record<string, string> = {
  WEEKLY_OFF: "weekly off",
  LEAVE: "leave",
  COMP_OFF: "comp-off",
  HOLIDAY: "holiday",
  UNAVAILABLE: "unavailable",
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, word: string): boolean =>
  new RegExp(`\\b${escape(word.toLowerCase())}\\b`).test(text);

/** Finds the people, brands and days of this month that a question names. */
export function findMentions(text: string, source: AssistantSource): Mentions {
  const t = text.toLowerCase();
  const { employees, brandProcesses } = source.input;
  // A full name, or a first name that only one person has.
  const firstNames = new Map<string, number>();
  for (const e of employees) {
    const first = e.name.split(" ")[0]!.toLowerCase();
    firstNames.set(first, (firstNames.get(first) ?? 0) + 1);
  }
  const employeeIds = employees
    .filter((e) => {
      const first = e.name.split(" ")[0]!.toLowerCase();
      return has(t, e.name) || (firstNames.get(first) === 1 && has(t, first));
    })
    .map((e) => e.id);
  // A brand by its full name or its first word ("Inkwell", "Lumen").
  const brandIds = [
    ...new Set(
      brandProcesses
        .filter((bp) => has(t, bp.brandName) || has(t, bp.brandName.split(" ")[0]!))
        .map((bp) => bp.brandId),
    ),
  ];
  // Days of this month: "20 Jan", "Jan 20", "20th", "2027-01-20".
  const [year, monthNo] = source.month.split("-").map(Number) as [number, number];
  const mon = MONTHS[monthNo - 1]!;
  const days = new Set<number>();
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${mon}`, "g")))
    days.add(Number(m[1]));
  for (const m of t.matchAll(new RegExp(`\\b${mon}[a-z]*\\s+(\\d{1,2})\\b`, "g")))
    days.add(Number(m[1]));
  for (const m of t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)\b/g)) days.add(Number(m[1]));
  for (const m of t.matchAll(new RegExp(`\\b${year}-0?${monthNo}-(\\d{1,2})\\b`, "g")))
    days.add(Number(m[1]));
  const all = monthDays(source.month);
  const dates = [...days].sort((a, b) => a - b).flatMap((d) => (all[d - 1] ? [all[d - 1]!] : []));
  return { employeeIds, brandIds, dates };
}

/** The fact sheet for these questions (latest last), capped at MAX_FACTS_CHARS. */
export function buildAssistantFacts(source: AssistantSource, questions: string[]): string {
  const { input, roster } = source;
  const mentions = findMentions(questions.join("\n"), source);
  const name = new Map(input.employees.map((e) => [e.id, e.name]));
  const bpLabel = (bp: BrandProcess): string => `${bp.brandName} · ${bp.processCode}`;
  const bpById = new Map(input.brandProcesses.map((bp) => [bp.id, bp]));
  const label = (id: string): string => {
    const bp = bpById.get(id);
    return bp ? bpLabel(bp) : "a removed brand-process";
  };
  const workDays = new Map<string, number>();
  for (const e of roster?.entries ?? [])
    if (e.status === "WORK") workDays.set(e.employeeId, (workDays.get(e.employeeId) ?? 0) + 1);

  const out: string[] = [];
  out.push("RULES THE ENGINE ENFORCES (a broken one is a red error):");
  for (const r of MUST_HOLD) out.push(`- ${r.rule}: ${r.value} Change it on: ${r.where[0]}.`);
  out.push(`- The days-in-a-row limit is set to ${input.maxConsecutiveWorkDays} this month.`);
  out.push("PREFERENCES (a miss is a grey note; the roster stays valid):");
  for (const r of PREFERENCES) out.push(`- ${r.rule}: ${r.value}`);
  out.push(
    "HOW A CLASH IS SETTLED when choosing weekly offs (cost; a higher cost always loses): " +
      WHO_WINS.map(([what, cost]) => `${what} ${cost}`).join("; ") +
      ".",
  );
  out.push(
    "HOW WORK IS ASSIGNED: day by day, the scarcest brand-process first; its primary people first, then its listed backups, then extra primaries; never more brand-processes than a person's daily limit. The engine is deterministic: the same data gives the same roster. It never assigns anyone not set up for the work; for a gap it suggests who could cover, ranked, and the manager decides.",
  );

  out.push(`\nMONTH: ${formatMonth(source.month)}.`);
  out.push(
    roster
      ? `Roster: ${roster.status}. Coverage ${roster.coveragePct}% of required days fully staffed. Open: ${roster.errors} red errors, ${roster.notes} grey notes.`
      : "No roster has been generated for this month yet: press Generate on the Overview.",
  );
  out.push(
    `Public holidays: ${
      input.holidays
        .filter((h) => isInMonth(h.date, source.month))
        .map((h) => `${formatDay(h.date)} ${h.name}`)
        .join(", ") || "none"
    }.`,
  );

  const podName = new Map(source.pods.map((p) => [p.id, p.name]));
  out.push(
    "\nPODS: " +
      source.pods
        .map((p) => `${p.name} (lead: ${p.leadEmployeeId ? name.get(p.leadEmployeeId) : "none"})`)
        .join("; "),
  );

  const errors = source.conflicts.filter((c) => c.severity === "error");
  out.push(`\nOPEN RED ERRORS (${errors.length}):`);
  // The same "How to fix" text is given once, at its first error, to keep the facts short.
  const fixGiven = new Set<string>();
  for (const c of errors) {
    const fix = fixGiven.has(c.howToFix) ? "" : ` How to fix: ${c.howToFix}`;
    fixGiven.add(c.howToFix);
    out.push(
      `- ${c.dayLabel}, ${c.label}: ${c.message}${fix}${c.candidates.length ? ` Could cover, best first: ${c.candidates.join(", ")}.` : ""}`,
    );
  }
  if (errors.length === 0) out.push("- none");

  // What the question names comes next, so the size cap can only ever cut the general lists.
  if (roster) out.push(...rosterDetail(source, mentions, name, label));

  const leaves = input.leaves.filter((l) => l.status !== "rejected");
  out.push("\nLEAVE (only approved leave blocks a day; pending is ignored):");
  for (const l of leaves)
    out.push(
      `- ${name.get(l.employeeId)}: ${l.type.replace("_", "-")} ${formatDay(l.startDate)}${l.endDate !== l.startDate ? ` to ${formatDay(l.endDate)}` : ""}, ${l.status === "approved" ? "approved, so they are away" : "pending, so it is ignored and they can still work"}.`,
    );
  for (const u of input.unavailableDays)
    out.push(
      `- ${name.get(u.employeeId)}: unavailable ${formatDay(u.date)}${u.note ? ` (${u.note})` : ""}.`,
    );
  if (leaves.length + input.unavailableDays.length === 0) out.push("- none");

  out.push(`\nBRANDS AND THEIR PROCESSES (calendar, staff needed, people). ${CALENDAR_LEGEND}`);
  const brands = new Map<string, BrandProcess[]>();
  for (const bp of input.brandProcesses.filter((x) => x.active))
    brands.set(bp.brandName, [...(brands.get(bp.brandName) ?? []), bp]);
  for (const [brand, bps] of [...brands].sort(([a], [b]) => a.localeCompare(b))) {
    const parts = bps
      .sort((a, b) => a.processCode.localeCompare(b.processCode))
      .map((bp) => {
        const calendar =
          CALENDAR_TEXT[bp.calendarRule] ??
          `only ${bp.customDays.join("/")}${bp.customHolidaysOff ? ", holidays off" : ""}`;
        const extra = [
          ...Object.entries(bp.dayRules).map(([d, n]) => `${d} ${n}`),
          ...input.coverageOverrides
            .filter((o) => o.brandProcessId === bp.id)
            .map((o) => `${formatDay(o.date)} ${o.minStaff}`),
        ];
        const people = (kind: "primary" | "backup"): string[] =>
          input.assignments
            .filter((a) => a.brandProcessId === bp.id && a.kind === kind)
            .map((a) => name.get(a.employeeId) ?? "?");
        const backups = people("backup");
        return `${bp.processCode} ${calendar}, needs ${bp.minStaff}${extra.length ? ` (${extra.join(", ")})` : ""}, ${people("primary").join(", ") || "nobody"}${backups.length ? `, backup ${backups.join(", ")}` : ""}`;
      });
    out.push(`- ${brand}: ${parts.join("; ")}.`);
  }

  out.push(
    "\nEMPLOYEES (role, pod, weekly offs, preferred off, daily limit, work days this month; who works where is under BRANDS):",
  );
  for (const e of [...input.employees].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!e.active) continue;
    out.push(
      `- ${e.name}: ${e.role.replace("_", " ")}, ${podName.get(e.podId) ?? "no pod"}, ${e.weeklyOffCount} off/week, prefers ${e.preferredOffDays.join("/") || "no day"}, up to ${e.maxBrandProcessesPerDay}/day` +
        (roster ? `, works ${workDays.get(e.id) ?? 0} days` : "") +
        ".",
    );
  }

  const notes = source.conflicts.filter((c) => c.severity === "warning");
  if (notes.length) {
    const byLabel = new Map<string, number>();
    for (const n of notes) byLabel.set(n.label, (byLabel.get(n.label) ?? 0) + 1);
    out.push(
      `\nGREY NOTES (${notes.length}): ${[...byLabel].map(([l, n]) => `${n} × ${l}`).join(", ")}.`,
    );
    const relevant = notes.filter(
      (n) =>
        (n.employeeId && mentions.employeeIds.includes(n.employeeId)) ||
        (n.brandProcessId &&
          mentions.brandIds.includes(bpById.get(n.brandProcessId)?.brandId ?? "")),
    );
    for (const n of (relevant.length ? relevant : notes).slice(0, MAX_NOTES))
      out.push(`- ${n.dayLabel}: ${n.message}`);
  }

  const text = out.join("\n");
  return text.length > MAX_FACTS_CHARS
    ? `${text.slice(0, MAX_FACTS_CHARS)}\n[facts cut short]`
    : text;
}

/** Day-by-day roster for the people, brands and dates the question names. */
function rosterDetail(
  source: AssistantSource,
  mentions: Mentions,
  name: Map<string, string>,
  label: (id: string) => string,
): string[] {
  const { input } = source;
  const roster = source.roster!;
  const out: string[] = [];
  const cell = (e: RosterEntry): string =>
    e.status === "WORK"
      ? e.brandProcessIds.map(label).sort().join(" + ") || "on duty, free to cover"
      : STATUS_TEXT[e.status]!;

  // People named, plus everyone assigned to a brand that is named.
  const brandBps = input.brandProcesses.filter((bp) => mentions.brandIds.includes(bp.brandId));
  const people = new Set(mentions.employeeIds);
  for (const a of input.assignments)
    if (brandBps.some((bp) => bp.id === a.brandProcessId)) people.add(a.employeeId);
  for (const id of [...people].slice(0, MAX_PEOPLE_IN_DETAIL)) {
    // Days in a row with the same status are joined ("Sat 2 Jan–Tue 5 Jan: Lumen Skincare · CS"),
    // which keeps a whole month to a few lines.
    const runs: { from: string; to: string; what: string }[] = [];
    for (const e of roster.entries
      .filter((x) => x.employeeId === id)
      .sort((a, b) => a.date.localeCompare(b.date))) {
      const what = `${cell(e)}${e.isManualOverride ? " (hand edit)" : ""}`;
      const last = runs.at(-1);
      if (last && last.what === what) last.to = e.date;
      else runs.push({ from: e.date, to: e.date, what });
    }
    const days = runs.map(
      (r) => `${formatDay(r.from)}${r.to !== r.from ? `–${formatDay(r.to)}` : ""}: ${r.what}`,
    );
    out.push(`\nROSTER OF ${name.get(id)}: ${days.join("; ")}.`);
  }

  // Each named brand's days that are short or uncovered, and its closed days.
  for (const bp of brandBps) {
    const cells = roster.coverage.filter((c) => c.brandProcessId === bp.id);
    const open = new Set(cells.map((c) => c.date));
    const problems = cells
      .filter((c) => c.status !== "MET")
      .map(
        (c) =>
          `${formatDay(c.date)} ${c.status.toLowerCase()} (${c.assigned.length}/${c.required})`,
      );
    const closed = monthDays(source.month)
      .filter((d) => !open.has(d))
      .map(formatDay);
    out.push(
      `\nCOVERAGE OF ${bp.brandName} · ${bp.processCode}: ${cells.length} required days, ${problems.length ? `not fully staffed on ${problems.join(", ")}` : "every one fully staffed"}; closed on ${closed.join(", ") || "no day"}.`,
    );
  }

  // Who does what on each named day, and which brand-processes are short that day.
  for (const date of mentions.dates.slice(0, MAX_DATES_IN_DETAIL)) {
    const holiday = input.holidays.find((h) => h.date === date);
    // Everyone not working first, each with the reason, as one complete list the AI can copy
    // ("who is off?"); then everyone working and what they cover.
    const day = roster.entries.filter((x) => x.date === date);
    const away = day
      .filter((e) => e.status !== "WORK")
      .map((e) => `${name.get(e.employeeId)} (${STATUS_TEXT[e.status]})`)
      .sort();
    const working = day
      .filter((e) => e.status === "WORK")
      .map((e) => `${name.get(e.employeeId)} (${cell(e)})`)
      .sort();
    const lines = [
      `NOT WORKING (${away.length}, complete list): ${away.join(", ") || "nobody"}`,
      `Working (${working.length}): ${working.join(", ")}`,
    ];
    const short = roster.coverage
      .filter((c) => c.date === date && c.status !== "MET")
      .map(
        (c) =>
          `${label(c.brandProcessId)} ${c.status.toLowerCase()} (${c.assigned.length}/${c.required})`,
      );
    out.push(
      `\nON ${formatDay(date)}${holiday ? ` (public holiday: ${holiday.name})` : ""}: ${lines.join("; ")}. Not fully staffed that day: ${short.join(", ") || "none"}.`,
    );
  }
  return out;
}
