import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Button, Card, FullSpinner } from '../components/ui';

export default function JoinPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    supabase.rpc('join_trip_by_code', { p_code: code }).then(({ data, error: err }) => {
      if (err) setError(err.message);
      else navigate(`/trip/${data}`, { replace: true });
    });
  }, [code, navigate]);

  if (!error) return <FullSpinner />;
  return (
    <div className="grid min-h-dvh place-items-center p-5">
      <Card className="max-w-sm p-7 text-center">
        <div className="mb-2 text-5xl">🧐</div>
        <p className="font-display text-xl font-bold">Couldn't join</p>
        <p className="mt-1 text-sm text-ink/60">{error}</p>
        <Link to="/"><Button className="mt-5">Back to my trips</Button></Link>
      </Card>
    </div>
  );
}
