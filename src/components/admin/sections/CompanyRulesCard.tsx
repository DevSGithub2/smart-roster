// [FRONTEND · server component]
// What: A card on the Coverage rules page with the company-wide working-time rule (most days in a
//       row anyone may work) and an Edit button.
// Why:  The limit applies to everyone, not to one brand-process, so it has no row in the tables
//       below. The manager changes it here, never in code (A5, S4; ASSUMPTIONS E9).

import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { saveCompanySettingsAction } from "@/features/admin/actions";
import { SETTINGS_FIELDS } from "@/features/admin/fields";
import { getCompanySettings } from "@/server/db/settings";
import { EntitySheet } from "../EntitySheet";

/** The company-wide working-time rule, with its current value and an Edit button. */
export async function CompanyRulesCard(): Promise<React.ReactElement> {
  const { maxConsecutiveWorkDays } = await getCompanySettings();
  // id: the Overview's "Change the days-in-a-row limit" link jumps here (/rules#company-rules).
  return (
    <Card id="company-rules" className="scroll-mt-20">
      <CardHeader>
        <CardTitle>
          <h2>Company working-time rule</h2>
        </CardTitle>
        <CardDescription>
          Applies to every employee. Weekly offs are counted per week, so this stops a Monday off
          followed by a Sunday off from meaning twelve days in a row.
        </CardDescription>
        <CardAction>
          <EntitySheet
            mode="edit"
            noun="working-time limit"
            fields={SETTINGS_FIELDS}
            values={{ max_consecutive_work_days: maxConsecutiveWorkDays }}
            action={saveCompanySettingsAction}
          />
        </CardAction>
      </CardHeader>
      <div className="px-4 text-sm">
        <p>
          Most days in a row anyone may work:{" "}
          <strong className="tabular-nums">{maxConsecutiveWorkDays}</strong>
        </p>
        <p className="text-muted-foreground mt-1">
          A longer stretch is shown as an error. A leave, a comp-off, a public holiday or a weekly
          off ends a stretch.
        </p>
      </div>
    </Card>
  );
}
