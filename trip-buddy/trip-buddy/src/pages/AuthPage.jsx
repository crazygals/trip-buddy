import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import { Button, Card, Field, Input, Segmented } from '../components/ui';

const FLOATIES = [
  { e: '✈️', c: 'left-[8%] top-[12%]', d: '0s' },
  { e: '🌴', c: 'right-[10%] top-[18%]', d: '1.2s' },
  { e: '🍜', c: 'left-[12%] bottom-[16%]', d: '2.1s' },
  { e: '📸', c: 'right-[14%] bottom-[12%]', d: '0.6s' },
  { e: '🎒', c: 'left-[45%] top-[6%]', d: '1.7s' },
];

export default function AuthPage() {
  const { user } = useAuth();
  const location = useLocation();
  const toast = useToast();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkInbox, setCheckInbox] = useState(false);

  if (user) return <Navigate to={location.state?.from || '/'} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast(error.message, 'error');
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name.trim() },
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (error) toast(error.message, 'error');
      else if (!data.session) setCheckInbox(true); // email confirmation is on
    }
    setBusy(false);
  }

  async function forgot() {
    if (!email) return toast('Type your email first', 'error');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    toast(error ? error.message : 'Reset link sent — check your inbox', error ? 'error' : 'ok');
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden p-5">
      {FLOATIES.map((f) => (
        <span key={f.e} className={`pointer-events-none absolute hidden animate-float text-5xl sm:block ${f.c}`} style={{ animationDelay: f.d }}>
          {f.e}
        </span>
      ))}

      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid size-20 -rotate-6 place-items-center rounded-[1.75rem] bg-coral text-4xl shadow-lift">🧳</div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Trip Buddy</h1>
          <p className="mt-1 font-hand text-2xl text-ink/60">plan it · split it · pack it</p>
        </div>

        <Card className="p-6">
          {checkInbox ? (
            <div className="py-4 text-center">
              <div className="mb-2 text-4xl">💌</div>
              <p className="font-display text-lg font-bold">Check your inbox</p>
              <p className="mt-1 text-sm text-ink/60">Tap the confirmation link we sent to <b>{email}</b>, then come back and sign in.</p>
              <Button variant="ghost" className="mt-5" onClick={() => { setCheckInbox(false); setMode('signin'); }}>Back to sign in</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Segmented
                className="w-full"
                value={mode}
                onChange={setMode}
                options={[{ value: 'signin', label: 'Sign in' }, { value: 'signup', label: 'Create account' }]}
              />
              {mode === 'signup' && (
                <Field label="Your name">
                  <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="What friends call you" />
                </Field>
              )}
              <Field label="Email">
                <Input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" />
              </Field>
              <Field label="Password">
                <Input
                  required type="password" minLength={6}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters"
                />
              </Field>
              <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>
                {mode === 'signin' ? "Let's go ✈️" : 'Create account 🎉'}
              </Button>
              {mode === 'signin' && (
                <button type="button" onClick={forgot} className="w-full text-center text-sm font-semibold text-ink/50 hover:text-ink">
                  Forgot password?
                </button>
              )}
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
