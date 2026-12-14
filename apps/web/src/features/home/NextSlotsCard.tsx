import type { BusinessResponse, CatalogProfessionalView, CatalogServiceView } from '@barbershop/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_SECONDARY, LINK_ACTION, PANEL } from '../../components/ui/styles';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useNextSlots } from '../../lib/queries';
import { formatTime, longDate, todayIn, weekdayLong } from '../../lib/time';
import { weekdayOf } from '@barbershop/core';

const VISIBLE = 4;
const TABS = 4;
const STAGGER_MS = [0, 50, 90, 120];

interface NextSlotsCardProps {
  business: BusinessResponse;
  services: CatalogServiceView[];
  professionals: CatalogProfessionalView[];
  now: number;
}

/** Cartão do início: próximos horários livres do serviço escolhido, cada um com o profissional, levando direto aos dados. */
export function NextSlotsCard({ business, services, professionals, now }: NextSlotsCardProps) {
  const [serviceId, setServiceId] = useState(services[0]?.id);
  const service = services.find((item) => item.id === serviceId);
  const next = useNextSlots(serviceId, business.timeZone, VISIBLE);
  const today = todayIn(business.timeZone, now);
  const nameOf = (id: string | undefined) =>
    professionals.find((item) => item.id === id)?.name ?? UI_MESSAGES.HOME.ANY;
  const dayLabel =
    next.data && next.data.date !== today
      ? `${weekdayLong(weekdayOf(next.data.date))}, ${longDate(next.data.date)}`
      : UI_MESSAGES.HOME.TODAY.charAt(0).toUpperCase() + UI_MESSAGES.HOME.TODAY.slice(1);

  return (
    <section
      aria-labelledby="next-slots"
      className={`${PANEL} p-5 shadow-[0_24px_48px_-28px_rgb(22_32_51/0.25)] sm:p-7`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="next-slots" className="m-0 text-xl font-semibold">
          {UI_MESSAGES.HOME.NEXT_SLOTS}
        </h2>
        {next.data ? <span className="text-sm text-muted">{dayLabel}</span> : null}
      </div>
      <div role="group" aria-label={UI_MESSAGES.HOME.SERVICE_FILTER} className="mt-4 flex flex-wrap gap-2">
        {services.slice(0, TABS).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === serviceId}
            onClick={() => setServiceId(item.id)}
            className="press min-h-10 rounded-full border border-line bg-paper px-4 text-sm font-medium text-ink aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white"
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="mt-4 min-h-[232px] border-t border-line">
        {next.isPending ? (
          <p className="m-0 py-5 text-[15px] text-muted">{UI_MESSAGES.HOME.LOADING}</p>
        ) : null}
        {next.data === null ? (
          <p className="m-0 py-5 text-[15px] text-muted">{UI_MESSAGES.HOME.NO_SLOTS}</p>
        ) : null}
        {next.data && service ? (
          <ul key={`${serviceId}-${next.data.date}`} className="m-0 list-none p-0">
            {next.data.slots.map((slot, index) => {
              const time = formatTime(slot.startsAt, business.timeZone);
              const professionalId = slot.professionalIds[0];
              const professional = nameOf(professionalId);
              const search = flowSearch({
                serviceIds: [service.id],
                professionalId: professionalId ?? 'any',
                date: next.data?.date as string,
                startsAt: slot.startsAt,
              });
              return (
                <li
                  key={slot.startsAt}
                  className="rise border-b border-line"
                  style={{ animationDelay: `${STAGGER_MS[index] ?? 0}ms` }}
                >
                  <Link
                    to={`/agendar/dados${search}`}
                    aria-label={`${time}, ${professional}`}
                    className="group flex min-h-14 items-center gap-4 text-ink no-underline"
                  >
                    <span className="w-14 text-lg font-semibold">{time}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px] text-muted">
                      {professional}, {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
                    </span>
                    <span className={`${LINK_ACTION} group-hover:underline`}>{UI_MESSAGES.HOME.BOOK}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <Link
        to={`/agendar/horario${flowSearch({ serviceIds: serviceId ? [serviceId] : [], professionalId: 'any' })}`}
        className={`${BTN_SECONDARY} mt-5 w-full`}
      >
        {UI_MESSAGES.HOME.ALL_SLOTS}
      </Link>
      {service ? (
        <p className="m-0 mt-3 text-center text-[13px] text-muted">
          {service.name}, {formatPrice(service.priceCents)}. {UI_MESSAGES.FLOW.PAY_NOTE}
        </p>
      ) : null}
    </section>
  );
}
