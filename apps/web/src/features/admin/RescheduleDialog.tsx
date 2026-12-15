import type { AdminBookingView, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, FIELD } from '../../components/ui/styles';
import { timeRange } from '../../lib/agenda';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useProfessionals } from '../../lib/queries';
import { localDateOf } from '@barbershop/core';
import { AdminDialog } from './AdminDialog';
import { ADMIN_SLOTS_KEY } from './adminKeys';
import { SlotChooser } from './SlotChooser';

const CONFLICTS = new Set(['SLOT_TAKEN', 'SLOT_UNAVAILABLE']);

/** Remarcação pela equipe: mesmo serviço, outro horário livre e, para o admin, outro profissional. */
export function RescheduleDialog({
  booking,
  user,
  timeZone,
  onClose,
  onDone,
}: {
  booking: AdminBookingView;
  user: StaffUserView;
  timeZone: string;
  onClose: () => void;
  onDone: (date: string) => void;
}) {
  const ids = useId();
  const queryClient = useQueryClient();
  const professionals = useProfessionals();
  const serviceIds = booking.services.map((service) => service.id);
  const [professionalId, setProfessionalId] = useState(booking.professionalId);
  const [date, setDate] = useState(localDateOf(Date.parse(booking.startsAt), timeZone));
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const eligible = (professionals.data?.professionals ?? []).filter((professional) =>
    serviceIds.every((id) => professional.serviceIds.includes(id)),
  );
  const move = useMutation({
    mutationFn: (next: string) => api.rescheduleBooking(booking.id, { startsAt: next, professionalId }),
    onSuccess: () => onDone(date),
    onError: (error) => {
      if (error instanceof ApiError && CONFLICTS.has(error.code)) {
        setStartsAt(null);
        void queryClient.invalidateQueries({ queryKey: ADMIN_SLOTS_KEY });
      }
    },
  });

  return (
    <AdminDialog
      title={UI_MESSAGES.ADMIN.RESCHEDULE}
      subtitle={`${booking.customer.name} · ${timeRange(booking.startsAt, booking.endsAt, timeZone)}`}
      closeLabel={UI_MESSAGES.ADMIN.RESCHEDULE_CLOSE}
      onClose={onClose}
      wide
    >
      <div className="mt-5 grid gap-5">
        {user.role === 'admin' && eligible.length > 1 && (
          <div className="grid gap-2">
            <label htmlFor={`${ids}-professional`} className="text-sm font-semibold">
              {UI_MESSAGES.ADMIN.PROFESSIONAL}
            </label>
            <select
              id={`${ids}-professional`}
              value={professionalId}
              onChange={(event) => {
                setProfessionalId(event.target.value);
                setStartsAt(null);
              }}
              className={FIELD}
            >
              {eligible.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <SlotChooser
          date={date}
          onDateChange={(next) => {
            setDate(next);
            setStartsAt(null);
          }}
          serviceIds={serviceIds}
          professionalId={professionalId}
          excludeBookingId={booking.id}
          timeZone={timeZone}
          selected={startsAt}
          onSelect={setStartsAt}
        />
        {move.isError && (
          <p role="alert" className="m-0 rounded-xl border border-red/30 bg-red/[0.06] p-3 text-[15px]">
            {errorMessage(move.error instanceof ApiError ? move.error.code : 'INTERNAL')}
          </p>
        )}
        <button
          type="button"
          disabled={!startsAt || move.isPending}
          onClick={() => startsAt && move.mutate(startsAt)}
          className={`${BTN_PRIMARY} w-full`}
        >
          {move.isPending ? UI_MESSAGES.ADMIN.SAVING : UI_MESSAGES.ADMIN.RESCHEDULE_CONFIRM}
        </button>
      </div>
    </AdminDialog>
  );
}
