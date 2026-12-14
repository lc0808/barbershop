import type { SlotView } from '@barbershop/contracts';
import type { ReactNode } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness, useNextDayWithSlots, useSlots } from '../../lib/queries';
import { groupByPeriod } from '../../lib/slots';
import { addDays, formatDayMonth, todayIn, weekdayShort } from '../../lib/time';
import { useNow } from '../../lib/useNow';

export const SLOT_CLASS =
  'flex min-h-12 w-full items-center justify-center border-2 border-ink font-mono text-base font-semibold no-underline';

interface SlotPickerProps {
  serviceIds: readonly string[];
  professionalId: string;
  date: string | undefined;
  onDateChange: (date: string) => void;
  renderSlot: (slot: SlotView & { time: string }, date: string) => ReactNode;
}

/** Faixa de dias (hoje até o horizonte) e grade de horários do dia por período, no fuso da barbearia. */
export function SlotPicker({ serviceIds, professionalId, date, onDateChange, renderSlot }: SlotPickerProps) {
  const now = useNow();
  const business = useBusiness();
  const timeZone = business.data?.timeZone;
  const today = timeZone ? todayIn(timeZone, now) : undefined;
  const days = today
    ? Array.from({ length: business.data?.booking.horizonDays ?? 0 }, (_, index) => addDays(today, index))
    : [];
  const current = date ?? today;
  const slots = useSlots(current, serviceIds, professionalId);
  const empty = slots.data?.slots.length === 0;
  const nextDay = useNextDayWithSlots(current, days.at(-1), serviceIds, professionalId, empty);
  const error = business.error ?? slots.error;

  return (
    <div className="flex flex-col gap-8">
      <div
        role="group"
        aria-label={UI_MESSAGES.FLOW.DAYS}
        className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 [mask-image:linear-gradient(to_right,#000_85%,transparent)] sm:-mx-8 sm:px-8"
      >
        {days.map((day) => {
          const active = day === current;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={active}
              onClick={() => onDateChange(day)}
              className={`flex min-h-16 w-16 shrink-0 snap-start flex-col items-center justify-center border-2 border-ink font-mono ${active ? 'bg-ink text-paper' : 'bg-paper-soft text-ink'}`}
            >
              <span className="text-[12px] uppercase">{weekdayShort(day)}</span>
              <span className="text-base font-semibold">{formatDayMonth(day)}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <p role="alert" className="m-0 font-mono text-sm">
          {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
        </p>
      ) : null}
      {slots.isPending && !error ? <p className="m-0 font-mono text-sm">{UI_MESSAGES.FLOW.LOADING}</p> : null}

      {empty && current ? (
        <div className="flex flex-col items-start gap-4 border-2 border-dashed border-ink p-5">
          <p className="m-0 font-mono text-sm">{UI_MESSAGES.FLOW.NO_SLOTS_DAY}</p>
          {nextDay.data ? (
            <button
              type="button"
              onClick={() => onDateChange(nextDay.data as string)}
              className="inline-flex min-h-11 items-center bg-ink px-5 font-mono text-sm font-semibold text-paper uppercase"
            >
              {UI_MESSAGES.FLOW.SEE_DAY} {weekdayShort(nextDay.data)} {formatDayMonth(nextDay.data)}
            </button>
          ) : null}
          {nextDay.data === null ? (
            <p className="m-0 font-mono text-sm">{UI_MESSAGES.FLOW.NO_SLOTS_SOON}</p>
          ) : null}
        </div>
      ) : null}

      {slots.data && timeZone && current
        ? groupByPeriod(slots.data.slots, timeZone).map((group) => (
            <section key={group.period} aria-labelledby={`period-${group.period}`}>
              <h2
                id={`period-${group.period}`}
                className="m-0 mb-3 font-mono text-[13px] font-normal uppercase"
              >
                {UI_MESSAGES.FLOW.PERIODS[group.period]}
              </h2>
              <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-5">
                {group.slots.map((slot) => (
                  <li key={slot.startsAt}>{renderSlot(slot, current)}</li>
                ))}
              </ul>
            </section>
          ))
        : null}
    </div>
  );
}
