import { useEffect, useState } from 'react';

// A short logo intro, once per visit. Skipped for people who prefer reduced motion.
export default function Splash() {
  const [show, setShow] = useState(() => {
    try {
      if (sessionStorage.getItem('b8zl-splash')) return false;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    } catch { /* storage blocked: just show it */ }
    return true;
  });
  useEffect(() => {
    if (!show) return undefined;
    try { sessionStorage.setItem('b8zl-splash', '1'); } catch { /* ignore */ }
    const t = setTimeout(() => setShow(false), 1500);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className="splash" onClick={() => setShow(false)} aria-hidden="true">
      <img src="/logo.png" alt="" width="640" height="210" />
      <span className="splash-bar" />
    </div>
  );
}
