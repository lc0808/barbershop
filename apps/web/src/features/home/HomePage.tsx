import { localDateOf, weekdayOf } from '@barbershop/core';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { BTN_PRIMARY, BTN_SECONDARY, LINK_ACTION, PANEL, WRAP } from '../../components/ui/styles';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useBusiness, useProfessionals, useServices } from '../../lib/queries';
import { openStatus, todayIn, weekdayLong, type OpenStatus } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { LocationBand } from './LocationBand';
import { NextSlotsCard } from './NextSlotsCard';

/** Texto do status aberto/fechado. */
function statusLabel(status: OpenStatus, todayWeekday: number): string {
  if (status.open) return `${UI_MESSAGES.HOME.OPEN_UNTIL} ${status.closesAt}`;
  if (!status.next) return UI_MESSAGES.HOME.CLOSED;
  const day =
    status.next.weekday === todayWeekday
      ? UI_MESSAGES.HOME.TODAY
      : weekdayLong(status.next.weekday).toLowerCase();
  return `${UI_MESSAGES.HOME.CLOSED_UNTIL} ${day} ${UI_MESSAGES.HOME.CLOSED_AT} ${status.next.open}`;
}

/** Junta nomes em português: "a", "a e b", "a, b e c". */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1) ?? ''}`;
}

/** Página inicial: próximos horários em destaque, serviços, equipe e endereço. */
export function HomePage() {
  const now = useNow();
  const business = useBusiness();
  const services = useServices();
  const professionals = useProfessionals();
  const error = [business.error, services.error, professionals.error].find(Boolean);
  const timeZone = business.data?.timeZone;
  const todayWeekday = timeZone ? weekdayOf(todayIn(timeZone, now)) : -1;
  const status = business.data ? openStatus(business.data.openingHours, now, business.data.timeZone) : null;
  const address = business.data?.address.line;

  return (
    <div className="min-h-dvh bg-paper pb-24 text-ink sm:pb-0">
      <SiteHeader name={business.data?.name} />
      <main>
        {error ? (
          <p role="alert" className={`${WRAP} m-0 pt-6 text-[15px] text-red`}>
            {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
          </p>
        ) : null}

        <section
          className={`${WRAP} grid grid-cols-1 items-start gap-10 py-10 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:gap-20 lg:py-20`}
        >
          <div className="lg:pt-6">
            {status ? (
              <p className="m-0 inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-sm font-medium">
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${status.open ? 'bg-open' : 'bg-muted'}`}
                />
                {statusLabel(status, todayWeekday)}
              </p>
            ) : null}
            <h1 className="m-0 mt-5 max-w-[15ch] text-[clamp(34px,5vw,54px)] leading-[1.06] font-semibold">
              {UI_MESSAGES.HOME.TITLE}
            </h1>
            <p className="m-0 mt-5 max-w-[46ch] text-[17px] leading-relaxed text-muted sm:text-lg">
              {UI_MESSAGES.HOME.LEAD}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/agendar/servicos" className={`${BTN_PRIMARY} min-h-13 px-7`}>
                {UI_MESSAGES.NAV.BOOK}
              </Link>
              <a href="#servicos" className={`${BTN_SECONDARY} min-h-13`}>
                {UI_MESSAGES.HOME.SEE_SERVICES}
              </a>
            </div>
            <dl className="m-0 mt-12 grid grid-cols-1 gap-6 text-[15px] sm:grid-cols-2">
              {address ? (
                <div>
                  <dt className="text-muted">{UI_MESSAGES.HOME.ADDRESS}</dt>
                  <dd className="m-0 font-medium">{address}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted">{UI_MESSAGES.HOME.PAYMENT}</dt>
                <dd className="m-0 font-medium">{UI_MESSAGES.HOME.PAYMENT_TEXT}</dd>
              </div>
            </dl>
          </div>
          {business.data && services.data && professionals.data ? (
            <NextSlotsCard
              business={business.data}
              services={services.data.services}
              professionals={professionals.data.professionals}
              now={now}
            />
          ) : (
            <div className={`${PANEL} min-h-[420px] bg-mist`} aria-hidden="true" />
          )}
        </section>

        <section id="servicos" className="bg-mist">
          <div
            className={`${WRAP} grid grid-cols-1 gap-8 py-16 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-20 lg:py-24`}
          >
            <div>
              <h2 className="m-0 text-3xl font-semibold sm:text-4xl">{UI_MESSAGES.NAV.SERVICES}</h2>
              <p className="m-0 mt-4 max-w-[36ch] text-[17px] text-muted">{UI_MESSAGES.HOME.SERVICES_LEAD}</p>
            </div>
            <ul className={`${PANEL} m-0 list-none px-5 py-1 sm:px-8`}>
              {services.data?.services.map((service) => (
                <li
                  key={service.id}
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-5 last:border-b-0"
                >
                  <div className="min-w-0 flex-[1_1_220px]">
                    <p className="m-0 text-[17px] font-semibold">{service.name}</p>
                    {service.description ? (
                      <p className="m-0 text-[15px] text-muted">{service.description}</p>
                    ) : null}
                  </div>
                  <span className="text-[15px] text-muted">
                    {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
                  </span>
                  <span className="w-20 text-right text-[17px] font-semibold">
                    {formatPrice(service.priceCents)}
                  </span>
                  <Link
                    to={`/agendar/profissional${flowSearch({ serviceIds: [service.id] })}`}
                    aria-label={`${UI_MESSAGES.HOME.BOOK} ${service.name}`}
                    className={LINK_ACTION}
                  >
                    {UI_MESSAGES.HOME.BOOK}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="equipe" className={`${WRAP} py-16 lg:py-24`}>
          <h2 className="m-0 text-3xl font-semibold sm:text-4xl">{UI_MESSAGES.NAV.TEAM}</h2>
          <p className="m-0 mt-4 max-w-[52ch] text-[17px] text-muted">{UI_MESSAGES.HOME.TEAM_LEAD}</p>
          <ul className="m-0 mt-10 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {professionals.data?.professionals.map((professional) => (
              <li key={professional.id} className={`${PANEL} flex items-center gap-4 p-5`}>
                <span
                  aria-hidden="true"
                  className="flex size-14 shrink-0 items-center justify-center rounded-full bg-navy text-xl font-semibold text-white"
                >
                  {professional.name.charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-lg font-semibold">{professional.name}</p>
                  <p className="m-0 text-[15px] text-muted">
                    {joinNames(
                      (services.data?.services ?? [])
                        .filter((service) => professional.serviceIds.includes(service.id))
                        .map((service, index) => (index === 0 ? service.name : service.name.toLowerCase())),
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <LocationBand business={business.data} today={timeZone ? weekdayOf(localDateOf(now, timeZone)) : -1} />
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-paper/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <Link to="/agendar/servicos" className={`${BTN_PRIMARY} min-h-13 w-full`}>
          {UI_MESSAGES.NAV.BOOK}
        </Link>
      </div>
    </div>
  );
}
