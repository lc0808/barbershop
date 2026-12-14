import type { BusinessResponse, CatalogProfessionalView, CatalogServiceView } from '@barbershop/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_SECONDARY, LINK_ACTION, PANEL } from '../../components/ui/styles';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useNextSlots } from '../../lib/queries';
import { formatTime, longDate, longDateOf, todayIn, weekdayLong } from '../../lib/time';
import { Avatar } from '../../components/ui/Avatar';
import { ChipScroller } from '../../components/ui/ChipScroller';
import { SlotPreviewDialog, type SlotPreview } from './SlotPreviewDialog';
import { weekdayOf } from '@barbershop/core';

const VISIBLE = 4;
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
  const [preview, setPreview] = useState<SlotPreview | null>(null);
  const service = services.find((item) => item.id === serviceId);
  const next = useNextSlots(serviceId, business.timeZone, VISIBLE);
  const today = todayIn(business.timeZone, now);
  const photoOf = (id: string | undefined) => professionals.find((item) => item.id === id)?.photoUrl ?? null;
  const nameOf = (id: string | undefined) =>
    professionals.find((item) => item.id === id)?.name ?? UI_MESSAGES.HOME.ANY;
  const dayLabel =
    next.data && next.data.date !== today
      ? `${weekdayLong(weekdayOf(next.data.date))}, ${longDate(next.data.date)}`
      : UI_MESSAGES.HOME.TODAY.charAt(0).toUpperCase() + UI_MESSAGES.HOME.TODAY.slice(1);

  return (
    <section
      aria-labelledby="next-slots"
      className={`${PANEL} p-5 shadow-[0_24px_48px_-28px_rgb(31_27_23/0.25)] sm:p-7`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="next-slots" className="m-0 text-xl font-semibold">
          {UI_MESSAGES.HOME.NEXT_SLOTS}
        </h2>
        {next.data ? <span className="text-sm text-muted">{dayLabel}</span> : null}
      </div>
      <ChipScroller
        role="group"
        aria-label={UI_MESSAGES.HOME.SERVICE_FILTER}
        activeKey={serviceId}
        className="mt-4"
      >
        {services.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === serviceId}
            onClick={() => setServiceId(item.id)}
            className="press min-h-10 shrink-0 rounded-full border border-line bg-paper px-3.5 text-sm font-medium whitespace-nowrap text-ink aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-white"
          >
            {item.name}
          </button>
        ))}
      </ChipScroller>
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
              const step = (name: string) => `/agendar/${name}${search}`;
              return (
                <li
                  key={slot.startsAt}
                  className="rise border-b border-line"
                  style={{ animationDelay: `${STAGGER_MS[index] ?? 0}ms` }}
                >
                  <button
                    type="button"
                    aria-label={`${time}, ${professional}`}
                    onClick={() =>
                      setPreview({
                        serviceName: service.name,
                        durationMin: service.durationMin,
                        priceCents: service.priceCents,
                        professionalName: professional,
                        professionalPhoto: photoOf(professionalId),
                        when: longDateOf(slot.startsAt, business.timeZone),
                        time: `${time}–${formatTime(Date.parse(slot.startsAt) + service.durationMin * 60_000, business.timeZone)}`,
                        continueTo: step('dados'),
                        changeTimeTo: step('horario'),
                        changeProfessionalTo: step('profissional'),
                        changeServiceTo: step('servicos'),
                      })
                    }
                    className="group flex min-h-14 w-full cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left text-ink"
                  >
                    <span className="w-14 text-lg font-semibold">{time}</span>
                    <Avatar name={professional} photoUrl={photoOf(professionalId)} size={28} />
                    <span className="min-w-0 flex-1 truncate text-[15px] text-muted">
                      {professional}, {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
                    </span>
                    <span className={`${LINK_ACTION} group-hover:underline`}>{UI_MESSAGES.HOME.BOOK}</span>
                  </button>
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
      {preview ? <SlotPreviewDialog preview={preview} onClose={() => setPreview(null)} /> : null}
    </section>
  );
}
