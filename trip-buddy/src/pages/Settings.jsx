import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, LogOut, Mail, Trash2, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useTripCtx } from '../hooks/useTripCtx';
import { useToast } from '../components/Toast';
import { AVATAR_EMOJIS } from '../lib/constants';
import TripForm from '../components/TripForm';
import { Avatar, Button, Card, Field, Input, PageHeader, Sticker, cx } from '../components/ui';

export default function Settings() {
  const { trip, tripId, members, me, reloadTrip, reloadMembers } = useTripCtx();
  const { reloadProfile, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const isOwner = me?.role === 'owner';
  const [busy, setBusy] = useState(false);
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [lastInvite, setLastInvite] = useState(null);
  const [myName, setMyName] = useState(me?.display_name || '');

  const joinLink = `${window.location.origin}${window.location.pathname}#/join/${trip.join_code}`;

  async function saveTrip(values) {
    setBusy(true);
    const { error } = await supabase.from('trips').update(values).eq('id', tripId);
    setBusy(false);
    if (error) return toast(error.message, 'error');
    reloadTrip();
    toast('Trip updated');
  }

  async function invite(e) {
    e.preventDefault();
    const { error } = await supabase.rpc('invite_member', { p_trip: tripId, p_name: invName, p_email: invEmail || null });
    if (error) return toast(error.message, 'error');
    setLastInvite(invEmail ? { name: invName || invEmail, email: invEmail } : null);
    toast(invEmail ? 'Added — now send them the invite' : 'Guest added');
    setInvName('');
    setInvEmail('');
    reloadMembers();
  }

  const mailto = (inv) => `mailto:${inv.email}?subject=${encodeURIComponent(`Join "${trip.name}" on Trip Buddy ✈️`)}&body=${encodeURIComponent(
    `Hey ${inv.name}!\n\nI've added you to our trip "${trip.name}". Create an account with this email (${inv.email}) and you'll see it right away:\n${joinLink}\n\nTrip code: ${trip.join_code}`,
  )}`;

  async function saveMe(patch) {
    const { error } = await supabase.from('trip_members').update(patch).eq('id', me.id);
    if (error) return toast(error.message, 'error');
    await supabase.from('profiles').update(patch).eq('id', me.user_id);
    reloadMembers();
    reloadProfile();
  }

  async function removeMember(m) {
    if (!window.confirm(`Remove ${m.display_name} from the trip?`)) return;
    const { error } = await supabase.from('trip_members').delete().eq('id', m.id);
    if (error) return toast(error.code === '23503' ? `${m.display_name} is part of some expenses — remove those first` : error.message, 'error');
    reloadMembers();
  }

  async function leave() {
    if (!window.confirm('Leave this trip?')) return;
    const { error } = await supabase.from('trip_members').delete().eq('id', me.id);
    if (error) return toast(error.code === '23503' ? "You're part of some expenses — settle and remove them first" : error.message, 'error');
    navigate('/');
  }

  async function deleteTrip() {
    if (window.prompt(`Type the trip name to delete it forever:\n${trip.name}`) !== trip.name) return;
    const { error } = await supabase.from('trips').delete().eq('id', tripId);
    if (error) return toast(error.message, 'error');
    navigate('/');
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Trip & crew" emoji="⚙️" />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Invite */}
        <Card className="bg-lavender/50 p-5 md:col-span-2">
          <p className="font-display text-lg font-bold">Invite friends 💌</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-2xl bg-white px-4 py-2 font-display text-2xl font-extrabold tracking-[0.2em]">{trip.join_code}</span>
            <Button variant="white" size="sm" onClick={async () => { await navigator.clipboard.writeText(joinLink); toast('Invite link copied!'); }}>
              <Copy className="size-4" /> Copy invite link
            </Button>
          </div>
          <form onSubmit={invite} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="Name" required={!invEmail} />
            <Input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} placeholder="Email (optional)" />
            <Button type="submit"><UserPlus className="size-4" /> Add</Button>
          </form>
          <p className="mt-2 text-xs text-ink/55">With an email, they're linked automatically when they sign up. Without one, they're a guest you can still split bills with.</p>
          {lastInvite && (
            <a href={mailto(lastInvite)} className="mt-3 inline-flex items-center gap-2 rounded-full bg-coral px-4 py-2 text-sm font-bold text-white transition active:scale-95">
              <Mail className="size-4" /> Email {lastInvite.name} the invite
            </a>
          )}
        </Card>

        {/* Crew */}
        <Card className="p-5">
          <p className="mb-3 font-display text-lg font-bold">The crew</p>
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-2xl bg-cream p-2">
                <Avatar member={m} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{m.display_name}{m.id === me?.id && ' (you)'}</p>
                  <p className="truncate text-xs text-ink/45">{m.user_id ? 'joined' : m.invited_email ? `invited · ${m.invited_email}` : 'guest'}</p>
                </div>
                {m.role === 'owner' && <Sticker label="👑 owner" bg="bg-butter" />}
                {isOwner && m.id !== me?.id && (
                  <button onClick={() => removeMember(m)} className="rounded-full p-1.5 text-ink/35 hover:bg-red-50 hover:text-red-500" aria-label="Remove"><Trash2 className="size-4" /></button>
                )}
              </li>
            ))}
          </ul>
        </Card>

        {/* Me */}
        <Card className="p-5">
          <p className="mb-3 font-display text-lg font-bold">You</p>
          <div className="flex flex-wrap gap-1.5">
            {AVATAR_EMOJIS.map((em) => (
              <button key={em} onClick={() => saveMe({ avatar_emoji: em })}
                className={cx('grid size-10 place-items-center rounded-full text-xl transition active:scale-90', me?.avatar_emoji === em ? 'bg-butter ring-2 ring-ink' : 'bg-cream')}>{em}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); saveMe({ display_name: myName.trim() }).then(() => toast('Name saved')); }} className="mt-4 flex gap-2">
            <Field className="flex-1"><Input value={myName} onChange={(e) => setMyName(e.target.value)} required /></Field>
            <Button type="submit" variant="ghost">Save</Button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={signOut}><LogOut className="size-4" /> Sign out</Button>
            {!isOwner && <Button variant="danger" size="sm" onClick={leave}>Leave trip</Button>}
          </div>
        </Card>

        {/* Trip details */}
        <Card className="p-5 md:col-span-2">
          <p className="mb-4 font-display text-lg font-bold">Trip details ✏️</p>
          <TripForm initial={trip} onSubmit={saveTrip} busy={busy} submitLabel="Save trip" />
        </Card>

        {isOwner && (
          <Card className="border-red-100 p-5 md:col-span-2">
            <p className="font-display text-lg font-bold text-red-600">Danger zone</p>
            <p className="mt-1 text-sm text-ink/55">Deletes the trip, expenses, plan, packing list, reminders and mood board for everyone.</p>
            <Button variant="danger" className="mt-3" onClick={deleteTrip}><Trash2 className="size-4" /> Delete trip</Button>
          </Card>
        )}
      </div>
    </div>
  );
}
