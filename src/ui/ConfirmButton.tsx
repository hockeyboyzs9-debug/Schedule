import { useEffect, useState, type ReactNode } from 'react';

/** A button that needs a second tap within 3s — for things that are hard to undo. */
export function ConfirmButton({ onConfirm, children, className = 'btn ghost small', confirmLabel = 'Tap again to confirm' }: { onConfirm: () => void; children: ReactNode; className?: string; confirmLabel?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      className={className}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}
