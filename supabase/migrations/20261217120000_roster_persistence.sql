-- [SUPABASE · migration]
-- Saving and publishing rosters. Each function runs as ONE transaction, so a failed save never
-- leaves a half-written roster (e.g. entries deleted but the new ones not inserted).

-- Comp-offs earned by working a public holiday are credited when a roster is PUBLISHED (a draft can
-- still change). roster_id links a comp-off to the roster that earned it, so re-publishing can
-- replace the ones that are still unused without touching manually added comp-offs.
alter table comp_offs add column roster_id uuid references rosters (id) on delete set null;
create index comp_offs_roster_id_idx on comp_offs (roster_id);

-- Replace a roster's stored conflicts with a fresh set (used after every validation).
-- p_conflicts: [{date, brand_process_id, employee_id, type, severity, message, suggestion}]
create or replace function replace_roster_conflicts(p_roster_id uuid, p_conflicts jsonb)
returns void
language plpgsql
set search_path = public
as $$
begin
  delete from conflicts where roster_id = p_roster_id;
  insert into conflicts (roster_id, date, brand_process_id, employee_id, type, severity, message, suggestion)
  select p_roster_id, c.date, c.brand_process_id, c.employee_id, c.type, c.severity, c.message, c.suggestion
    from jsonb_to_recordset(p_conflicts) as c(
      date date, brand_process_id uuid, employee_id uuid, type conflict_type,
      severity conflict_severity, message text, suggestion jsonb
    );
end;
$$;

-- Save a generated roster as the month's DRAFT, replacing any previous entries and conflicts.
-- Regenerating a published roster turns it back into a draft; published_at is kept so the UI can
-- say "changed since publishing" (ASSUMPTIONS W1).
-- p_entries: [{employee_id, date, status, brand_process_ids, is_manual_override}]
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
  -- Create the month's roster, or if one exists, reuse it and set it back to draft.
  on conflict (month) do update set status = 'draft', generated_at = now()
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

-- Publish a roster: store the final conflicts, mark it published, and credit holiday comp-offs.
-- p_comp_offs: [{employee_id, earned_on, reason}]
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
     set status = 'published', published_at = now(), published_with_errors = p_with_errors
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

revoke all on function replace_roster_conflicts(uuid, jsonb) from public, anon, authenticated;
revoke all on function save_roster_draft(date, jsonb, jsonb) from public, anon, authenticated;
revoke all on function publish_roster(uuid, jsonb, boolean, jsonb) from public, anon, authenticated;
grant execute on function replace_roster_conflicts(uuid, jsonb) to service_role;
grant execute on function save_roster_draft(date, jsonb, jsonb) to service_role;
grant execute on function publish_roster(uuid, jsonb, boolean, jsonb) to service_role;
