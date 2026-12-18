-- [SUPABASE · migration]
-- Fix: "Reset demo data" failed with "UPDATE requires a WHERE clause".
--
-- 20261218150000_work_run_limit.sql added a line to reset_demo_data that updates the single
-- company_settings row without a WHERE. The database refuses any UPDATE without one (a guard against
-- changing every row by accident), so the whole reset was rolled back. A local test database does
-- not enforce that guard, which is why it was not caught before the migration was applied.
-- The only change below is `where id` on that update (the table holds exactly one row, whose id is
-- true); everything else is the same function as before.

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
  update company_settings set max_consecutive_work_days = default where id;
end;
$$;
