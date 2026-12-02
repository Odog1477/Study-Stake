-- DEVELOPMENT ONLY. Removes the 1-minute session length added by
-- enable_one_minute_sessions.sql.
update public.app_config
   set allowed_durations = array_remove(allowed_durations, 1)
 where 1 = any(allowed_durations);
