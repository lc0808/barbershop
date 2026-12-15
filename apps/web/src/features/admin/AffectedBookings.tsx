import type { AdminBookingView, StaffUserView } from '@barbershop/contracts';
import { localDateOf } from '@barbershop/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { formatTime } from '../../lib/time';
import { shortDay } from '../../lib/timeOff';
import { RescheduleDialog } from './RescheduleDialog';

const TEXT = UI_MESSAGES.ADMIN.AFFECTED;
const SMALL_BTN = 'min-h-10 px-4 text-[14px]';

type Outcome = 'cancelled' | 'rescheduled';

/** Um agendamento afetado: quando, quem, atalho para o WhatsApp e as ações de remarcar e cancelar. */
function AffectedRow({
  booking,
  timeZone,
  professionalName,
  outcome,
  onReschedule,
  onCancelled,
}: {
  booking: AdminBookingView;
  timeZone: string;
  professionalName?: string | undefined;
  outcome: Outcome | undefined;
  onReschedule: () => void;
  onCancelled: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const cancel = useMutation({
    mutationFn: () => api.cancelBooking(booking.id),
    onSuccess: onCancelled,
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });
  const when = `${shortDay(localDateOf(Date.parse(booking.startsAt), timeZone))} · ${formatTime(booking.startsAt, timeZone)}–${formatTime(booking.endsAt, timeZone)}`;
  return (
    <li className="grid gap-3 rounded-xl border border-line bg-paper p-4 sm:flex sm:items-center">
      <div className="min-w-0 flex-1">
        <p className={`m-0 text-[15px] ${outcome ? 'text-muted line-through' : ''}`}>
          {when} · <span className="font-semibold">{booking.customer.name}</span>
          {professionalName && ` · ${professionalName}`}
        </p>
        <a
          href={`https://wa.me/${booking.customer.phone.replace(/\D/g, '')}`}
          target="_blank"
          rel="noreferrer"
          aria-label={TEXT.WHATSAPP(booking.customer.name)}
          className="text-[14px] font-semibold text-action underline-offset-4 hover:underline"
        >
          WhatsApp
        </a>
        {problem && (
          <p role="alert" className="m-0 mt-1 text-[14px] text-red">
            {problem}
          </p>
        )}
      </div>
      {outcome ? (
        <p className="m-0 text-[14px] font-semibold text-open">
          {outcome === 'cancelled' ? TEXT.CANCELLED : TEXT.RESCHEDULED}
        </p>
      ) : confirming ? (
        <div className="grid gap-2 sm:max-w-[320px]">
          <p className="m-0 text-[14px]">{UI_MESSAGES.ADMIN.CANCEL_CONFIRM}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={`${BTN_SECONDARY} ${SMALL_BTN} flex-1`}
            >
              {UI_MESSAGES.ADMIN.CANCEL_NO}
            </button>
            <button
              type="button"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
              className={`${BTN_PRIMARY} ${SMALL_BTN} flex-1`}
            >
              {UI_MESSAGES.ADMIN.CANCEL_YES}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={onReschedule} className={`${BTN_SECONDARY} ${SMALL_BTN} flex-1`}>
            {UI_MESSAGES.ADMIN.RESCHEDULE}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${BTN_SECONDARY} ${SMALL_BTN} flex-1`}
          >
            {TEXT.CANCEL}
          </button>
        </div>
      )}
    </li>
  );
}

/** Agendamentos que ficaram dentro de um bloqueio ou fora do expediente, com atalhos para resolver cada um. */
export function AffectedBookings({
  conflicts,
  user,
  timeZone,
  professionalName,
}: {
  conflicts: AdminBookingView[];
  user: StaffUserView;
  timeZone: string;
  professionalName?: ((id: string) => string) | undefined;
}) {
  const queryClient = useQueryClient();
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [moving, setMoving] = useState<AdminBookingView | null>(null);

  /** Registra o que foi feito com o agendamento e recarrega a agenda. */
  const resolve = (id: string, outcome: Outcome) => {
    setOutcomes((current) => ({ ...current, [id]: outcome }));
    void queryClient.invalidateQueries({ queryKey: ['admin', 'agenda'] });
  };

  return (
    <section aria-label={TEXT.TITLE} className="grid gap-3">
      <div>
        <h2 className="m-0 text-[18px] font-semibold">{TEXT.TITLE}</h2>
        <p className="m-0 mt-0.5 text-[15px] text-muted">{TEXT.HINT}</p>
      </div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {conflicts.map((booking) => (
          <AffectedRow
            key={booking.id}
            booking={booking}
            timeZone={timeZone}
            professionalName={professionalName?.(booking.professionalId)}
            outcome={outcomes[booking.id]}
            onReschedule={() => setMoving(booking)}
            onCancelled={() => resolve(booking.id, 'cancelled')}
          />
        ))}
      </ul>
      {moving && (
        <RescheduleDialog
          booking={moving}
          user={user}
          timeZone={timeZone}
          onClose={() => setMoving(null)}
          onDone={() => {
            resolve(moving.id, 'rescheduled');
            setMoving(null);
          }}
        />
      )}
    </section>
  );
}
