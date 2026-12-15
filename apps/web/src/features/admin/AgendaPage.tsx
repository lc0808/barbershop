import type { AdminTimeOffView, StaffUserView } from '@barbershop/contracts';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { visibleBookings } from '../../lib/agenda';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness } from '../../lib/queries';
import { addDays, longDate, todayIn, weekdayLong } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { weekdayOf } from '@barbershop/core';
import { AdminHeader } from './AdminHeader';
import { BookingSheet, type BookingOutcome } from './BookingSheet';
import { NewBookingDialog } from './NewBookingDialog';
import { RescheduleDialog } from './RescheduleDialog';
import { DayColumns } from './DayColumns';
import { DayList } from './DayList';
import { TimeOffSheet } from './TimeOffSheet';
import { TIME_OFF_KEY } from './adminKeys';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ICON_BTN =
  'press inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-paper text-ink hover:border-ink/30';

/** Painel: agenda do dia escolhido (hoje por padrão), em colunas no desktop e em lista no celular. */
export function AgendaPage({ user }: { user: StaffUserView }) {
  const business = useBusiness();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const [showCancelled, setShowCancelled] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<'details' | 'new' | 'reschedule' | null>(null);
  const [notice, setNotice] = useState<BookingOutcome | 'time_off_deleted' | null>(null);
  const [block, setBlock] = useState<{ value: AdminTimeOffView; who: string } | null>(null);
  const queryClient = useQueryClient();
  const closeSheet = useCallback(() => {
    setSelectedId(null);
    setPanel(null);
  }, []);
  const select = useCallback((id: string) => {
    setSelectedId(id);
    setPanel('details');
  }, []);
  const selectBlock = useCallback((value: AdminTimeOffView, who: string) => {
    setBlock({ value, who: value.professionalId === null ? UI_MESSAGES.ADMIN.TIME_OFF_PAGE.BUSINESS : who });
  }, []);
  const finish = useCallback(
    (outcome: BookingOutcome | 'time_off_deleted') => {
      setSelectedId(null);
      setPanel(null);
      setNotice(outcome);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'agenda'] });
    },
    [queryClient],
  );
  const timeZone = business.data?.timeZone;
  const today = timeZone ? todayIn(timeZone, now) : undefined;
  const requested = params.get('data');
  const date = requested && DATE_PATTERN.test(requested) ? requested : today;
  const agenda = useQuery({
    queryKey: ['admin', 'agenda', date],
    queryFn: () => api.agenda(date ?? ''),
    enabled: Boolean(date),
    placeholderData: keepPreviousData,
  });

  /** Troca o dia mostrado, guardando-o na URL. */
  const goTo = (next: string) => {
    setNotice(null);
    setParams(next === today ? {} : { data: next });
  };

  const bookings = agenda.data
    ? visibleBookings(agenda.data.bookings, { showCancelled, professionalId: null })
    : [];
  const selected = agenda.data?.bookings.find((booking) => booking.id === selectedId);
  const active = agenda.data?.bookings.filter((booking) => booking.status !== 'cancelled').length ?? 0;

  return (
    <div className="min-h-dvh bg-mist">
      <AdminHeader user={user} />
      <main className="mx-auto grid w-full max-w-[1440px] gap-4 px-4 pt-5 pb-44 sm:px-6 lg:pb-8">
        {date && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
              <h1 className="m-0 text-[24px] leading-tight font-semibold tracking-tight sm:text-[28px]">
                {`${weekdayLong(weekdayOf(date))}, ${longDate(date)}`}
              </h1>
              {agenda.data && (
                <p className="m-0 mt-1 text-[14px] text-muted">{UI_MESSAGES.ADMIN.DAY_SUMMARY(active)}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={UI_MESSAGES.ADMIN.PREVIOUS_DAY}
                onClick={() => goTo(addDays(date, -1))}
                className={ICON_BTN}
              >
                <Chevron direction="left" />
              </button>
              <button
                type="button"
                onClick={() => today && goTo(today)}
                disabled={date === today}
                className={`${BTN_SECONDARY} min-h-11 px-4`}
              >
                {UI_MESSAGES.ADMIN.TODAY}
              </button>
              <button
                type="button"
                aria-label={UI_MESSAGES.ADMIN.NEXT_DAY}
                onClick={() => goTo(addDays(date, 1))}
                className={ICON_BTN}
              >
                <Chevron direction="right" />
              </button>
            </div>
            <label className="flex w-full items-center gap-2 text-[14px] sm:w-auto">
              <input
                type="checkbox"
                checked={showCancelled}
                onChange={(event) => setShowCancelled(event.target.checked)}
                className="size-5 accent-[var(--color-brand)]"
              />
              {UI_MESSAGES.ADMIN.SHOW_CANCELLED}
            </label>
            <div className="fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 lg:static">
              <button
                type="button"
                onClick={() => setPanel('new')}
                className={`${BTN_PRIMARY} w-full shadow-lg lg:shadow-none`}
              >
                {UI_MESSAGES.ADMIN.NEW_BOOKING}
              </button>
            </div>
          </div>
        )}
        {(agenda.isPending || business.isPending) && !agenda.data && (
          <p role="status" className="m-0 text-muted">
            {UI_MESSAGES.ADMIN.LOADING}
          </p>
        )}
        {agenda.isError && (
          <p role="alert" className="m-0 text-red">
            {errorMessage(agenda.error instanceof ApiError ? agenda.error.code : 'INTERNAL')}
          </p>
        )}
        {notice && (
          <p role="status" className="m-0 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]">
            {UI_MESSAGES.ADMIN.DONE[notice]}
          </p>
        )}
        {agenda.data && selected && panel === 'details' && (
          <BookingSheet
            booking={selected}
            timeZone={agenda.data.timeZone}
            professionalName={
              agenda.data.professionals.find((p) => p.id === selected.professionalId)?.name ?? ''
            }
            now={now}
            onClose={closeSheet}
            onDone={finish}
            onReschedule={() => setPanel('reschedule')}
          />
        )}
        {agenda.data && selected && panel === 'reschedule' && (
          <RescheduleDialog
            booking={selected}
            user={user}
            timeZone={agenda.data.timeZone}
            onClose={closeSheet}
            onDone={(next) => {
              goTo(next);
              finish('rescheduled');
            }}
          />
        )}
        {agenda.data && block && (
          <TimeOffSheet
            block={block.value}
            who={block.who}
            user={user}
            timeZone={agenda.data.timeZone}
            onClose={() => setBlock(null)}
            onDeleted={() => {
              setBlock(null);
              void queryClient.invalidateQueries({ queryKey: TIME_OFF_KEY });
              finish('time_off_deleted');
            }}
          />
        )}
        {date && timeZone && panel === 'new' && (
          <NewBookingDialog
            user={user}
            initialDate={date}
            timeZone={timeZone}
            onClose={closeSheet}
            onCreated={(next) => {
              goTo(next);
              finish('created');
            }}
          />
        )}
        {agenda.data && (
          <div
            aria-busy={agenda.isPlaceholderData}
            className={`grid gap-4 transition-opacity duration-200 ${agenda.isPlaceholderData ? 'opacity-50' : ''}`}
          >
            {bookings.length === 0 && (
              <p className="m-0 rounded-xl bg-paper p-4 text-[15px] text-muted">
                {UI_MESSAGES.ADMIN.EMPTY_DAY}
              </p>
            )}
            <DayColumns
              day={agenda.data}
              bookings={bookings}
              onSelect={select}
              onSelectTimeOff={selectBlock}
            />
            <DayList
              day={agenda.data}
              bookings={bookings}
              user={user}
              onSelect={select}
              onSelectTimeOff={selectBlock}
            />
          </div>
        )}
      </main>
    </div>
  );
}

/** Seta para os botões de dia anterior e próximo. */
function Chevron({ direction }: { direction: 'left' | 'right' }) {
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
      <path
        d={direction === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
