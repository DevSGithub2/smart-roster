-- [SUPABASE · migration]
-- What: The activity_log table behind the notification bell: one row per manager action (generate,
--       validate, publish, edit a cell, assign cover, change data on a management page, reset).
-- Why:  The manager can see what changed, when, and its effect ("5 errors"), shared by everyone and
--       kept across refreshes. Written only by the server.

create table activity_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- What kind of action it was; the bell picks an icon from it.
  kind text not null check (kind in ('generate', 'validate', 'publish', 'edit', 'data', 'reset')),
  -- How it went: success (green), warning (orange, e.g. errors still open) or info (neutral).
  tone text not null default 'info' check (tone in ('info', 'success', 'warning')),
  title text not null check (char_length(title) between 1 and 200),
  detail text check (char_length(detail) <= 500),
  -- The roster month it concerns (first day of the month), so the bell can link to it. Null for
  -- changes that are not about one month (e.g. a new employee).
  month date,
  -- When the manager marked it read. Null = unread (counted on the bell).
  read_at timestamptz
);

-- The bell lists the newest first and counts unread rows.
create index activity_log_created_at_idx on activity_log (created_at desc);
create index activity_log_unread_idx on activity_log (created_at) where read_at is null;

-- Same lock as every other table: RLS on, no policies, so only the server's key can read or write.
alter table activity_log enable row level security;
