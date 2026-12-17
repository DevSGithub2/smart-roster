// [FRONTEND · server component]
// What: A titled table of one kind of record (employees, brands…) with Add, Edit and Remove
//       buttons.
// Why:  One generic table for every entity, so adding a new entity needs no new UI code (A5, S4).

import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteEntityAction, saveEntityAction } from "@/features/admin/actions";
import {
  ENTITY_FIELDS,
  type EntityKey,
  type Field,
  type FieldOption,
  type FormValues,
} from "@/features/admin/fields";
import { DeleteButton } from "./DeleteButton";
import { EntitySheet } from "./EntitySheet";

export type Column<R> = { header: string; cell: (row: R) => React.ReactNode };

type Props<R extends { id: string }> = {
  entity: EntityKey;
  noun: string;
  title: string;
  description: string;
  rows: R[];
  columns: Column<R>[];
  rowLabel: (row: R) => string;
  /** Choices for select fields, e.g. { pod_id: [...pods] }, loaded by the page. */
  options?: Record<string, FieldOption[]>;
  /** Starting values of the "Add" form. */
  newValues?: FormValues;
};

/** A titled table of one entity with Add / Edit / Remove (A5, S4: no code changes to manage data). */
export function AdminSection<R extends { id: string }>({
  entity,
  noun,
  title,
  description,
  rows,
  columns,
  rowLabel,
  options = {},
  newValues = {},
}: Props<R>): React.ReactElement {
  // This entity's form fields, with dropdown options plugged in from the page (e.g. the list of
  // pods).
  const fields: Field[] = ENTITY_FIELDS[entity].map((f) =>
    f.kind === "select" && options[f.name] ? { ...f, options: options[f.name] } : f,
  );
  // Starting values of the Edit form: the row's own value for each field.
  const valuesOf = (row: R): FormValues =>
    Object.fromEntries(fields.map((f) => [f.name, (row as unknown as FormValues)[f.name] ?? null]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        {/* The "Add" button. bind() fixes the server action's first two arguments: which entity,
            and null = a new row. */}
        <CardAction>
          <EntitySheet
            mode="add"
            noun={noun}
            fields={fields}
            values={newValues}
            action={saveEntityAction.bind(null, entity, null)}
          />
        </CardAction>
      </CardHeader>
      <div className="relative overflow-x-auto px-4">
        {rows.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">Nothing here yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-b text-left text-xs">
                {columns.map((c) => (
                  <th key={c.header} scope="col" className="px-2 py-2 font-medium">
                    {c.header}
                  </th>
                ))}
                <th scope="col" className="w-20 px-2 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {/* One table row per record: its columns, then Edit and Remove, each with the row
                  id bound into the action. */}
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/40 border-b last:border-0">
                  {columns.map((c) => (
                    <td key={c.header} className="px-2 py-2 align-top">
                      {c.cell(row)}
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right whitespace-nowrap">
                    <EntitySheet
                      mode="edit"
                      noun={noun}
                      fields={fields}
                      values={valuesOf(row)}
                      action={saveEntityAction.bind(null, entity, row.id)}
                    />
                    <DeleteButton
                      label={rowLabel(row)}
                      action={deleteEntityAction.bind(null, entity, row.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
