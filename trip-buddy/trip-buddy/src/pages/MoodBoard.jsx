import { useEffect, useRef, useState } from 'react';

// Simple masonry: deal items round-robin into 2 / 3 / 4 columns by screen width
function useColumnCount() {
  const get = () => (window.innerWidth >= 1024 ? 4 : window.innerWidth >= 768 ? 3 : 2);
  const [n, setN] = useState(get);
  useEffect(() => {
    const onResize = () => setN(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return n;
}
import { ImagePlus, Link2, Palette, StickyNote, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTripCtx } from '../hooks/useTripCtx';
import { useTripTable } from '../hooks/useTripTable';
import { useToast } from '../components/Toast';
import { domainOf } from '../lib/format';
import { Button, Card, Empty, Field, Input, PageHeader, Sheet, Textarea, cx } from '../components/ui';

const NOTE_COLORS = ['#FFE991', '#FFC2D6', '#A8ECD0', '#B3DCFF', '#D4C6FF', '#FFD8C2'];
const TILTS = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-0'];

export default function MoodBoard() {
  const { tripId } = useTripCtx();
  const toast = useToast();
  const { rows: items } = useTripTable('mood_board_items', tripId, { order: 'created_at', ascending: false });
  const [urls, setUrls] = useState({});
  const [sheet, setSheet] = useState(null); // 'link' | 'note' | 'color'
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef();
  const colCount = useColumnCount();

  // Private bucket → short-lived signed URLs for images
  useEffect(() => {
    const paths = items.filter((i) => i.kind === 'image' && i.image_path && !urls[i.image_path]).map((i) => i.image_path);
    if (!paths.length) return;
    supabase.storage.from('mood-board').createSignedUrls(paths, 60 * 60).then(({ data }) => {
      if (data) setUrls((u) => ({ ...u, ...Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])) }));
    });
  }, [items, urls]);

  async function upload(e) {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    for (const file of files) {
      if (file.size > 8 * 1024 * 1024) { toast(`${file.name} is over 8 MB`, 'error'); continue; }
      const ext = file.name.split('.').pop();
      const path = `${tripId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('mood-board').upload(path, file, { contentType: file.type });
      if (error) { toast(error.message, 'error'); continue; }
      await supabase.from('mood_board_items').insert({ trip_id: tripId, kind: 'image', image_path: path });
    }
    setUploading(false);
  }

  async function remove(item) {
    if (item.image_path) await supabase.storage.from('mood-board').remove([item.image_path]);
    await supabase.from('mood_board_items').delete().eq('id', item.id);
  }

  return (
    <div>
      <PageHeader title="Mood board" emoji="🌈" subtitle="Pin the vibes: photos, reels, cafés, colours." />

      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4">
        <Button variant="coral" size="sm" loading={uploading} onClick={() => fileRef.current.click()}><ImagePlus className="size-4" /> Photo</Button>
        <Button variant="white" size="sm" onClick={() => setSheet('link')}><Link2 className="size-4" /> Link</Button>
        <Button variant="white" size="sm" onClick={() => setSheet('note')}><StickyNote className="size-4" /> Note</Button>
        <Button variant="white" size="sm" onClick={() => setSheet('color')}><Palette className="size-4" /> Colour</Button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={upload} />
      </div>

      <div className="flex items-start gap-3">
        {Array.from({ length: colCount }, (_, c) => (
          <div key={c} className="flex min-w-0 flex-1 flex-col gap-3">
        {items.filter((_, i) => i % colCount === c).map((it, j) => { const i = j * colCount + c; return (
          <div key={it.id} className={cx('group relative transition duration-300 hover:z-10 hover:rotate-0 hover:scale-[1.03]', TILTS[i % TILTS.length])}>
            <button onClick={() => remove(it)} aria-label="Remove"
              className="absolute -right-2 -top-2 z-10 grid size-7 place-items-center rounded-full bg-ink text-white shadow-soft transition md:opacity-0 md:group-hover:opacity-100">
              <X className="size-3.5" />
            </button>

            {it.kind === 'image' && (
              <Card className="overflow-hidden p-2 pb-3">
                {urls[it.image_path]
                  ? <img src={urls[it.image_path]} alt={it.caption || ''} className="w-full rounded-2xl" loading="lazy" />
                  : <div className="aspect-square animate-pulse rounded-2xl bg-cream" />}
                {it.caption && <p className="mt-2 px-1 font-hand text-xl leading-tight">{it.caption}</p>}
              </Card>
            )}

            {it.kind === 'link' && (
              <a href={it.url} target="_blank" rel="noreferrer">
                <Card className="p-4">
                  <div className="flex items-center gap-2">
                    <img src={`https://www.google.com/s2/favicons?domain=${domainOf(it.url)}&sz=64`} alt="" className="size-6 rounded" />
                    <span className="truncate text-xs font-bold text-ink/50">{domainOf(it.url)}</span>
                  </div>
                  <p className="mt-2 font-display font-bold leading-snug">{it.caption || it.url}</p>
                  <span className="mt-2 inline-block text-xs font-bold text-coral">Open ↗</span>
                </Card>
              </a>
            )}

            {it.kind === 'note' && (
              <div className="rounded-3xl p-5 shadow-soft" style={{ background: it.color || NOTE_COLORS[0] }}>
                <p className="whitespace-pre-line font-hand text-2xl leading-tight">{it.caption}</p>
              </div>
            )}

            {it.kind === 'color' && (
              <Card className="overflow-hidden p-2">
                <div className="aspect-[4/3] rounded-2xl" style={{ background: it.color }} />
                <p className="mt-2 px-1 text-sm font-bold">{it.caption || 'Colour'} <span className="font-mono text-xs text-ink/45">{it.color}</span></p>
              </Card>
            )}
          </div>
        ); })}
          </div>
        ))}
      </div>
      {items.length === 0 && <Empty emoji="📌" title="Blank canvas" text="Drop in screenshots, TikToks, café IG pages or a colour palette for outfit coordination." />}

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={{ link: 'Pin a link 🔗', note: 'Sticky note 📝', color: 'Add a colour 🎨' }[sheet] || ''}>
        {sheet && <PinForm kind={sheet} onDone={() => setSheet(null)} />}
      </Sheet>
    </div>
  );
}

function PinForm({ kind, onDone }) {
  const { tripId } = useTripCtx();
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [color, setColor] = useState(kind === 'color' ? '#FF7A6B' : NOTE_COLORS[0]);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from('mood_board_items').insert({
      trip_id: tripId, kind, url: kind === 'link' ? url.trim() : null, caption: caption.trim() || null, color: kind === 'link' ? null : color,
    });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {kind === 'link' && <Field label="Link"><Input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.tiktok.com/..." /></Field>}
      {kind === 'note' ? (
        <>
          <Textarea required rows={4} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Matching outfits on day 2 👗" className="font-hand text-2xl" style={{ background: color }} />
          <div className="flex gap-2">
            {NOTE_COLORS.map((c) => (
              <button type="button" key={c} onClick={() => setColor(c)} className={cx('size-9 rounded-full border-2 transition active:scale-90', color === c ? 'scale-110 border-ink' : 'border-white')} style={{ background: c }} aria-label={c} />
            ))}
          </div>
        </>
      ) : (
        <Field label={kind === 'link' ? 'Title' : 'Name'}>
          <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={kind === 'link' ? 'That rooftop bar' : 'Sunset coral'} />
        </Field>
      )}
      {kind === 'color' && (
        <div className="flex items-center gap-3">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-16 cursor-pointer rounded-2xl border-0 bg-transparent" />
          <span className="font-mono text-sm">{color}</span>
        </div>
      )}
      <Button type="submit" variant="coral" size="lg" className="w-full justify-center" loading={busy}>Pin it 📌</Button>
    </form>
  );
}
