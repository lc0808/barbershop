import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Janela do painel: sobe de baixo no celular e fica centralizada no desktop. Fecha com Esc, no fundo ou no X,
 * trava a rolagem da página e devolve o foco a quem abriu.
 */
export function AdminDialog({
  title,
  subtitle,
  closeLabel,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: ReactNode;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const opener = useRef<Element | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center sm:p-6">
      <div aria-hidden="true" className="fade-in absolute inset-0 bg-ink/45" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`sheet-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-paper p-6 pb-[max(24px,env(safe-area-inset-bottom))] sm:rounded-2xl sm:p-7 ${wide ? 'sm:max-w-[560px]' : 'sm:max-w-[460px]'}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="m-0 text-xl font-semibold break-words">
              {title}
            </h2>
            {subtitle && <p className="m-0 mt-1 text-[15px] text-muted">{subtitle}</p>}
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="press -mt-2 -mr-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-muted hover:bg-mist hover:text-ink"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
