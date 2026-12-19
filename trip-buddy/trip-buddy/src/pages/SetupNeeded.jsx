import { Card } from '../components/ui';

export default function SetupNeeded() {
  return (
    <div className="grid min-h-dvh place-items-center p-5">
      <Card className="max-w-md p-7 text-center">
        <div className="mb-3 text-5xl">🔑</div>
        <h1 className="font-display text-2xl font-extrabold">Almost there!</h1>
        <p className="mt-2 text-sm text-ink/60">
          Add your Supabase keys to a <code className="rounded bg-cream px-1.5">.env</code> file
          (copy <code className="rounded bg-cream px-1.5">.env.example</code>) or set them as GitHub
          repository secrets, then rebuild.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-2xl bg-ink p-4 text-left text-xs text-white">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...`}
        </pre>
      </Card>
    </div>
  );
}
