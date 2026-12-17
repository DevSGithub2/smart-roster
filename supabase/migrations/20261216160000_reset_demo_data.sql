-- [SUPABASE · migration]
-- reset_demo_data(payload): wipe every table and load a dataset, in ONE transaction.
--
-- Used by `npm run db:seed` and (later) the in-app "Reset demo data" action (ASSUMPTIONS P1).
-- A Postgres function runs as a single transaction, so a failed reset changes nothing instead of
-- leaving half the tables empty. The dataset is built in TypeScript (src/server/seed/buildSeed.ts),
-- which keeps it type-checked and unit-tested. This function only loads it.
--
-- payload = { "<table>": [ {column: value, ...}, ... ], ..., "pod_leads": [{pod_id, employee_id}] }
-- Only the columns present in the JSON are inserted, so omitted columns get their defaults.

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
end;
$$;

-- Destructive: never callable with the public key, only from the server (service role).
revoke all on function reset_demo_data(jsonb) from public, anon, authenticated;
grant execute on function reset_demo_data(jsonb) to service_role;
