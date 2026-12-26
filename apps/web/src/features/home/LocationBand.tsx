import type { BusinessResponse } from '@barbershop/contracts';
import type { ReactNode } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN } from '../../components/ui/styles';
import { formatDuration } from '../../lib/format';
import { weekdayLong } from '../../lib/time';
import { FeatureIcon } from './FeatureIcon';

const WEEK_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];
const MAP_SPAN = { lat: 0.0025, lng: 0.004 };
const GHOST = `${BTN} border border-white/30 text-white hover:border-white`;

interface Routes {
  map: string | null;
  google: string | null;
  waze: string | null;
}

/** Endereços do mapa embutido (OpenStreetMap) e das rotas no Google Maps e no Waze; sem coordenadas, só o Google pelo endereço. */
function routesFor(business: BusinessResponse | undefined, address: string): Routes {
  const { latitude, longitude } = business?.location ?? { latitude: null, longitude: null };
  if (latitude === null || longitude === null) {
    return {
      map: null,
      google: address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
        : null,
      waze: null,
    };
  }
  const point = `${latitude},${longitude}`;
  const bbox = [
    longitude - MAP_SPAN.lng,
    latitude - MAP_SPAN.lat,
    longitude + MAP_SPAN.lng,
    latitude + MAP_SPAN.lat,
  ].join(',');
  return {
    map: `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams({ bbox, layer: 'mapnik', marker: point })}`,
    google: `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: point })}`,
    waze: `https://waze.com/ul?${new URLSearchParams({ ll: point, navigate: 'yes' })}`,
  };
}

/** Bloco com título pequeno usado na segunda linha da faixa. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="m-0 text-sm font-semibold tracking-[0.08em] text-brass-light uppercase">{title}</h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** Lista de itens com ícone (pagamento, comodidades, combinados). */
function IconList({
  label,
  items,
}: {
  label?: string;
  items: { key: string; icon: Parameters<typeof FeatureIcon>[0]['name']; text: string }[];
}) {
  return (
    <ul aria-label={label} className="m-0 grid list-none gap-3 p-0 text-[15px] text-white/85">
      {items.map((item) => (
        <li key={item.key} className="flex items-start gap-3">
          <span className="mt-px text-brass">
            <FeatureIcon name={item.icon} />
          </span>
          {item.text}
        </li>
      ))}
    </ul>
  );
}

/** Faixa escura do rodapé: endereço e como chegar ao lado do mapa; depois horário da semana, pagamento, comodidades e combinados. */
export function LocationBand({ business, today }: { business: BusinessResponse | undefined; today: number }) {
  const address = [business?.address.line, business?.address.city].filter(Boolean).join(', ');
  const whatsapp = business?.contacts.whatsapp?.replace(/\D/g, '');
  const instagram = business?.contacts.instagram;
  const routes = routesFor(business, address);
  const reference = business?.location.reference;
  const parking = business?.location.parking;
  const payments = business?.paymentMethods ?? [];
  const amenities = business?.amenities ?? [];
  const tolerance = business?.booking.lateToleranceMin ?? null;
  const cutoff = business?.booking.changeCutoffMin;

  return (
    <footer id="endereco" className="bg-brand text-white">
      {business?.images.place ? (
        <div className="relative h-56 sm:h-80 lg:h-[420px]">
          <img
            src={business.images.place}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-brand/10 via-brand/30 to-brand" />
        </div>
      ) : null}
      <div className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-8 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
          <div className={routes.map ? 'lg:col-span-5' : 'lg:col-span-12'}>
            <h2 className="m-0 text-3xl font-semibold sm:text-4xl">{UI_MESSAGES.HOME.WHERE}</h2>
            {address ? <p className="mt-4 mb-0 text-[17px] text-white">{address}</p> : null}
            {reference || parking ? (
              <dl className="m-0 mt-5 grid gap-3 text-[15px]">
                {reference ? (
                  <div className="flex items-start gap-3">
                    <dt className="mt-px text-brass">
                      <FeatureIcon name="pin" />
                      <span className="sr-only">{UI_MESSAGES.HOME.REFERENCE}</span>
                    </dt>
                    <dd className="m-0 text-white/85">{reference}</dd>
                  </div>
                ) : null}
                {parking ? (
                  <div className="flex items-start gap-3">
                    <dt className="mt-px text-brass">
                      <FeatureIcon name="car" />
                      <span className="sr-only">{UI_MESSAGES.HOME.PARKING}</span>
                    </dt>
                    <dd className="m-0 text-white/85">{parking}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            <div className="mt-7 flex flex-wrap gap-3">
              {routes.google ? (
                <a
                  className={`${BTN} bg-white text-brand`}
                  href={routes.google}
                  target="_blank"
                  rel="noreferrer"
                >
                  {UI_MESSAGES.HOME.DIRECTIONS}
                </a>
              ) : null}
              {routes.waze ? (
                <a className={GHOST} href={routes.waze} target="_blank" rel="noreferrer">
                  {UI_MESSAGES.HOME.WAZE}
                </a>
              ) : null}
              {whatsapp ? (
                <a className={GHOST} href={`https://wa.me/${whatsapp}`}>
                  {UI_MESSAGES.HOME.WHATSAPP}
                </a>
              ) : null}
              {instagram ? (
                <a className={GHOST} href={`https://instagram.com/${encodeURIComponent(instagram)}`}>
                  {UI_MESSAGES.HOME.INSTAGRAM}
                </a>
              ) : null}
            </div>
          </div>
          {routes.map ? (
            <div className="lg:col-span-7">
              <iframe
                title={UI_MESSAGES.HOME.MAP_TITLE.replace('{endereco}', address)}
                src={routes.map}
                loading="lazy"
                className="block aspect-[4/3] w-full rounded-2xl border border-white/15 bg-brand-soft sm:aspect-[16/9]"
              />
            </div>
          ) : null}
        </div>
        <div className="mt-14 grid grid-cols-1 gap-12 border-t border-white/15 pt-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-16">
          <div className="sm:col-span-2 lg:col-span-5">
            <Block title={UI_MESSAGES.HOME.HOURS}>
              <ul className="m-0 grid list-none grid-cols-1 p-0">
                {WEEK_FROM_MONDAY.map((weekday) => {
                  const hours = business?.openingHours.find((item) => item.weekday === weekday);
                  const isToday = weekday === today;
                  return (
                    <li
                      key={weekday}
                      className={`flex justify-between gap-4 border-b border-white/15 py-2.5 text-[15px] last:border-b-0 ${isToday ? 'font-semibold text-white' : 'text-white/75'}`}
                    >
                      <span>
                        {weekdayLong(weekday)}
                        {isToday ? ` (${UI_MESSAGES.HOME.TODAY})` : ''}
                      </span>
                      <span>
                        {business ? (hours ? `${hours.open}–${hours.close}` : UI_MESSAGES.HOME.CLOSED) : '…'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Block>
          </div>
          <div className="grid grid-cols-1 gap-12 sm:col-span-2 sm:grid-cols-2 lg:col-span-7">
            <Block title={UI_MESSAGES.HOME.PAYMENT}>
              {payments.length > 0 ? (
                <ul
                  aria-label={UI_MESSAGES.HOME.PAYMENT_METHODS}
                  className="m-0 flex list-none flex-wrap gap-2 p-0"
                >
                  {payments.map((method) => (
                    <li
                      key={method}
                      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 px-3.5 text-[15px]"
                    >
                      <span className="text-brass">
                        <FeatureIcon name={method} size={18} />
                      </span>
                      {UI_MESSAGES.HOME.PAYMENT_LABELS[method]}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="m-0 mt-4 text-sm text-white/70">{UI_MESSAGES.HOME.PAY_AT_END}</p>
            </Block>
            <Block title={UI_MESSAGES.HOME.AGREEMENTS}>
              <IconList
                items={[
                  ...(tolerance
                    ? [
                        {
                          key: 'late',
                          icon: 'clock' as const,
                          text: UI_MESSAGES.HOME.LATE_TOLERANCE.replace('{n}', String(tolerance)),
                        },
                      ]
                    : []),
                  ...(cutoff
                    ? [
                        {
                          key: 'change',
                          icon: 'calendar' as const,
                          text: UI_MESSAGES.HOME.CHANGE_RULE.replace('{prazo}', formatDuration(cutoff)),
                        },
                      ]
                    : []),
                ]}
              />
            </Block>
            {amenities.length > 0 ? (
              <div className="sm:col-span-2">
                <Block title={UI_MESSAGES.HOME.AMENITIES}>
                  <ul
                    aria-label={UI_MESSAGES.HOME.AMENITIES}
                    className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-3 p-0 text-[15px] text-white/85 sm:flex sm:flex-wrap sm:gap-x-8"
                  >
                    {amenities.map((amenity) => (
                      <li key={amenity} className="flex items-center gap-3 sm:whitespace-nowrap">
                        <span className="text-brass">
                          <FeatureIcon name={amenity} />
                        </span>
                        {UI_MESSAGES.HOME.AMENITY_LABELS[amenity]}
                      </li>
                    ))}
                  </ul>
                </Block>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto m-0 w-full max-w-[1240px] px-4 py-6 text-sm text-white/60 sm:px-8">
          © {business?.name}
        </p>
      </div>
    </footer>
  );
}
