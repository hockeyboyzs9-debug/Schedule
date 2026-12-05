import { useNavigate } from 'react-router-dom';

/**
 * "← Back" for the top of every screen. Pass `onBack` to ask first (e.g. a game in
 * progress); otherwise it goes straight to `to`.
 */
export function BackButton({ to = '/', label = 'Back', onBack, tv = false, className = '' }: { to?: string; label?: string; onBack?: () => void; tv?: boolean; className?: string }) {
  const nav = useNavigate();
  return (
    <button
      type="button"
      className={`${tv ? 'tv-back' : 'back-btn'} ${className}`.trim()}
      data-testid="back"
      onClick={(e) => {
        e.stopPropagation();
        if (onBack) onBack();
        else nav(to);
      }}
    >
      ← {label}
    </button>
  );
}
