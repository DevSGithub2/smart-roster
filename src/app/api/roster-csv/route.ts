// [BACKEND · API route]
// What: GET /api/roster-csv?month=2027-01 returns the month's roster as a CSV file.
// Why:  Optional feature §6 #5 (export). A file download needs a plain HTTP endpoint, not a server
//       action.

import { parseMonth } from "@/lib/month";
import { rosterToCsv } from "@/lib/roster/csv";
import { loadRosterMonth } from "@/server/services/rosterViewService";

/** GET /api/roster-csv?month=2027-01 -> the month's roster as a CSV download. */
export async function GET(request: Request): Promise<Response> {
  const month = parseMonth(new URL(request.url).searchParams.get("month"));
  try {
    const loaded = await loadRosterMonth(month);
    if (!loaded.exists) {
      return new Response(`No roster for ${month} yet. Generate it first.`, { status: 404 });
    }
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
