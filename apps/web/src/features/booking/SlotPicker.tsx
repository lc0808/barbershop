import type { SlotView } from '@barbershop/contracts';
import { weekdayOf } from '@barbershop/core';
import { useQueries } from '@tanstack/react-query';
import { UI_MESSAGES } from '../../app/messages';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness, useNextDayWithSlots } from '../../lib/queries';
import { groupByPeriod } from '../../lib/slots';
import { addDays, longDate, monthYear, todayIn, weekdayLong, weekdayShort } from '../../lib/time';
import { useNow } from '../../lib/useNow';

const WEEK = 7;
const DAY_MS = 86_400_000;

interface SlotPickerProps {
  serviceIds: readonly string[];
  professionalId: string;
  date: string | undefined;
  selected: string | undefined;
  onDateChange: (date: string) => void;
  onSelect: (slot: SlotView, date: string) => void;
}

/** Dias corridos entre duas datas locais "YYYY-MM-DD". */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Primeiro dia a partir de `from` (até uma semana) em que o estabelecimento abre; sem nenhum, o próprio `from`. */
function firstOpenDay(from: string, openWeekdays: ReadonlySet<number>): string {
  const days = Array.from({ length: WEEK }, (_, index) => addDays(from, index));
  return days.find((day) => openWeekdays.has(weekdayOf(day))) ?? from;
}

/** Semana navegável (de hoje até o horizonte) com a contagem de horários de cada dia e a grade do dia por período. */
export function SlotPicker({
  serviceIds,
  professionalId,
  date,
  selected,
  onDateChange,
  onSelect,
}: SlotPickerProps) {
  const now = useNow();
  const business = useBusiness();
  const timeZone = business.data?.timeZone;
  const today = timeZone ? todayIn(timeZone, now) : undefined;
  const horizon = business.data?.booking.horizonDays ?? 0;
  const lastDay = today ? addDays(today, Math.max(horizon - 1, 0)) : undefined;
  const openWeekdays = new Set(business.data?.openingHours.map((item) => item.weekday) ?? []);
  const current = date ?? (today ? firstOpenDay(today, openWeekdays) : undefined);
  const weekStart =
    today && current
      ? addDays(today, Math.floor(Math.max(daysBetween(today, current), 0) / WEEK) * WEEK)
      : undefined;
  const days =
    weekStart && lastDay
      ? Array.from({ length: WEEK }, (_, index) => addDays(weekStart, index)).filter((day) => day <= lastDay)
      : [];
  const results = useQueries({
    queries: days.map((day) => ({
      queryKey: ['slots', day, serviceIds.join(','), professionalId],
      queryFn: () => api.slots({ date: day, serviceIds, professionalId }),
      staleTime: 0,
      refetchOnMount: 'always' as const,
    })),
  });
  const currentIndex = current ? days.indexOf(current) : -1;
  const slots = currentIndex >= 0 ? results[currentIndex] : undefined;
  const empty = slots?.data?.slots.length === 0;
  const nextDay = useNextDayWithSlots(current, lastDay, serviceIds, professionalId, empty);
  const error = business.error ?? slots?.error;
  const isOpen = (day: string) =>
    business.data?.openingHours.some((item) => item.weekday === weekdayOf(day)) ?? false;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[17px] font-semibold">{weekStart ? monthYear(weekStart) : ''}</h2>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={UI_MESSAGES.FLOW.PREV_WEEK}
            disabled={!weekStart || !today || weekStart <= today}
            onClick={() => weekStart && onDateChange(addDays(weekStart, -WEEK))}
            className="press flex size-11 items-center justify-center rounded-[10px] border border-line text-ink disabled:opacity-35"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={UI_MESSAGES.FLOW.NEXT_WEEK}
            disabled={!weekStart || !lastDay || addDays(weekStart, WEEK) > lastDay}
            onClick={() => weekStart && onDateChange(addDays(weekStart, WEEK))}
            className="press flex size-11 items-center justify-center rounded-[10px] border border-line text-ink disabled:opacity-35"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div role="group" aria-label={UI_MESSAGES.FLOW.DAYS} className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {days.map((day, index) => {
          const active = day === current;
          const open = isOpen(day);
          const count = results[index]?.data?.slots.length;
          const label = !open
            ? UI_MESSAGES.FLOW.CLOSED_DAY
            : count === undefined
              ? ' '
              : count === 0
                ? UI_MESSAGES.FLOW.FULL_DAY
                : `${count} ${count === 1 ? UI_MESSAGES.FLOW.SLOT_ONE : UI_MESSAGES.FLOW.SLOT_MANY}`;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={active}
              aria-label={`${weekdayLong(weekdayOf(day))}, ${longDate(day)}, ${label.trim()}`}
              disabled={!open}
              onClick={() => onDateChange(day)}
              className={`press flex min-h-[76px] flex-col items-center justify-center rounded-xl border px-1 transition-colors duration-200 ${
                active
                  ? 'border-forest bg-forest text-white'
                  : open
                    ? 'border-line bg-paper text-ink hover:border-forest'
                    : 'border-transparent text-[#9aa3b2]'
              }`}
            >
              <span className={`text-[13px] ${active ? 'text-white/80' : ''}`}>{weekdayShort(day)}</span>
              <span className="text-xl leading-tight font-semibold">{day.slice(8)}</span>
              <span className={`text-xs ${active ? 'text-white/80' : open ? 'text-muted' : ''}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {error ? (
        <p role="alert" className="m-0 text-[15px] text-red">
          {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
        </p>
      ) : null}
      {slots?.isPending && !error ? (
        <p className="m-0 text-[15px] text-muted">{UI_MESSAGES.FLOW.LOADING}</p>
      ) : null}

      {empty && current ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-mist p-5">
          <p className="m-0 text-[15px]">{UI_MESSAGES.FLOW.NO_SLOTS_DAY}</p>
          {nextDay.data ? (
            <button
              type="button"
              onClick={() => onDateChange(nextDay.data as string)}
              className="press min-h-11 rounded-[10px] bg-forest px-5 text-[15px] font-semibold text-white"
            >
              {UI_MESSAGES.FLOW.SEE_DAY} {weekdayLong(weekdayOf(nextDay.data)).toLowerCase()},{' '}
              {longDate(nextDay.data)}
            </button>
          ) : null}
          {nextDay.data === null ? (
            <p className="m-0 text-[15px] text-muted">{UI_MESSAGES.FLOW.NO_SLOTS_SOON}</p>
          ) : null}
        </div>
      ) : null}

      {slots?.data && timeZone && current
        ? groupByPeriod(slots.data.slots, timeZone).map((group) => (
            <section key={group.period} aria-labelledby={`period-${group.period}`}>
              <h3 id={`period-${group.period}`} className="m-0 mb-3 text-[15px] font-semibold">
                {UI_MESSAGES.FLOW.PERIODS[group.period]}
              </h3>
              <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-4 xl:grid-cols-6">
                {group.slots.map((slot) => (
                  <li key={slot.startsAt}>
                    <button
                      type="button"
                      aria-pressed={slot.startsAt === selected}
                      onClick={() => onSelect(slot, current)}
                      className="slot flex min-h-12 w-full items-center justify-center rounded-[10px] border border-line bg-paper text-[15px] font-semibold text-ink"
                    >
                      {slot.time}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        : null}
    </div>
  );
}
