import { createContext, useCallback, useContext, useState } from 'react';
import { cx } from './ui';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((msg, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              'animate-pop rounded-full px-5 py-3 text-sm font-semibold shadow-lift',
              t.type === 'error' ? 'bg-red-500 text-white' : 'bg-ink text-white',
            )}
          >
            {t.type === 'error' ? '😵 ' : '✨ '}{t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
