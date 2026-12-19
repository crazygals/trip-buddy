import { Link } from 'react-router-dom';
import { useTripCtx } from '../hooks/useTripCtx';
import { Card, PageHeader } from '../components/ui';

export default function More() {
  const { trip } = useTripCtx();
  const tiles = [
    { to: 'polls', emoji: '🗳️', title: 'Polls', text: 'Vote on plans', bg: 'bg-lavender/70' },
    { to: 'docs', emoji: '🔐', title: 'Documents', text: 'Tickets, bookings, insurance', bg: 'bg-mint/70' },
    { to: 'reminders', emoji: '⏰', title: 'Reminders', text: 'Scheduled email nudges', bg: 'bg-peach/70' },
    { to: 'recap', emoji: '🎞️', title: 'Trip recap', text: 'Stats to share', bg: 'bg-rose/60' },
    { to: 'convert', emoji: '💱', title: 'Converter', text: 'Live currency rates', bg: 'bg-butter/70' },
    trip.photo_album_url
      ? { href: trip.photo_album_url, emoji: '📸', title: 'Photo dump', text: 'Open Google Photos album ↗', bg: 'bg-sky/70' }
      : { to: 'settings', emoji: '📸', title: 'Photo dump', text: 'Add your Google Photos link', bg: 'bg-sky/70' },
    { to: 'settings', emoji: '⚙️', title: 'Trip & crew', text: 'Invite friends, payment QR', bg: 'bg-butter/40' },
  ];
  return (
    <div>
      <PageHeader title="More" emoji="🧩" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {tiles.map((t) => {
          const card = (
            <Card lift className={`flex h-40 flex-col justify-between p-5 ${t.bg}`}>
              <span className="text-4xl">{t.emoji}</span>
              <div>
                <p className="font-display text-lg font-bold">{t.title}</p>
                <p className="text-xs font-semibold text-ink/55">{t.text}</p>
              </div>
            </Card>
          );
          return t.href
            ? <a key={t.title} href={t.href} target="_blank" rel="noreferrer">{card}</a>
            : <Link key={t.title} to={`../${t.to}`} relative="path">{card}</Link>;
        })}
      </div>
    </div>
  );
}
