// [DEMO DATA]
// What: The sample company as a readable staffing sheet: 32 fictional employees, 4 pods, 20 brands
//       (16 single-person, 4 shared), calendars, leaves.
// Why:  PDF §4 asks for realistic sample data covering every case (S1, S2, F1, F2 demos).

import type { Enums } from "@/server/db/database.types";

// Demo dataset (CLAUDE.md §13, docs/ASSUMPTIONS.md "Sample data"). Written as a readable staffing
// sheet: each brand lists its processes, operating rule, and who covers them. buildSeed.ts turns
// this into database rows. All names are fictional.

type Weekday = Enums<"weekday">;
type Rule = Enums<"calendar_rule">;

export type DemoPod = { key: string; name: string; lead: string };

export type DemoEmployee = {
  key: string;
  name: string;
  pod: string;
  role: Enums<"employee_role">;
  prefers: Weekday[];
  capacity?: number;
};

export type DemoBrandProcess = {
  code: string;
  rule: Rule;
  primary: string[];
  backup?: string[];
  minStaff?: number;
  dayRules?: Partial<Record<Weekday, number>>;
  customDays?: Weekday[];
};

export type DemoBrand = { name: string; pod: string; processes: DemoBrandProcess[] };

// The process catalogue.
export const PROCESSES = [
  { code: "CS", name: "Customer Support" },
  { code: "ACC", name: "Abandoned Cart Conversions" },
  { code: "RET", name: "Retention" },
  { code: "NDR", name: "Non-Delivery Report management" },
  // Brand-specific process, to show the catalogue is open-ended (S4).
  { code: "COD", name: "Cash-on-Delivery Verification" },
] as const;

// Four pods, each with a lead (an employee key from the list below).
export const PODS: DemoPod[] = [
  { key: "alpha", name: "Pod Alpha", lead: "meera" },
  { key: "beta", name: "Pod Beta", lead: "farhan" },
  { key: "gamma", name: "Pod Gamma", lead: "lakshmi" },
  { key: "delta", name: "Pod Delta", lead: "gaurav" },
];

// Small builders, so each employee is one readable line. Pod leads have capacity 2 (they also
// oversee the pod); floaters prefer Wednesday off.
const lead = (key: string, name: string, pod: string): DemoEmployee => ({
  key,
  name,
  pod,
  role: "pod_lead",
  prefers: ["SUN"],
  capacity: 2,
});
const floater = (key: string, name: string, pod: string): DemoEmployee => ({
  key,
  name,
  pod,
  role: "floater",
  prefers: ["WED"],
});
const agent = (key: string, name: string, pod: string, prefers: Weekday[]): DemoEmployee => ({
  key,
  name,
  pod,
  role: "agent",
  prefers,
});

// 32 employees = 4 pod leads + 4 floaters + 14 agents on one-person brands + 10 on shared brands.
export const EMPLOYEES: DemoEmployee[] = [
  lead("meera", "Meera Nair", "alpha"),
  floater("arjun", "Arjun Mehta", "alpha"),
  agent("priya", "Priya Sharma", "alpha", ["SUN"]),
  agent("rohan", "Rohan Gupta", "alpha", ["SAT"]),
  agent("sneha", "Sneha Iyer", "alpha", ["SUN"]),
  agent("vikram", "Vikram Singh", "alpha", ["SUN"]),
  agent("ananya", "Ananya Rao", "alpha", ["SAT"]),
  agent("karan", "Karan Malhotra", "alpha", ["SUN"]),

  lead("farhan", "Farhan Qureshi", "beta"),
  floater("divya", "Divya Menon", "beta"),
  agent("aditya", "Aditya Joshi", "beta", ["TUE"]),
  agent("pooja", "Pooja Reddy", "beta", ["SUN"]),
  agent("nikhil", "Nikhil Verma", "beta", ["SUN"]),
  // Both prefer Sunday on the same shared process: the engine must stagger them (B6, D6).
  agent("ishita", "Ishita Banerjee", "beta", ["SUN"]),
  agent("rahul", "Rahul Khanna", "beta", ["SUN"]),
  agent("simran", "Simran Kaur", "beta", ["MON"]),

  lead("lakshmi", "Lakshmi Pillai", "gamma"),
  floater("sameer", "Sameer Desai", "gamma"),
  agent("tanvi", "Tanvi Kulkarni", "gamma", ["SUN"]),
  agent("harish", "Harish Patel", "gamma", []),
  agent("neha", "Neha Bhatt", "gamma", ["SUN"]),
  agent("kabir", "Kabir Sethi", "gamma", ["SUN"]),
  agent("ayesha", "Ayesha Siddiqui", "gamma", ["THU"]),
  agent("manoj", "Manoj Yadav", "gamma", ["SUN"]),

  lead("gaurav", "Gaurav Chawla", "delta"),
  floater("ritu", "Ritu Agarwal", "delta"),
  agent("siddharth", "Siddharth Bose", "delta", ["MON"]),
  agent("kavya", "Kavya Shetty", "delta", ["SUN"]),
  agent("amit", "Amit Saxena", "delta", ["WED"]),
  agent("deepa", "Deepa Krishnan", "delta", ["SUN"]),
  agent("varun", "Varun Kapoor", "delta", ["SUN"]),
  // Prefers Saturday, but Orbit Audio needs both its people on Saturdays (D7 demo).
  agent("nisha", "Nisha Thakur", "delta", ["SAT"]),
];

// Short names for the three calendar rules, to keep the brand list compact.
const ALL: Rule = "ALL_DAYS";
const NO_HOL: Rule = "HOLIDAYS_OFF";
const MON_SAT: Rule = "SUNDAYS_AND_HOLIDAYS_OFF";

// 20 brands grouped by pod. Each lists its processes: calendar rule, primary people, optional
// backups, minimum staff and weekday rules.
export const BRANDS: DemoBrand[] = [
  // ---- Pod Alpha ----------------------------------------------------------------------------
  // Brand A: 3 people on separate processes. Ananya (ACC) is the backup for CS (F2 demo);
  // the pod floater backs up ACC so Ananya's weekly off is covered.
  {
    name: "Kora Activewear",
    pod: "alpha",
    processes: [
      { code: "CS", rule: ALL, primary: ["vikram"], backup: ["ananya"] },
      { code: "ACC", rule: NO_HOL, primary: ["ananya"], backup: ["arjun"] },
      { code: "NDR", rule: MON_SAT, primary: ["karan"] },
    ],
  },
  // 365-day one-person brand (F1 demo: Priya has leave on 18–19 Jan).
  {
    name: "Lumen Skincare",
    pod: "alpha",
    processes: [
      { code: "CS", rule: ALL, primary: ["priya"], backup: ["arjun", "meera"] },
      { code: "ACC", rule: ALL, primary: ["priya"], backup: ["arjun"] },
    ],
  },
  {
    name: "Brewhaus Coffee",
    pod: "alpha",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["rohan"], backup: ["arjun"] },
      { code: "RET", rule: MON_SAT, primary: ["rohan"], backup: ["arjun"] },
    ],
  },
  // Sneha covers two small brands (A4). Quill has no backup, so Sneha's leave leaves a gap there (D5).
  {
    name: "Petal & Pine",
    pod: "alpha",
    processes: [{ code: "CS", rule: MON_SAT, primary: ["sneha"], backup: ["arjun"] }],
  },
  {
    name: "Quill Stationery",
    pod: "alpha",
    processes: [{ code: "CS", rule: MON_SAT, primary: ["sneha"] }],
  },

  // ---- Pod Beta -----------------------------------------------------------------------------
  // Brand B: two people share CS (2 needed on Mondays), a third runs NDR.
  {
    name: "Tidal Home",
    pod: "beta",
    processes: [
      { code: "CS", rule: ALL, primary: ["ishita", "rahul"], dayRules: { MON: 2 } },
      { code: "NDR", rule: NO_HOL, primary: ["simran"], backup: ["divya"] },
    ],
  },
  // One person, three processes, each on its own calendar (B4).
  {
    name: "Nimbus Sleep",
    pod: "beta",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["aditya"], backup: ["divya"] },
      { code: "ACC", rule: NO_HOL, primary: ["aditya"], backup: ["divya"] },
      { code: "NDR", rule: MON_SAT, primary: ["aditya"], backup: ["divya"] },
    ],
  },
  {
    name: "Verda Organics",
    pod: "beta",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["pooja"], backup: ["divya"] },
      { code: "RET", rule: MON_SAT, primary: ["pooja"], backup: ["divya"] },
    ],
  },
  // Nikhil covers a Mon–Sat brand and a 7-day brand (A4); the pod lead backs up Copper.
  {
    name: "Hearth Candles",
    pod: "beta",
    processes: [{ code: "CS", rule: MON_SAT, primary: ["nikhil"] }],
  },
  {
    name: "Copper Cookware",
    pod: "beta",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["nikhil"], backup: ["farhan"] },
      { code: "NDR", rule: MON_SAT, primary: ["nikhil"], backup: ["farhan"] },
    ],
  },

  // ---- Pod Gamma ----------------------------------------------------------------------------
  // Brand C: CS runs 365 days, ACC is Mon–Sat (different calendars in one brand).
  {
    name: "Saffron Kitchen",
    pod: "gamma",
    processes: [
      { code: "CS", rule: ALL, primary: ["ayesha"], backup: ["manoj"] },
      { code: "ACC", rule: MON_SAT, primary: ["manoj"] },
    ],
  },
  // 365-day brand with NO backup on purpose: its weekly-off days can't be covered automatically,
  // so the system must flag them instead of producing a silently invalid roster (C5, D8).
  {
    name: "Inkwell Books",
    pod: "gamma",
    processes: [{ code: "CS", rule: ALL, primary: ["tanvi"] }],
  },
  {
    name: "Mango Leaf Teas",
    pod: "gamma",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["harish"], backup: ["sameer"] },
      { code: "ACC", rule: NO_HOL, primary: ["harish"], backup: ["sameer"] },
    ],
  },
  // RET only runs Mon/Wed/Fri: the CUSTOM calendar rule.
  {
    name: "Pebble Kids",
    pod: "gamma",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["neha"], backup: ["sameer"] },
      {
        code: "RET",
        rule: "CUSTOM",
        customDays: ["MON", "WED", "FRI"],
        primary: ["neha"],
        backup: ["sameer"],
      },
      { code: "NDR", rule: MON_SAT, primary: ["neha"], backup: ["sameer"] },
    ],
  },
  {
    name: "Aura Fragrances",
    pod: "gamma",
    processes: [{ code: "CS", rule: MON_SAT, primary: ["kabir"] }],
  },

  // ---- Pod Delta ----------------------------------------------------------------------------
  // Brand D: two people on CS, Mon–Sat, and BOTH are needed on Saturdays (B5).
  {
    name: "Orbit Audio",
    pod: "delta",
    processes: [{ code: "CS", rule: MON_SAT, primary: ["varun", "nisha"], dayRules: { SAT: 2 } }],
  },
  {
    name: "Drift Footwear",
    pod: "delta",
    processes: [
      { code: "CS", rule: ALL, primary: ["siddharth"], backup: ["ritu"] },
      { code: "ACC", rule: ALL, primary: ["siddharth"], backup: ["ritu"] },
      { code: "COD", rule: NO_HOL, primary: ["siddharth"], backup: ["ritu"] },
    ],
  },
  // Needs 2 people on a sale day (date override, see COVERAGE_OVERRIDES).
  {
    name: "Zest Juices",
    pod: "delta",
    processes: [{ code: "CS", rule: NO_HOL, primary: ["kavya"], backup: ["ritu", "gaurav"] }],
  },
  {
    name: "Indigo Threads",
    pod: "delta",
    processes: [
      { code: "CS", rule: NO_HOL, primary: ["amit"], backup: ["ritu"] },
      { code: "RET", rule: MON_SAT, primary: ["amit"], backup: ["ritu"] },
    ],
  },
  {
    name: "Bloom Baking Co",
    pod: "delta",
    processes: [{ code: "CS", rule: MON_SAT, primary: ["deepa"] }],
  },
];

// Public holidays in and around the demo month.
export const HOLIDAYS = [
  { date: "2026-12-25", name: "Christmas" },
  { date: "2027-01-01", name: "New Year's Day" },
  { date: "2027-01-14", name: "Makar Sankranti" },
  { date: "2027-01-26", name: "Republic Day" },
  { date: "2027-05-01", name: "Labour Day" },
  { date: "2027-08-15", name: "Independence Day" },
  { date: "2027-10-02", name: "Gandhi Jayanti" },
  { date: "2027-12-25", name: "Christmas" },
];

// Date-specific staffing (B5).
export const COVERAGE_OVERRIDES = [
  { brand: "Zest Juices", code: "CS", date: "2027-01-25", minStaff: 2, note: "Republic Day sale" },
];

type DemoLeave = {
  key: string;
  employee: string;
  start: string;
  end: string;
  type: Enums<"leave_type">;
  status: Enums<"leave_status">;
  reason: string;
};

// Leaves chosen to trigger the demo scenarios (F1, F2, D5), plus pending and rejected ones the
// engine must ignore.
export const LEAVES: DemoLeave[] = [
  // F1: the only person on a 365-day brand is away.
  {
    key: "priya-jan",
    employee: "priya",
    start: "2027-01-18",
    end: "2027-01-19",
    type: "planned",
    status: "approved",
    reason: "Family wedding",
  },
  // F2: one of Kora Activewear's three people is away.
  {
    key: "vikram-jan",
    employee: "vikram",
    start: "2027-01-11",
    end: "2027-01-13",
    type: "planned",
    status: "approved",
    reason: "Travel",
  },
  // D5: Sneha covers two brands, so one day off affects both.
  {
    key: "sneha-jan",
    employee: "sneha",
    start: "2027-01-22",
    end: "2027-01-22",
    type: "planned",
    status: "approved",
    reason: "Personal work",
  },
  {
    key: "aditya-sick",
    employee: "aditya",
    start: "2027-01-06",
    end: "2027-01-06",
    type: "sick",
    status: "approved",
    reason: "Fever",
  },
  {
    key: "harish-jan",
    employee: "harish",
    start: "2027-01-27",
    end: "2027-01-29",
    type: "planned",
    status: "approved",
    reason: "Vacation",
  },
  {
    key: "divya-jan",
    employee: "divya",
    start: "2027-01-14",
    end: "2027-01-15",
    type: "planned",
    status: "approved",
    reason: "Festival travel",
  },
  {
    key: "siddharth-compoff",
    employee: "siddharth",
    start: "2027-01-08",
    end: "2027-01-08",
    type: "comp_off",
    status: "approved",
    reason: "Comp-off for working Christmas",
  },
  // Not approved, so the engine must ignore them (L1).
  {
    key: "pooja-pending",
    employee: "pooja",
    start: "2027-01-21",
    end: "2027-01-22",
    type: "planned",
    status: "pending",
    reason: "Short trip",
  },
  {
    key: "kabir-rejected",
    employee: "kabir",
    start: "2027-01-04",
    end: "2027-01-05",
    type: "planned",
    status: "rejected",
    reason: "Long weekend",
  },
];

// One comp-off already used (linked to a comp_off leave) and one still unused.
export const COMP_OFFS = [
  {
    employee: "siddharth",
    earnedOn: "2026-12-25",
    reason: "Worked Christmas (Drift Footwear CS)",
    usedOn: "2027-01-08",
    leave: "siddharth-compoff",
  },
  { employee: "tanvi", earnedOn: "2026-12-25", reason: "Worked Christmas (Inkwell Books CS)" },
];

// One-off unavailable days (L3).
export const UNAVAILABLE_DAYS = [
  { employee: "rohan", date: "2027-01-20", note: "Product training" },
  { employee: "ritu", date: "2027-01-09", note: "Internet outage at home" },
];
