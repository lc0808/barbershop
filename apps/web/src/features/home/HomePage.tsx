import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BarberPole } from '../../components/brand/BarberPole';
import { FlipTime } from '../../components/brand/FlipTime';
import { ServiceIcon } from '../../components/brand/Icons';
import { StripeBand } from '../../components/brand/StripeBand';
import { Ticker } from '../../components/brand/Ticker';
import { SiteFooter } from '../../components/layout/SiteFooter';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useBusiness, useNextSlots, useProfessionals, useServices } from '../../lib/queries';
import { useNow } from '../../lib/useNow';
import { formatDayMonth, formatTime, openStatus, todayIn, weekdayName, weekdayShort } from '../../lib/time';

const BOARD_SIZE = 4;

/** Texto do indicador de aberto/fechado a partir do horário de funcionamento. */
function openLabel(status: ReturnType<typeof openStatus>): string {
  if (status.open) return `${UI_MESSAGES.HOME.OPEN_NOW} ${status.closesAt}`;
  if (!status.next) return UI_MESSAGES.HOME.CLOSED_NO_HOURS;
  return `${UI_MESSAGES.HOME.CLOSED} ${weekdayName(status.next.weekday)} ${status.next.open}`;
}

/** Página inicial (direção B · Barbearia): título, próximos horários, tabela, cadeiras e endereço. */
export function HomePage() {
  const now = useNow();
  const business = useBusiness();
  const services = useServices();
  const professionals = useProfessionals();
  const firstService = services.data?.services[0];
  const timeZone = business.data?.timeZone;
  const next = useNextSlots(firstService?.id, timeZone, BOARD_SIZE);
  const error = [business.error, services.error, professionals.error, next.error].find(Boolean);
  const status = business.data ? openStatus(business.data.openingHours, now, business.data.timeZone) : null;
  const isToday = next.data && timeZone ? next.data.date === todayIn(timeZone, now) : true;
  const boardTitle =
    next.data && !isToday
      ? `${UI_MESSAGES.HOME.NEXT_SLOTS} · ${weekdayShort(next.data.date)} ${formatDayMonth(next.data.date)}`
      : `${UI_MESSAGES.HOME.NEXT_SLOTS} · hoje`;
  const firstSlot = next.data?.slots[0];

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <StripeBand />
      <SiteHeader name={business.data?.name} />

      <main>
        {error ? (
          <p role="alert" className="mx-auto max-w-[1360px] px-4 pt-6 font-mono text-sm sm:px-10">
            {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
          </p>
        ) : null}

        <section className="mx-auto flex max-w-[1360px] items-stretch gap-4 px-4 pt-8 sm:gap-10 sm:px-10 sm:pt-12">
          <h1 className="m-0 min-w-0 flex-1 text-[clamp(64px,15vw,216px)] leading-[0.82] font-black tracking-tight uppercase condensed">
            Senta.
            <br />
            Corta.
            <br />
            <span className="mt-[0.06em] inline-block bg-accent px-[0.06em] pt-[0.04em]">Sai novo.</span>
          </h1>
          <BarberPole />
        </section>

        <section className="mx-auto grid max-w-[1360px] grid-cols-1 gap-10 px-4 pt-10 pb-16 sm:px-10 sm:pb-20 lg:grid-cols-3">
          <div className="flex max-w-md flex-col gap-5">
            <p className="m-0 text-xl leading-snug font-medium sm:text-2xl">{UI_MESSAGES.HOME.TAGLINE}</p>
            {status ? (
              <p className="m-0 flex items-center gap-2.5 font-mono text-[13px] uppercase">
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${status.open ? 'anim-blink bg-open' : 'bg-muted'}`}
                />
                {openLabel(status)}
              </p>
            ) : null}
          </div>

          <div id="senha" className="flex min-w-0 flex-wrap drop-shadow-[6px_6px_0_#111] lg:col-span-2">
            <div className="flex flex-[1_1_200px] flex-col justify-between gap-6 border-r-[3px] border-dashed border-ink bg-accent p-6 sm:p-7">
              <span className="font-mono text-[13px] uppercase">{UI_MESSAGES.HOME.NEXT_FREE}</span>
              <span className="text-[clamp(72px,10vw,120px)] leading-[0.8] font-black condensed">
                {firstSlot && timeZone ? formatTime(firstSlot.startsAt, timeZone) : '--:--'}
              </span>
              <span className="font-mono text-xs uppercase">{firstService ? firstService.name : ' '}</span>
            </div>
            <div className="min-w-0 flex-[999_1_340px] bg-ink px-5 py-5 text-paper sm:px-7">
              <div className="flex flex-wrap justify-between gap-3 border-b border-line pb-3 font-mono text-[13px] text-muted-dark uppercase">
                <span>{boardTitle}</span>
                {firstService ? (
                  <span>
                    {firstService.name} · {firstService.durationMin} min
                  </span>
                ) : null}
              </div>
              {next.isPending ? <p className="font-mono text-sm">{UI_MESSAGES.HOME.LOADING}</p> : null}
              {next.data === null ? <p className="font-mono text-sm">{UI_MESSAGES.HOME.NO_SLOTS}</p> : null}
              <ul className="m-0 list-none p-0">
                {next.data && firstService && timeZone
                  ? next.data.slots.map((slot, index) => {
                      const time = formatTime(slot.startsAt, timeZone);
                      const search = flowSearch({
                        serviceIds: [firstService.id],
                        professionalId: 'any',
                        date: next.data?.date as string,
                        startsAt: slot.startsAt,
                      });
                      return (
                        <li key={slot.startsAt} className="border-b border-[#2a2927]">
                          <Link
                            to={`/agendar/dados${search}`}
                            aria-label={`${time} · ${UI_MESSAGES.HOME.ANY_BARBER}`}
                            className="flex min-h-14 items-center gap-4 py-2 font-mono text-paper no-underline hover:text-accent sm:gap-5"
                          >
                            <FlipTime time={time} delayMs={index * 120} />
                            <span className="hidden flex-1 text-[15px] sm:inline">
                              {UI_MESSAGES.HOME.ANY_BARBER}
                            </span>
                            <span className="ml-auto text-[13px] text-free uppercase">Livre →</span>
                          </Link>
                        </li>
                      );
                    })
                  : null}
              </ul>
              <Link
                to="/agendar/servicos"
                className="mt-4 flex min-h-13 items-center justify-center bg-paper font-mono text-sm font-semibold text-ink uppercase no-underline hover:bg-accent"
              >
                {UI_MESSAGES.HOME.BOOK_ANOTHER}
              </Link>
            </div>
          </div>
        </section>

        <Ticker words={UI_MESSAGES.HOME.TICKER} />

        <section id="tabela" className="mx-auto max-w-[1360px] px-4 pt-16 pb-20 sm:px-10 sm:pb-24">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="m-0 text-7xl leading-[0.9] font-black uppercase condensed sm:text-8xl">
              {UI_MESSAGES.HOME.TABLE}
            </h2>
            <span className="font-mono text-[13px] uppercase">{UI_MESSAGES.HOME.TABLE_NOTE}</span>
          </div>
          <ul
            aria-label={UI_MESSAGES.HOME.TABLE_LABEL}
            className="m-0 grid list-none grid-cols-1 border-t-2 border-l-2 border-ink p-0 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]"
          >
            {services.data?.services.map((service, index) => (
              <li
                key={service.id}
                className="flex min-h-56 flex-col gap-6 border-r-2 border-b-2 border-ink p-6"
              >
                <span className="flex items-center justify-between font-mono text-[13px]">
                  <span>
                    {String(index + 1).padStart(2, '0')} / <span>{service.durationMin} min</span>
                  </span>
                  <ServiceIcon index={index} />
                </span>
                <span className="mt-auto text-4xl leading-[0.95] font-extrabold uppercase semi-condensed">
                  {service.name}
                </span>
                <span className="font-mono text-[22px] font-semibold">{formatPrice(service.priceCents)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="cadeiras" className="bg-ink text-paper">
          <div className="mx-auto grid max-w-[1360px] grid-cols-2 gap-x-6 gap-y-8 px-4 py-16 lg:gap-x-10 sm:px-10 sm:py-20 lg:grid-cols-4">
            <h2 className="col-span-2 m-0 text-7xl leading-[0.9] font-black uppercase condensed sm:text-8xl lg:col-span-1">
              {UI_MESSAGES.HOME.CHAIRS_TITLE_A}
              <br />
              {UI_MESSAGES.HOME.CHAIRS_TITLE_B}
            </h2>
            {professionals.data?.professionals.map((professional, index) => (
              <div key={professional.id}>
                <div
                  aria-hidden="true"
                  className="flex aspect-square items-center justify-center bg-[#2b2a27] text-[clamp(64px,12vw,160px)] font-black text-accent condensed"
                >
                  {professional.name.charAt(0)}
                </div>
                <p className="mt-4 mb-0 font-mono text-[13px] text-accent uppercase">
                  {UI_MESSAGES.HOME.CHAIR} {String(index + 1).padStart(2, '0')}
                </p>
                <p className="mt-1 mb-0 text-2xl font-extrabold uppercase semi-condensed sm:text-3xl">
                  {professional.name}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter business={business.data} />
    </div>
  );
}
