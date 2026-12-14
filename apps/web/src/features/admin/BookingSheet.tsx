import type { AdminBookingView } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { UI_MESSAGES } from '../../app/messages';
import { BTN, BTN_SECONDARY } from '../../components/ui/styles';
import { timeRange } from '../../lib/agenda';
import { api, ApiError } from '../../lib/api';
import { maskPhone } from '../../lib/customer';
import { errorMessage } from '../../lib/errors';
import { formatPrice } from '../../lib/format';
import { longDateOf } from '../../lib/time';

export type BookingOutcome = 'cancelled' | 'completed' | 'no_show';

type Action = { kind: 'cancel' } | { kind: 'status'; status: 'completed' | 'no_show' };

const LABEL = 'm-0 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase';

/** Número nacional do telefone E.164 brasileiro, formatado como (11) 98765-4321. */
function nationalPhone(phone: string): string {
  return maskPhone(phone.replace(/^\+55/, ''));
}

/**
 * Detalhes de um agendamento com as ações que o status permite: concluído e falta só depois do início,
 * cancelar com confirmação. Fecha com Esc, no fundo ou no X e devolve o foco ao cartão.
 */
export function BookingSheet({
  booking,
  timeZone,
  professionalName,
  now,
  onClose,
  onDone,
}: {
  booking: AdminBookingView;
  timeZone: string;
  professionalName: string;
  now: number;
  onClose: () => void;
  onDone: (outcome: BookingOutcome) => void;
}) {
  const opener = useRef<Element | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const action = useMutation({
    mutationFn: (next: Action) =>
      next.kind === 'cancel' ? api.cancelBooking(booking.id) : api.setBookingStatus(booking.id, next.status),
    onSuccess: (_result, next) => onDone(next.kind === 'cancel' ? 'cancelled' : next.status),
  });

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

  const active = booking.status === 'confirmed';
  const started = now >= Date.parse(booking.startsAt);
  const phoneDigits = booking.customer.phone.replace(/\D/g, '');

  return createPortal(
    <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center sm:p-6">
      <div aria-hidden="true" className="fade-in absolute inset-0 bg-ink/45" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-sheet-title"
        className="sheet-in relative max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl bg-paper p-6 pb-[max(24px,env(safe-area-inset-bottom))] sm:max-w-[460px] sm:rounded-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="booking-sheet-title" className="m-0 text-xl font-semibold break-words">
              {booking.customer.name}
            </h2>
            <p className="m-0 mt-1 text-[15px] text-muted">
              {`${longDateOf(booking.startsAt, timeZone)} · ${timeRange(booking.startsAt, booking.endsAt, timeZone)}`}
            </p>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label={UI_MESSAGES.ADMIN.DETAILS_CLOSE}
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

        <p className="m-0 mt-4 inline-flex rounded-full bg-mist px-3 py-1 text-[13px] font-semibold">
          {booking.cancelledBy
            ? UI_MESSAGES.ADMIN.CANCELLED_BY[booking.cancelledBy]
            : UI_MESSAGES.ADMIN.STATUS[booking.status]}
        </p>

        <dl className="m-0 mt-5 grid gap-4">
          <div>
            <dt className={LABEL}>{UI_MESSAGES.ADMIN.SERVICES}</dt>
            <dd className="m-0 mt-1 flex items-baseline justify-between gap-3 text-[15px]">
              <span>{booking.services.map((service) => service.name).join(' + ')}</span>
              <span className="font-semibold tabular-nums">{formatPrice(booking.priceCents)}</span>
            </dd>
          </div>
          <div>
            <dt className={LABEL}>{UI_MESSAGES.ADMIN.PROFESSIONAL}</dt>
            <dd className="m-0 mt-1 text-[15px]">{professionalName}</dd>
          </div>
          <div>
            <dt className={LABEL}>{UI_MESSAGES.ADMIN.WHATSAPP}</dt>
            <dd className="m-0 mt-1 text-[15px]">
              <a
                href={`https://wa.me/${phoneDigits}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-action underline-offset-4 hover:underline"
              >
                {nationalPhone(booking.customer.phone)}
              </a>
            </dd>
          </div>
          {booking.notes && (
            <div>
              <dt className={LABEL}>{UI_MESSAGES.ADMIN.NOTES}</dt>
              <dd className="m-0 mt-1 text-[15px] break-words">{booking.notes}</dd>
            </div>
          )}
        </dl>
        <p className="m-0 mt-4 text-[13px] text-muted">{UI_MESSAGES.ADMIN.SOURCE[booking.source]}</p>

        {action.isError && (
          <p role="alert" className="m-0 mt-5 rounded-xl border border-red/30 bg-red/[0.06] p-3 text-[15px]">
            {errorMessage(action.error instanceof ApiError ? action.error.code : 'INTERNAL')}
          </p>
        )}

        {active && !confirming && (
          <div className="mt-6 grid gap-2">
            {started && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ kind: 'status', status: 'completed' })}
                  className={`${BTN} bg-brand text-white`}
                >
                  {UI_MESSAGES.ADMIN.MARK_COMPLETED}
                </button>
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ kind: 'status', status: 'no_show' })}
                  className={BTN_SECONDARY}
                >
                  {UI_MESSAGES.ADMIN.MARK_NO_SHOW}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className={`${BTN} border border-red/40 bg-paper text-red hover:bg-red/[0.06]`}
            >
              {UI_MESSAGES.ADMIN.CANCEL}
            </button>
          </div>
        )}

        {active && confirming && (
          <div className="mt-6 rounded-xl bg-mist p-4">
            <p className="m-0 text-[15px]">{UI_MESSAGES.ADMIN.CANCEL_CONFIRM}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={action.isPending}
                onClick={() => action.mutate({ kind: 'cancel' })}
                className={`${BTN} bg-red text-white`}
              >
                {UI_MESSAGES.ADMIN.CANCEL_YES}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={BTN_SECONDARY}>
                {UI_MESSAGES.ADMIN.CANCEL_NO}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
