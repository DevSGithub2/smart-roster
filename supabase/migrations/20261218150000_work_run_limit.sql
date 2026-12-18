-- [SUPABASE · migration]
-- A limit on how many days in a row someone may work.
--
-- Weekly offs are counted per Monday–Sunday week, but nothing limited the stretch BETWEEN them: an
-- off on the Monday of one week and the Sunday of the next means 12 days straight. The limit is a
-- company-wide setting the manager can change in the app (Coverage rules page), and breaking it is
-- a hard error like a missing weekly off.

-- New conflict type for a stretch of work longer than the limit. Severity "error" (hard rule).
alter type conflict_type add value if not exists 'TOO_MANY_CONSECUTIVE_DAYS';

-- Company-wide settings. `id boolean primary key check (id)` allows exactly one row: the primary
-- key rejects a second `true` and the check rejects `false`, so there is never more than one set of
-- settings. The range keeps a typo (0 or 99) from silently disabling or breaking the rule.
create table company_settings (
  id boolean primary key default true check (id),
  max_consecutive_work_days integer not null default 6
    check (max_consecutive_work_days between 2 and 14)
);
insert into company_settings default values;

-- Like every table: RLS on and no policies, so only the server (service role) can read or write it.
alter table company_settings enable row level security;

-- "Reset demo data" must also put the setting back to its default, so a demo always starts the same.
-- Same function as before, plus the one `update` before the end.
create or replace function reset_demo_data(payload jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  -- Parents before children, so every foreign key already exists when a row is inserted.
  load_order constant text[] := array[
    'pods', 'employees', 'brands', 'processes', 'brand_processes', 'assignments',
    'holidays', 'coverage_overrides', 'leaves', 'comp_offs', 'availability'
  ];
  tbl text;
  rows jsonb;
  cols text;
begin
  -- Empty every table in one statement. Inside this function it is part of the transaction, so a
  -- later failure brings the data back.
  truncate table
    conflicts, roster_entries, rosters, availability, comp_offs, leaves, coverage_overrides,
    holidays, assignments, brand_processes, processes, brands, employees, pods;

  foreach tbl in array load_order loop
    rows := coalesce(payload -> tbl, '[]'::jsonb);
    if jsonb_typeof(rows) <> 'array' then
      raise exception 'reset_demo_data: "%" must be a JSON array', tbl;
    end if;

    -- Column list = every key used by any row. format(%I) quotes identifiers, so a key can
    -- never inject SQL, and an unknown key fails as "column does not exist".
    select string_agg(distinct format('%I', key), ', ')
      into cols
      from jsonb_array_elements(rows) as r(obj), jsonb_object_keys(r.obj) as key;

    if cols is not null then
      execute format(
        'insert into %I (%s) select %s from jsonb_populate_recordset(null::%I, $1)',
        tbl, cols, cols, tbl
      ) using rows;
    end if;
  end loop;

  -- pods.lead_employee_id last: pods and employees reference each other.
  update pods
     set lead_employee_id = (lead ->> 'employee_id')::uuid
    from jsonb_array_elements(coalesce(payload -> 'pod_leads', '[]'::jsonb)) as lead
   where pods.id = (lead ->> 'pod_id')::uuid;

  -- The company setting goes back to its default (the column default, 6).
  update company_settings set max_consecutive_work_days = default;
end;
$$;
