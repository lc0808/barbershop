import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useManagedBooking } from '../../lib/queries';
import { formatDayMonth, weekdayShort } from '../../lib/time';
import { SLOT_CLASS, SlotPicker } from './SlotPicker';

interface Choice {
  startsAt: string;
  date: string;
  time: string;
}

/** Remarcação pelo link: mesmos serviços e profissional, novo dia e horário, confirmados num botão. */
export function ReschedulePage() {
  const token = useParams().token ?? '';
  const path = `/agendamento/${encodeURIComponent(token)}`;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<Choice | null>(null);
  const query = useManagedBooking(token);
  const reschedule = useMutation({
    mutationFn: (startsAt: string) =>
      api.reschedule(token, { startsAt, professionalId: query.data?.booking.professional.id as string }),
    onSuccess: (data) => {
      queryClient.setQueryData(['booking', token], data);
      void navigate(path, { replace: true });
    },
    onError: () => {
      setChoice(null);
      void queryClient.invalidateQueries({ queryKey: ['slots'] });
    },
  });

  if (query.error) return <Navigate to={path} replace />;
  if (query.data && (!query.data.canChange || query.data.booking.status !== 'confirmed'))
    return <Navigate to={path} replace />;
  const booking = query.data?.booking;

  return (
    <StepShell
      title={UI_MESSAGES.TICKET.RESCHEDULE_TITLE}
      backTo={path}
      summary={
        booking ? (
          <button
            type="button"
            disabled={!choice || reschedule.isPending}
            onClick={() => choice && reschedule.mutate(choice.startsAt)}
            className="min-h-12 w-full bg-accent px-6 font-mono text-sm font-semibold text-ink uppercase disabled:opacity-40"
          >
            {choice
              ? `${UI_MESSAGES.TICKET.RESCHEDULE_TO} ${weekdayShort(choice.date)} ${formatDayMonth(choice.date)} · ${choice.time}`
              : UI_MESSAGES.TICKET.RESCHEDULE_PICK}
          </button>
        ) : undefined
      }
    >
      {reschedule.error ? (
        <p role="alert" className="m-0 mb-6 bg-accent p-4 font-mono text-sm text-ink">
          {errorMessage(reschedule.error instanceof ApiError ? reschedule.error.code : 'INTERNAL')}
        </p>
      ) : null}
      {booking ? (
        <SlotPicker
          serviceIds={booking.services.map((service) => service.id)}
          professionalId={booking.professional.id}
          date={params.get('data') ?? undefined}
          onDateChange={(date) => {
            setChoice(null);
            setParams({ data: date }, { replace: true });
          }}
          renderSlot={(slot, date) => {
            const selected = choice?.startsAt === slot.startsAt;
            return (
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => setChoice({ startsAt: slot.startsAt, date, time: slot.time })}
                className={`${SLOT_CLASS} ${selected ? 'bg-ink text-paper' : 'bg-paper-soft text-ink hover:bg-accent'}`}
              >
                {slot.time}
              </button>
            );
          }}
        />
      ) : (
        <p className="font-mono text-sm">{UI_MESSAGES.FLOW.LOADING}</p>
      )}
    </StepShell>
  );
}
