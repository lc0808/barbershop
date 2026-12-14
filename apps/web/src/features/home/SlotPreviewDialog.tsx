import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { Avatar } from '../../components/ui/Avatar';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { formatPrice } from '../../lib/format';

export interface SlotPreview {
  serviceName: string;
  durationMin: number;
  priceCents: number;
  professionalName: string;
  professionalPhoto: string | null;
  when: string;
  time: string;
  continueTo: string;
  changeTimeTo: string;
  changeProfessionalTo: string;
  changeServiceTo: string;
}

const CHANGE = 'shrink-0 text-sm font-medium text-forest underline-offset-4 hover:underline';

/** Janela que confere serviço, profissional, dia e horário antes de seguir para os dados. Cada "Alterar" abre o passo correspondente com o resto preenchido; fecha com Esc, no fundo ou no X e devolve o foco a quem abriu. */
export function SlotPreviewDialog({ preview, onClose }: { preview: SlotPreview; onClose: () => void }) {
  const opener = useRef<Element | null>(null);
  const primary = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    primary.current?.focus();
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
        aria-labelledby="slot-preview-title"
        aria-describedby="slot-preview-text"
        className="sheet-in relative w-full rounded-t-2xl bg-paper p-6 pb-[max(24px,env(safe-area-inset-bottom))] sm:max-w-[440px] sm:rounded-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="slot-preview-title" className="m-0 text-xl font-semibold">
            {UI_MESSAGES.HOME.CONFIRM_TITLE}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={UI_MESSAGES.HOME.CONFIRM_CLOSE}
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
        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <p className="m-0 text-[15px] text-muted">{preview.when}</p>
            <p className="m-0 text-[28px] leading-tight font-semibold">{preview.time}</p>
          </div>
          <Link
            to={preview.changeTimeTo}
            className={`${CHANGE} pb-1.5`}
            aria-label={UI_MESSAGES.HOME.CONFIRM_CHANGE_TIME}
          >
            {UI_MESSAGES.HOME.CONFIRM_CHANGE}
          </Link>
        </div>
        <ul className="m-0 mt-5 list-none border-t border-line p-0">
          <li className="flex items-center justify-between gap-4 border-b border-line py-3">
            <span className="sr-only">{UI_MESSAGES.BOOKING.PROFESSIONAL}: </span>
            <span className="flex items-center gap-3 font-medium">
              <Avatar name={preview.professionalName} photoUrl={preview.professionalPhoto} size={40} />
              {preview.professionalName}
            </span>
            <Link
              to={preview.changeProfessionalTo}
              className={CHANGE}
              aria-label={UI_MESSAGES.HOME.CONFIRM_CHANGE_PROFESSIONAL}
            >
              {UI_MESSAGES.HOME.CONFIRM_CHANGE}
            </Link>
          </li>
          <li className="flex items-center justify-between gap-4 border-b border-line py-3">
            <div className="min-w-0">
              <p className="m-0 font-medium">{preview.serviceName}</p>
              <p className="m-0 text-sm text-muted">
                {preview.durationMin} {UI_MESSAGES.FLOW.MINUTES}
              </p>
            </div>
            <Link
              to={preview.changeServiceTo}
              className={CHANGE}
              aria-label={UI_MESSAGES.HOME.CONFIRM_CHANGE_SERVICE}
            >
              {UI_MESSAGES.HOME.CONFIRM_CHANGE}
            </Link>
          </li>
          <li className="border-b border-line py-3">
            <Link
              to={preview.changeServiceTo}
              className="inline-flex min-h-8 items-center gap-2 text-[15px] font-medium text-forest no-underline hover:underline"
            >
              <span aria-hidden="true" className="text-lg leading-none">
                +
              </span>
              {UI_MESSAGES.HOME.CONFIRM_ADD_SERVICE}
            </Link>
          </li>
          <li className="flex justify-between gap-4 py-3 text-lg font-semibold">
            <span>{UI_MESSAGES.BOOKING.TOTAL}</span>
            <span>{formatPrice(preview.priceCents)}</span>
          </li>
        </ul>
        <p id="slot-preview-text" className="m-0 text-sm text-muted">
          {UI_MESSAGES.HOME.CONFIRM_TEXT}
        </p>
        <div className="mt-6 grid gap-3">
          <Link ref={primary} to={preview.continueTo} className={`${BTN_PRIMARY} min-h-13`}>
            {UI_MESSAGES.HOME.CONFIRM_CONTINUE}
          </Link>
          <Link to={preview.changeTimeTo} className={`${BTN_SECONDARY} min-h-13`}>
            {UI_MESSAGES.HOME.CONFIRM_BACK}
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
