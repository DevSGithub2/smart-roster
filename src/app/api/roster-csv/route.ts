// [BACKEND · API route]
// What: GET /api/roster-csv?month=2027-01 returns the month's roster as a CSV file.
// Why:  Optional feature §6 #5 (export). A file download needs a plain HTTP endpoint, not a server
//       action.

import { parseMonth } from "@/lib/month";
import { rosterToCsv } from "@/lib/roster/csv";
import { loadRosterMonth } from "@/server/services/rosterViewService";

/** GET /api/roster-csv?month=2027-01 -> the month's roster as a CSV download. */
export async function GET(request: Request): Promise<Response> {
  // Read ?month= from the request URL (a malformed value falls back to the demo month).
  const month = parseMonth(new URL(request.url).searchParams.get("month"));
  try {
    const loaded = await loadRosterMonth(month);
    // No roster for that month: 404 with a plain message.
    if (!loaded.exists) {
      return new Response(`No roster for ${month} yet. Generate it first.`, { status: 404 });
    }
    // Content-Disposition: attachment makes the browser download the file as roster-2027-01.csv
    // instead of showing it.
    return new Response(rosterToCsv(loaded.data), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="roster-${month}.csv"`,
      },
    });
  } catch (error) {
    console.error("[csv] export failed:", error);
    return new Response("Could not export the roster. Please try again.", { status: 500 });
  }
}
