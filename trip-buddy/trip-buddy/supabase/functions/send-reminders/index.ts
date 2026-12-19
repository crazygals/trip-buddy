// Trip Buddy — send-reminders Edge Function
// Called every 5 minutes by pg_cron (see 03_reminder_schedule.sql).
// Picks due reminders, emails them via Resend (or Brevo), and marks them sent/failed.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   RESEND_API_KEY   — from resend.com  (or set BREVO_API_KEY instead to use Brevo)
//   FROM_EMAIL       — optional; defaults to onboarding@resend.dev (Resend test sender)
//   FROM_NAME        — optional; defaults to "Trip Buddy"
//   SITE_URL         — optional; link in the email
// SUPABASE_URL and the service-role / secret key are provided automatically.

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY'))!,
);
const RESEND = Deno.env.get('RESEND_API_KEY');
const BREVO = Deno.env.get('BREVO_API_KEY');
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'onboarding@resend.dev';
const FROM_NAME = Deno.env.get('FROM_NAME') ?? 'Trip Buddy';
const SITE_URL = Deno.env.get('SITE_URL') ?? 'https://crazygals.github.io/trip-buddy/';
const MAX_ATTEMPTS = 3;

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

async function sendEmail(to: string[], subject: string, html: string) {
  if (BREVO) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': BREVO, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: { email: FROM_EMAIL, name: FROM_NAME }, to: to.map((email) => ({ email })), subject, htmlContent: html }),
    });
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return;
  }
  if (!RESEND) throw new Error('No RESEND_API_KEY or BREVO_API_KEY secret set');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: `${FROM_NAME} <${FROM_EMAIL}>`, to, subject, html }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

function template(r: any, trip: any) {
  const tripLabel = trip ? `${trip.cover_emoji ?? '✈️'} ${esc(trip.name)}` : 'your trip';
  return `<!doctype html><html><body style="margin:0;background:#fff7ee;font-family:Arial,Helvetica,sans-serif;color:#2b2340">
  <div style="max-width:480px;margin:0 auto;padding:28px 18px">
    <div style="background:#ff7a6b;color:#fff;border-radius:24px;padding:22px 24px">
      <div style="font-size:13px;opacity:.9;font-weight:bold;letter-spacing:.06em;text-transform:uppercase">⏰ Trip reminder</div>
      <div style="font-size:24px;font-weight:800;margin-top:6px">${esc(r.title)}</div>
      <div style="margin-top:6px;font-size:14px">${tripLabel}</div>
    </div>
    ${r.message ? `<div style="background:#fff;border-radius:20px;padding:18px 22px;margin-top:12px;font-size:15px;line-height:1.5;border:1px solid #eee">${esc(r.message).replace(/\n/g, '<br>')}</div>` : ''}
    <a href="${SITE_URL}" style="display:inline-block;margin-top:16px;background:#2b2340;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold;font-size:14px">Open Trip Buddy</a>
    <p style="font-size:12px;color:#8a8496;margin-top:22px">Sent by Trip Buddy because someone in your trip set this reminder.</p>
  </div></body></html>`;
}

Deno.serve(async () => {
  const { data: due, error } = await supabase.rpc('claim_due_reminders', { p_limit: 20 });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!due?.length) return Response.json({ processed: 0 });

  const tripIds = [...new Set(due.map((r: any) => r.trip_id))];
  const { data: trips } = await supabase.from('trips').select('id, name, cover_emoji').in('id', tripIds);
  const tripById = Object.fromEntries((trips ?? []).map((t: any) => [t.id, t]));

  const results = [];
  for (const r of due) {
    try {
      await sendEmail(r.recipients, `⏰ ${r.title}`, template(r, tripById[r.trip_id]));
      await supabase.from('reminders').update({ status: 'sent', sent_at: new Date().toISOString(), last_error: null }).eq('id', r.id);
      results.push({ id: r.id, ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await supabase.from('reminders')
        .update({ status: r.attempts >= MAX_ATTEMPTS ? 'failed' : 'pending', last_error: msg })
        .eq('id', r.id);
      results.push({ id: r.id, ok: false, error: msg });
    }
  }
  return Response.json({ processed: results.length, results });
});
