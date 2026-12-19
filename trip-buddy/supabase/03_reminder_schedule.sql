-- =====================================================================
--  TRIP BUDDY — run the send-reminders Edge Function every 5 minutes
--  Run AFTER the function is deployed (with "Verify JWT" turned OFF).
--  Replace the project ref below if you use a different project.
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- remove an older copy of the job if you re-run this file
select cron.unschedule(jobid) from cron.job where jobname = 'send-reminders';

select cron.schedule(
  'send-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url     := 'https://lhoguappdzzknocqrngz.supabase.co/functions/v1/send-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body    := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

-- Check it later with:
--   select * from cron.job_run_details order by start_time desc limit 5;
