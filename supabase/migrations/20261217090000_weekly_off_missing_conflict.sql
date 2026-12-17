-- [SUPABASE · migration]
-- New conflict type (D6): a week where someone has fewer weekly offs than they are entitled to,
-- e.g. after a manager edits a weekly off into a working day. Severity "error" (hard rule).
alter type conflict_type add value if not exists 'WEEKLY_OFF_MISSING';
