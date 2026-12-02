-- DEVELOPMENT ONLY. Never run against production, and never move into
-- supabase/migrations/ (migrations run on every environment).
-- Adds a 1-minute session length so a full staked session can be tested
-- quickly. Changes app_config.allowed_durations only; every other rule
-- (server timer, stakes, check-ins, payouts) is untouched.
-- Undo: supabase/dev/disable_one_minute_sessions.sql
update public.app_config
   set allowed_durations = array(select distinct d from unnest(allowed_durations || 1) d order by d)
 where not (1 = any(allowed_durations));
