import { Link } from 'react-router-dom';
import { useTripCtx } from '../hooks/useTripCtx';
import { Card, PageHeader } from '../components/ui';

export default function More() {
  const { trip } = useTripCtx();
  const tiles = [
    { to: 'reminders', emoji: '⏰', title: 'Reminders', text: 'Scheduled email nudges', bg: 'bg-peach/70' },
    { to: 'convert', emoji: '💱', title: 'Converter', text: 'Live currency rates', bg: 'bg-butter/70' },
    trip.photo_album_url
      ? { href: trip.photo_album_url, emoji: '📸', title: 'Photo dump', text: 'Open Google Photos album ↗', bg: 'bg-sky/70' }
      : { to: 'settings', emoji: '📸', title: 'Photo dump', text: 'Add your Google Photos link', bg: 'bg-sky/70' },
    { to: 'settings', emoji: '⚙️', title: 'Trip & crew', text: 'Invite friends, edit details', bg: 'bg-lavender/70' },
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
