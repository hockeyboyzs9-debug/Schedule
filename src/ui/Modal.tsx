import { useEffect, useRef, type ReactNode } from 'react';

export type ModalAction = { label: string; onClick: () => void; kind?: 'primary' | 'danger' | 'ghost'; testId?: string };

/** A pop-up asking the host to confirm something. `tv` makes it big enough to read across a room. */
export function Modal({ title, children, actions, onClose, tv = false }: { title: string; children?: ReactNode; actions: ModalAction[]; onClose: () => void; tv?: boolean }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className={`modal-back ${tv ? 'tv' : ''}`} onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children && <div className="modal-body">{children}</div>}
        <div className="modal-actions">
          {actions.map((a, i) => (
            <button
              key={a.label}
              ref={i === 0 ? first : undefined}
              className={`btn ${a.kind === 'primary' ? 'primary' : a.kind === 'danger' ? 'danger' : 'ghost'}`}
              data-testid={a.testId}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
