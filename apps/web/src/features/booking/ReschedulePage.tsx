import type { SlotView } from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { BTN_PRIMARY } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness, useManagedBooking } from '../../lib/queries';
import { formatTime, longDateOf } from '../../lib/time';
import { SlotPicker } from './SlotPicker';

/** Remarcação pelo link: mesmos serviços e profissional, nova data e horário, confirmados no resumo. */
export function ReschedulePage() {
  const token = useParams().token ?? '';
  const path = `/agendamento/${encodeURIComponent(token)}`;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<SlotView | null>(null);
  const query = useManagedBooking(token);
  const business = useBusiness();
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
  const timeZone = query.data?.business.timeZone;
  const minutes = booking?.services.reduce((sum, service) => sum + service.durationMin, 0) ?? 0;

  return (
    <StepShell
      title={UI_MESSAGES.BOOKING.RESCHEDULE_TITLE}
      backTo={path}
      businessName={business.data?.name}
      summary={
        booking && timeZone
          ? {
              services: booking.services,
              professional: booking.professional.name,
              when: choice ? longDateOf(choice.startsAt, timeZone) : undefined,
              time: choice
                ? `${formatTime(choice.startsAt, timeZone)}–${formatTime(Date.parse(choice.startsAt) + minutes * 60_000, timeZone)}`
                : undefined,
              extra: (
                <p className="m-0 border-b border-line py-3">
                  <span className="block text-sm text-muted">{UI_MESSAGES.BOOKING.CURRENT}</span>
                  <span className="block font-medium text-muted line-through">
                    {longDateOf(booking.startsAt, timeZone)}, {formatTime(booking.startsAt, timeZone)}
                  </span>
                </p>
              ),
              action: (
                <button
                  type="button"
                  disabled={!choice || reschedule.isPending}
                  onClick={() => choice && reschedule.mutate(choice.startsAt)}
                  className={`${BTN_PRIMARY} min-h-13 w-full`}
                >
                  {choice ? UI_MESSAGES.BOOKING.RESCHEDULE_CONFIRM : UI_MESSAGES.FLOW.PICK_TIME}
                </button>
              ),
            }
          : undefined
      }
    >
      {reschedule.error ? (
        <p role="alert" className="m-0 mb-6 rounded-xl border border-red/30 bg-red/[0.06] p-4 text-[15px]">
          {errorMessage(reschedule.error instanceof ApiError ? reschedule.error.code : 'INTERNAL')}
        </p>
      ) : null}
      {booking ? (
        <SlotPicker
          serviceIds={booking.services.map((service) => service.id)}
          professionalId={booking.professional.id}
          date={params.get('data') ?? undefined}
          selected={choice?.startsAt}
          onDateChange={(date) => {
            setChoice(null);
            setParams({ data: date }, { replace: true });
          }}
          onSelect={(slot) => setChoice(slot)}
        />
      ) : (
        <p className="m-0 text-[15px] text-muted">{UI_MESSAGES.FLOW.LOADING}</p>
      )}
    </StepShell>
  );
}
