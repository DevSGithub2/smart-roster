// [SHARED HELPER]
// Display text for enum values stored in the database (pod_lead, comp_off, approved, ...).
// One helper so every page names a value the same way.

/** Domain terms whose spelling a plain word split would get wrong. */
const SPELLED: Record<string, string> = { comp_off: "Comp-off" };

/** "pod_lead" → "Pod lead". Sentence case, underscores become spaces. */
export function humanize(value: string): string {
  const spelled = SPELLED[value];
  if (spelled) return spelled;
  const words = value.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
