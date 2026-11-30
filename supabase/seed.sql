-- Local development only (runs on `supabase db reset`, never on a hosted
-- project). Adds a 1-minute session so you can test the full loop quickly.
update public.app_config
   set allowed_durations = '{1,25,50,90}',
       join_window_seconds = 30;
