import { useEffect, useRef, useState } from 'react';
import { signedUrl } from '../lib/storage';
import { cx } from './ui';

/** Shows an image stored in the private trip-files bucket. */
export function PrivateImage({ path, alt = '', className, onClick }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (path) signedUrl(path).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [path]);
  if (!path) return null;
  if (!url) return <div className={cx('animate-pulse bg-cream', className)} />;
  return <img src={url} alt={alt} className={className} onClick={onClick} loading="lazy" />;
}

/** A button that opens the file picker (or the camera on phones). */
export function FilePick({ accept = 'image/*', capture, onFile, children, className, disabled }) {
  const ref = useRef();
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => ref.current.click()} className={className}>{children}</button>
      <input
        ref={ref} type="file" accept={accept} capture={capture} hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }}
      />
    </>
  );
}
