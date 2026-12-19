import { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';
import { pastelFor } from '../lib/constants';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Card({ className = '', lift = false, as: Tag = 'div', ...p }) {
  return (
    <Tag
      className={cx(
        'rounded-3xl border border-ink/[0.07] bg-white shadow-soft',
        lift && 'transition duration-300 hover:-translate-y-1 hover:shadow-lift',
        className,
      )}
      {...p}
    />
  );
}

const VARIANTS = {
  primary: 'bg-ink text-white hover:bg-ink/90',
  coral: 'bg-coral text-white hover:brightness-105 shadow-[0_10px_24px_-10px_rgb(255_122_107/0.9)]',
  ghost: 'bg-ink/5 text-ink hover:bg-ink/10',
  white: 'bg-white text-ink border border-ink/10 hover:bg-cream',
  danger: 'bg-red-50 text-red-600 hover:bg-red-100',
};
const SIZES = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5',
  lg: 'h-13 px-7 text-lg',
  icon: 'size-10 justify-center',
  iconSm: 'size-8 justify-center',
};

export function Button({ variant = 'primary', size = 'md', className = '', loading = false, children, disabled, ...p }) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 select-none items-center gap-2 rounded-full font-semibold transition duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant], SIZES[size], className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export const inputCls =
  'rounded-2xl border border-ink/10 bg-cream/60 px-4 outline-none transition placeholder:text-ink/35 focus:border-coral focus:bg-white focus:ring-4 focus:ring-coral/15';

export function Field({ label, hint, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1.5 block text-sm font-semibold text-ink/70">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/50">{hint}</span>}
    </label>
  );
}
// width/height defaults only apply when the caller didn't pass their own w-*/h-*
const sized = (c = '') => cx(inputCls, !/(^|\s)w-/.test(c) && 'w-full', !/(^|\s)h-/.test(c) && 'h-11', c);
export const Input = (p) => <input {...p} className={sized(p.className)} />;
export const Textarea = (p) => <textarea rows={3} {...p} className={sized(cx('h-auto py-3', p.className))} />;
export const Select = ({ children, ...p }) => (
  <select {...p} className={sized(cx('cursor-pointer pr-3', p.className))}>{children}</select>
);

export function Sticker({ emoji, label, bg = 'bg-butter', size = 'sm', tilt = true, className }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-ink/10 font-semibold shadow-[0_2px_0_rgb(43_35_64/0.12)]',
        tilt && '-rotate-2',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        bg, className,
      )}
    >
      {emoji && <span>{emoji}</span>}
      {label && <span>{label}</span>}
    </span>
  );
}

export function Avatar({ member, size = 'md', className }) {
  const s = { xs: 'size-6 text-xs', sm: 'size-7 text-sm', md: 'size-9 text-lg', lg: 'size-12 text-2xl' }[size];
  return (
    <span
      title={member?.display_name}
      className={cx('inline-grid shrink-0 place-items-center rounded-full border-2 border-white', pastelFor(member?.id), s, className)}
    >
      {member?.avatar_emoji || '🙂'}
    </span>
  );
}

export function AvatarStack({ members = [], max = 5, size = 'sm' }) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((m) => <Avatar key={m.id} member={m} size={size} />)}
      {extra > 0 && (
        <span className="inline-grid size-7 place-items-center rounded-full border-2 border-white bg-ink text-[10px] font-bold text-white">+{extra}</span>
      )}
    </div>
  );
}

export function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cx('inline-flex rounded-full bg-ink/5 p-1', className)}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-9 flex-1 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition active:scale-95',
            value === o.value ? 'bg-white text-ink shadow-soft' : 'text-ink/55 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition active:scale-95',
        active ? 'border-ink bg-ink text-white' : 'border-ink/10 bg-white text-ink/70 hover:border-ink/30',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 animate-fade bg-ink/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92dvh] w-full animate-sheet overflow-y-auto rounded-t-[2rem] bg-white p-5 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-lg sm:rounded-[2rem] sm:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/15 sm:hidden" />
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold">{title}</h3>
          <Button variant="ghost" size="iconSm" onClick={onClose} aria-label="Close"><X className="size-4" /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Progress({ value, className, color = 'bg-coral' }) {
  return (
    <div className={cx('h-3 overflow-hidden rounded-full bg-ink/[0.07]', className)}>
      <div className={cx('h-full rounded-full transition-all duration-700 ease-out', color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 76, stroke = 9, color = '#ff7a6b', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(43 35 64 / .08)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)}
          style={{ transition: 'stroke-dashoffset .8s ease' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Empty({ emoji = '🌈', title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 animate-float text-5xl">{emoji}</div>
      <p className="font-display text-lg font-bold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-ink/55">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, emoji, subtitle, right }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
          {title} {emoji && <span className="inline-block -rotate-6">{emoji}</span>}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-ink/55">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Fab({ onClick, children, label }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-5 z-30 flex h-14 items-center gap-2 rounded-full bg-coral px-5 font-bold text-white shadow-[0_14px_30px_-10px_rgb(255_122_107/0.95)] transition hover:-translate-y-0.5 active:scale-95 md:right-8"
    >
      {children}
    </button>
  );
}

export function FullSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="animate-float text-5xl">🧳</div>
    </div>
  );
}
