-- [SUPABASE · migration]
-- Saving a manual edit as ONE transaction, and refusing an edit made on an out-of-date page.
--
-- Before: an edit was three separate writes (the cell, the conflicts, the draft status). If the
-- second or third failed, the cell was saved but the stored check was stale. And two managers
-- editing at once simply overwrote each other: the last save won.
--
-- Now: `rosters.version` counts every change to the roster's cells. Each page remembers the version
-- it was drawn from and sends it with an edit. save_manual_edit locks the roster row, refuses the
-- edit if the version has moved on, and otherwise writes the cell, the conflicts and the draft
-- status together and returns the new version.

-- Starts at 1; bumped by generate, publish and every manual edit (never by Validate, which changes
-- no cells).
alter table rosters add column version integer not null default 1;

-- Generating (or regenerating) a roster changes its cells, so it bumps the version.
create or replace function save_roster_draft(p_month date, p_entries jsonb, p_conflicts jsonb)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_roster_id uuid;
begin
  insert into rosters (month, status, generated_at)
  values (p_month, 'draft', now())
  -- Create the month's roster, or if one exists, reuse it, set it back to draft and bump its version.
  on conflict (month) do update
    set status = 'draft', generated_at = now(), version = rosters.version + 1
  returning id into v_roster_id;

  delete from roster_entries where roster_id = v_roster_id;
  insert into roster_entries (roster_id, employee_id, date, status, brand_process_ids, is_manual_override)
  select v_roster_id, e.employee_id, e.date, e.status, e.brand_process_ids, e.is_manual_override
    from jsonb_to_recordset(p_entries) as e(
      employee_id uuid, date date, status entry_status, brand_process_ids uuid[],
      is_manual_override boolean
    );

  perform replace_roster_conflicts(v_roster_id, p_conflicts);
  return v_roster_id;
end;
$$;

-- Publishing also bumps the version: a page drawn before the publish must not edit blindly after it.
create or replace function publish_roster(
  p_roster_id uuid,
  p_conflicts jsonb,
  p_with_errors boolean,
  p_comp_offs jsonb
)
returns void
language plpgsql
set search_path = public
as $$
begin
  update rosters
     set status = 'published', published_at = now(), published_with_errors = p_with_errors,
         version = version + 1
   where id = p_roster_id;
  if not found then
    raise exception 'publish_roster: roster % does not exist', p_roster_id;
  end if;

  perform replace_roster_conflicts(p_roster_id, p_conflicts);

  -- Replace this roster's unused comp-offs; never touch used ones or manually added ones.
  delete from comp_offs where roster_id = p_roster_id and used_on is null and leave_id is null;
  insert into comp_offs (employee_id, earned_on, reason, roster_id)
  select c.employee_id, c.earned_on, c.reason, p_roster_id
    from jsonb_to_recordset(p_comp_offs) as c(employee_id uuid, earned_on date, reason text)
  on conflict (employee_id, earned_on) do nothing;
end;
$$;

-- Save one manager-edited cell, the re-checked conflicts and the draft status together.
-- p_entry: {employee_id, date, status, brand_process_ids}
-- Raises SQLSTATE 40001 (serialization_failure: "someone else changed it first") when
-- p_expected_version is not the roster's current version. Returns the new version.
create or replace function save_manual_edit(
  p_roster_id uuid,
  p_expected_version integer,
  p_entry jsonb,
  p_conflicts jsonb
)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_version integer;
begin
  -- Lock the roster row, so two edits cannot both pass the version check.
  select version into v_version from rosters where id = p_roster_id for update;
  if not found then
    raise exception 'save_manual_edit: roster % does not exist', p_roster_id;
  end if;
  if v_version <> p_expected_version then
    raise exception 'roster changed: expected version %, found %', p_expected_version, v_version
      using errcode = '40001';
  end if;

  -- The cell: update it if it exists, insert it if not. Marked as a manual override, so regenerating
  -- keeps it (W2).
  insert into roster_entries (roster_id, employee_id, date, status, brand_process_ids, is_manual_override)
  select p_roster_id, e.employee_id, e.date, e.status, e.brand_process_ids, true
    from jsonb_to_record(p_entry) as e(
      employee_id uuid, date date, status entry_status, brand_process_ids uuid[]
    )
  on conflict (roster_id, employee_id, date) do update
    set status = excluded.status,
        brand_process_ids = excluded.brand_process_ids,
        is_manual_override = true;

  perform replace_roster_conflicts(p_roster_id, p_conflicts);

  -- Editing a published roster moves it back to draft until it is re-published (W1).
  update rosters set status = 'draft', version = version + 1
   where id = p_roster_id
  returning version into v_version;
  return v_version;
end;
$$;

revoke all on function save_manual_edit(uuid, integer, jsonb, jsonb) from public, anon, authenticated;
grant execute on function save_manual_edit(uuid, integer, jsonb, jsonb) to service_role;
