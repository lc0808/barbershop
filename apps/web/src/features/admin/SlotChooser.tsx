import { useQuery } from '@tanstack/react-query';
import { UI_MESSAGES } from '../../app/messages';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { ADMIN_SLOTS_KEY } from './adminKeys';
import { addDays, formatTime, longDate, weekdayShort } from '../../lib/time';

const DAY_BTN =
  'press inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-paper text-ink hover:border-ink/30';

/** Dia e horários livres para a equipe (sem antecedência mínima; ao remarcar, sem contar o próprio agendamento). */
export function SlotChooser({
  date,
  onDateChange,
  serviceIds,
  professionalId,
  excludeBookingId,
  timeZone,
  selected,
  onSelect,
}: {
  date: string;
  onDateChange: (date: string) => void;
  serviceIds: readonly string[];
  professionalId: string | null;
  excludeBookingId?: string | undefined;
  timeZone: string;
  selected: string | null;
  onSelect: (startsAt: string) => void;
}) {
  const ready = serviceIds.length > 0 && Boolean(professionalId);
  const slots = useQuery({
    queryKey: [...ADMIN_SLOTS_KEY, date, serviceIds.join(','), professionalId, excludeBookingId],
    queryFn: () =>
      api.adminSlots({ date, serviceIds, professionalId: professionalId ?? '', excludeBookingId }),
    enabled: ready,
  });
  return (
    <fieldset className="m-0 grid min-w-0 gap-3 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-semibold">{UI_MESSAGES.ADMIN.TIME}</legend>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={UI_MESSAGES.ADMIN.PREVIOUS_DAY}
          onClick={() => onDateChange(addDays(date, -1))}
          className={DAY_BTN}
        >
          <Arrow d="M15 6l-6 6 6 6" />
        </button>
        <p className="m-0 flex-1 text-center text-[15px] font-semibold" aria-live="polite">
          {`${weekdayShort(date)}, ${longDate(date)}`}
        </p>
        <button
          type="button"
          aria-label={UI_MESSAGES.ADMIN.NEXT_DAY}
          onClick={() => onDateChange(addDays(date, 1))}
          className={DAY_BTN}
        >
          <Arrow d="M9 6l6 6-6 6" />
        </button>
      </div>
      {!ready && <p className="m-0 text-[14px] text-muted">{UI_MESSAGES.ADMIN.PICK_FIRST}</p>}
      {ready && slots.isPending && <p className="m-0 text-[14px] text-muted">{UI_MESSAGES.ADMIN.LOADING}</p>}
      {slots.isError && (
        <p className="m-0 text-[14px] text-red">
          {errorMessage(slots.error instanceof ApiError ? slots.error.code : 'INTERNAL')}
        </p>
      )}
      {slots.data && slots.data.slots.length === 0 && (
        <p className="m-0 text-[14px] text-muted">{UI_MESSAGES.ADMIN.NO_SLOTS}</p>
      )}
      {slots.data && slots.data.slots.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
          {slots.data.slots.map((slot) => (
            <button
              key={slot.startsAt}
              type="button"
              aria-pressed={selected === slot.startsAt}
              onClick={() => onSelect(slot.startsAt)}
              className="slot press min-h-11 rounded-[10px] border border-line bg-paper text-[15px] font-semibold tabular-nums"
            >
              {formatTime(slot.startsAt, timeZone)}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/** Seta dos botões de dia. */
function Arrow({ d }: { d: string }) {
  return (
    <svg
      className="shrink-0"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
