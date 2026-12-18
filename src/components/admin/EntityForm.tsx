// [FRONTEND · client component (runs in the browser)]
// What: Draws a form for any entity from its field list (features/admin/fields.ts) and sends it to
//       the server.
// Why:  One form component for all entities. The server validates again with Zod, because the
//       browser can't be trusted.

"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  isRequired,
  type Field,
  type FieldValue,
  type FormState,
  type FormValues,
} from "@/features/admin/fields";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { WEEKDAYS } from "@/lib/scheduler/types";

type Props = {
  fields: Field[];
  values: FormValues;
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  onSaved: () => void;
};

/** Draws any entity's form from its field list; the server action validates and saves. */
export function EntityForm({
  fields,
  values,
  action,
  submitLabel,
  onSaved,
}: Props): React.ReactElement {
  // useActionState runs the server action and keeps its last answer in `state` ({ ok, message });
  // `pending` is true while it runs.
  const [state, dispatch, pending] = useActionState(action, null);

  // Submitted through onSubmit rather than <form action>: React resets a form's fields after a
  // form action, which would wipe what the manager typed whenever the server rejects the input.
  const submit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => dispatch(form));
  };

  // When the server says OK: show a success toast and close the panel. Errors stay inside the form
  // (shown below the fields).
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      onSaved();
    }
  }, [state, onSaved]);

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {/* One input per field, drawn by FieldInput below. */}
      {fields.map((field) => (
        <FieldInput key={field.name} field={field} value={values[field.name] ?? null} />
      ))}
      {state && !state.ok && (
        <p
          role="alert"
          className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300"
        >
          {state.message}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}

// Draws one field according to its kind. Inputs are uncontrolled (defaultValue): the browser keeps
// what is typed, and the form is read once, on submit.
function FieldInput({ field, value }: { field: Field; value: FieldValue }): React.ReactElement {
  const id = `field-${field.name}`;
  const hint = field.hint && <p className="text-muted-foreground text-xs">{field.hint}</p>;

  if (field.kind === "checkbox") {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name={field.name}
          defaultChecked={value === true}
          className="size-4"
        />
        {field.label}
      </label>
    );
  }
  if (field.kind === "weekdays" || field.kind === "dayRules") {
    const picked = Array.isArray(value) ? value : [];
    const rules = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return (
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">{field.label}</legend>
        <div className="grid grid-cols-7 gap-1">
          {/* weekdays: a tick box per day. dayRules: a number box per day, named e.g.
              day_rules.SAT. */}
          {WEEKDAYS.map((day) =>
            field.kind === "weekdays" ? (
              <label key={day} className="flex flex-col items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  name={field.name}
                  value={day}
                  defaultChecked={picked.includes(day)}
                  className="size-4"
                />
                {day}
              </label>
            ) : (
              <label key={day} className="flex flex-col items-center gap-1 text-xs">
                {day}
                <Input
                  type="number"
                  min={0}
                  max={50}
                  name={`${field.name}.${day}`}
                  defaultValue={rules[day] ?? ""}
                  className="h-8 px-1 text-center"
                  aria-label={`${field.label}: ${day}`}
                />
              </label>
            ),
          )}
        </div>
        {hint}
      </fieldset>
    );
  }

  // Every other kind (text, email, date, number, select): a label, with * when required, and the
  // input.
  const text = value === null || typeof value === "object" ? "" : String(value);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {field.label}
        {isRequired(field) && (
          <span aria-hidden className="text-red-600">
            *
          </span>
        )}
      </Label>
      {field.kind === "select" ? (
        <SelectField
          id={id}
          name={field.name}
          label={field.label}
          initial={text}
          required={isRequired(field)}
          options={field.options ?? []}
        />
      ) : (
        <Input
          id={id}
          name={field.name}
          type={field.kind}
          defaultValue={text}
          required={isRequired(field)}
          min={field.kind === "number" ? field.min : undefined}
          max={field.kind === "number" ? field.max : undefined}
        />
      )}
      {hint}
    </div>
  );
}

/** A dropdown field you can scroll or type into. It keeps its own chosen value and sends it with
 *  the form through a hidden input. An optional field gets a "None" row; a required one starts on
 *  "Choose…". */
function SelectField({
  id,
  name,
  label,
  initial,
  required,
  options,
}: {
  id: string;
  name: string;
  label: string;
  initial: string;
  required: boolean;
  options: { value: string; label: string }[];
}): React.ReactElement {
  const [value, setValue] = useState(initial);
  return (
    <SearchSelect
      id={id}
      name={name}
      ariaLabel={label}
      required={required}
      value={value}
      onChange={setValue}
      options={required ? options : [{ value: "", label: "None" }, ...options]}
    />
  );
}
