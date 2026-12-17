-- [SUPABASE · migration]
-- Smart Roster: initial schema (CLAUDE.md §7, docs/ASSUMPTIONS.md).
--
-- Three groups of tables:
--   1. Organisation   : pods, employees, brands, processes, brand_processes, assignments
--   2. Availability   : holidays, leaves, comp_offs, availability, coverage_overrides
--   3. Roster output  : rosters, roster_entries, conflicts
--
-- Key idea (B7): the OPERATING CALENDAR lives on brand_processes (when coverage is needed),
-- the EMPLOYEE SCHEDULE lives on employees + leaves/comp_offs/availability (when a person can
-- work). The scheduling engine matches the two; neither is derived from the other.

-- ---------------------------------------------------------------------------------------------
-- Enums: fixed vocabularies the engine branches on. New values can be added later with
-- `ALTER TYPE ... ADD VALUE`, so they don't block growth (S4).
-- ---------------------------------------------------------------------------------------------
create type weekday as enum ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN');
create type employee_role as enum ('agent', 'pod_lead', 'floater');
create type calendar_rule as enum ('ALL_DAYS', 'HOLIDAYS_OFF', 'SUNDAYS_AND_HOLIDAYS_OFF', 'CUSTOM');
create type assignment_kind as enum ('primary', 'backup');
create type leave_type as enum ('planned', 'sick', 'comp_off');
create type leave_status as enum ('pending', 'approved', 'rejected');
create type roster_status as enum ('draft', 'published');
create type entry_status as enum ('WORK', 'WEEKLY_OFF', 'LEAVE', 'COMP_OFF', 'HOLIDAY', 'UNAVAILABLE');
create type conflict_severity as enum ('error', 'warning');
create type conflict_type as enum (
  'NO_COVERAGE',                  -- D1: required day, nobody assigned is available
  'UNDER_MIN_STAFF',              -- D4: some cover, but fewer than min_staff
  'OVER_CAPACITY',                -- D2: employee given more brand-processes than they can handle
  'SHIFT_CLASH',                  -- D2: employee given two different shifts on one day
  'OFF_OR_LEAVE_ON_REQUIRED_DAY', -- D3: an off/leave is the cause of a coverage gap
  'PREFERENCE_VIOLATED',          -- D6/D7: soft rule broken to satisfy a hard one
  'MULTI_BRAND_GAP'               -- D5: one person's absence leaves gaps on 2+ brands
);

-- =============================================================================================
-- 1. Organisation
-- =============================================================================================

-- Every table has `id uuid primary key default gen_random_uuid()`: a random unique id per row.
-- `created_at` records when the row was added.
create table pods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  -- FK added below, after employees exists (pods <-> employees reference each other).
  lead_employee_id uuid,
  created_at timestamptz not null default now()
);

create table employees (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text unique,
  -- restrict: a pod can't be deleted while people are still in it; move them first.
  pod_id uuid not null references pods (id) on delete restrict,
  role employee_role not null default 'agent',
  -- Employee's own schedule (E1, E2): how many offs per week (hard) and preferred days (soft).
  -- Typed columns rather than one JSON blob, so the database itself rejects bad values.
  weekly_off_count smallint not null default 1 check (weekly_off_count between 0 and 3),
  preferred_off_days weekday[] not null default '{}',
  -- Daily capacity (E5): max brand-processes one person can cover in a day.
  max_brand_processes_per_day smallint not null default 4
    check (max_brand_processes_per_day between 1 and 20),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table pods
  add constraint pods_lead_employee_id_fkey
  foreign key (lead_employee_id) references employees (id) on delete set null;

create table brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  pod_id uuid not null references pods (id) on delete restrict,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Global catalogue: CS, ACC, RET, NDR + any custom process (R6).
create table processes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z][A-Z0-9_]{1,11}$'),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

-- One row per process a brand runs. Holds that pair's OPERATING CALENDAR and coverage rule.
create table brand_processes (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands (id) on delete cascade,
  process_id uuid not null references processes (id) on delete restrict,
  calendar_rule calendar_rule not null default 'HOLIDAYS_OFF',
  -- Only used when calendar_rule = CUSTOM (C2): which weekdays it runs, and holidays off or not.
  custom_days weekday[],
  custom_holidays_off boolean not null default true,
  -- Default people needed per required day (C3).
  min_staff smallint not null default 1 check (min_staff between 0 and 50),
  -- Weekday overrides (C4), e.g. {"SAT": 2}. Shape is validated by Zod on write;
  -- here we only guarantee it's a JSON object. Date-specific overrides: coverage_overrides.
  day_rules jsonb not null default '{}' check (jsonb_typeof(day_rules) = 'object'),
  shift text not null default 'DAY' check (shift ~ '^[A-Z][A-Z0-9_]{0,15}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (brand_id, process_id),
  constraint custom_rule_needs_days check (
    calendar_rule <> 'CUSTOM' or coalesce(cardinality(custom_days), 0) > 0
  )
);

-- Who covers which brand-process. primary = normally does it, backup = pre-approved cover (R3).
create table assignments (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  brand_process_id uuid not null references brand_processes (id) on delete cascade,
  kind assignment_kind not null default 'primary',
  created_at timestamptz not null default now(),
  unique (employee_id, brand_process_id)
);

-- =============================================================================================
-- 2. Availability inputs
-- =============================================================================================

-- Company-wide public holidays (T4). Each brand-process decides via its calendar_rule.
create table holidays (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

-- Date-specific minimum staff, e.g. a sale day needs 3 (C4). Wins over day_rules and min_staff.
create table coverage_overrides (
  id uuid primary key default gen_random_uuid(),
  brand_process_id uuid not null references brand_processes (id) on delete cascade,
  date date not null,
  min_staff smallint not null check (min_staff between 0 and 50),
  note text,
  created_at timestamptz not null default now(),
  unique (brand_process_id, date)
);

-- Full-day leaves (L2). Only status = approved affects the roster (L1).
create table leaves (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  type leave_type not null default 'planned',
  status leave_status not null default 'pending',
  reason text,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- A comp-off is EARNED by working a public holiday (L5, D2) and USED by taking a day off,
-- which creates an approved comp_off leave (leave_id).
create table comp_offs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  earned_on date not null,
  reason text,
  used_on date,
  leave_id uuid references leaves (id) on delete set null,
  created_at timestamptz not null default now(),
  -- One comp-off per person per worked day, so regenerating a roster can't double-credit.
  unique (employee_id, earned_on),
  check (used_on is null or used_on > earned_on)
);

-- One-off "not available" days, e.g. training or an outage (L3).
create table availability (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  date date not null,
  available boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  unique (employee_id, date)
);

-- =============================================================================================
-- 3. Roster output
-- =============================================================================================

-- `unique` on month = at most one roster per month. The check makes sure month is the 1st.
-- One roster per month (W1). month is always the 1st of the month.
create table rosters (
  id uuid primary key default gen_random_uuid(),
  month date not null unique check (extract(day from month) = 1),
  status roster_status not null default 'draft',
  generated_at timestamptz not null default now(),
  -- Kept when an edit moves a published roster back to draft, so the UI can say
  -- "changed after publish" (W1).
  published_at timestamptz,
  published_with_errors boolean not null default false
);

-- What one employee does on one day.
create table roster_entries (
  id uuid primary key default gen_random_uuid(),
  roster_id uuid not null references rosters (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  date date not null,
  status entry_status not null,
  -- Brand-processes covered that day. An array (not a join table) because the engine always
  -- reads and writes a whole day at once. Stale ids are caught by the validator, not an FK.
  brand_process_ids uuid[] not null default '{}',
  -- Set when the manager edits the cell; regeneration keeps these (W2).
  is_manual_override boolean not null default false,
  note text,
  unique (roster_id, employee_id, date),
  -- Only a working day can cover brand-processes.
  check (status = 'WORK' or cardinality(brand_process_ids) = 0)
);

create table conflicts (
  id uuid primary key default gen_random_uuid(),
  roster_id uuid not null references rosters (id) on delete cascade,
  date date not null,
  brand_process_id uuid references brand_processes (id) on delete cascade,
  employee_id uuid references employees (id) on delete cascade,
  type conflict_type not null,
  severity conflict_severity not null,
  message text not null,
  -- Suggested fix, e.g. {"candidates":[{"employee_id":"…","reason":"backup, same pod"}]}.
  suggestion jsonb,
  created_at timestamptz not null default now()
);

-- =============================================================================================
-- Indexes: match how the app reads (a whole month at once, per roster / employee / date).
-- Postgres does not index foreign keys automatically.
-- =============================================================================================
create index employees_pod_id_idx on employees (pod_id);
create index brands_pod_id_idx on brands (pod_id);
create index brand_processes_process_id_idx on brand_processes (process_id);
create index assignments_brand_process_id_idx on assignments (brand_process_id);
create index leaves_employee_dates_idx on leaves (employee_id, start_date, end_date);
create index leaves_dates_idx on leaves (start_date, end_date) where status = 'approved';
create index comp_offs_employee_id_idx on comp_offs (employee_id);
create index availability_date_idx on availability (date);
create index coverage_overrides_date_idx on coverage_overrides (date);
create index roster_entries_roster_date_idx on roster_entries (roster_id, date);
create index roster_entries_employee_date_idx on roster_entries (employee_id, date);
create index conflicts_roster_date_idx on conflicts (roster_id, date);
create index conflicts_roster_severity_idx on conflicts (roster_id, severity);

-- =============================================================================================
-- Row Level Security (CLAUDE.md §10).
-- RLS is ON with NO policies, so the public anon key can read/write nothing. The app talks to the
-- database only from the server, with the service-role key, which bypasses RLS.
-- =============================================================================================
alter table pods enable row level security;
alter table employees enable row level security;
alter table brands enable row level security;
alter table processes enable row level security;
alter table brand_processes enable row level security;
alter table assignments enable row level security;
alter table holidays enable row level security;
alter table coverage_overrides enable row level security;
alter table leaves enable row level security;
alter table comp_offs enable row level security;
alter table availability enable row level security;
alter table rosters enable row level security;
alter table roster_entries enable row level security;
alter table conflicts enable row level security;
