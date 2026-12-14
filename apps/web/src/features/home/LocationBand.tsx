import type { BusinessResponse } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { BTN } from '../../components/ui/styles';
import { weekdayLong } from '../../lib/time';

const WEEK_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];

/** Faixa verde do rodapé, aberta pela foto do salão: endereço, como chegar, contatos e horário da semana com o dia de hoje destacado. */
export function LocationBand({ business, today }: { business: BusinessResponse | undefined; today: number }) {
  const address = [business?.address.line, business?.address.city].filter(Boolean).join(', ');
  const whatsapp = business?.contacts.whatsapp?.replace(/\D/g, '');
  const instagram = business?.contacts.instagram;
  return (
    <footer id="endereco" className="bg-forest text-white">
      {business?.images.place ? (
        <div className="relative h-56 sm:h-80 lg:h-[420px]">
          <img
            src={business.images.place}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-forest/10 via-forest/30 to-forest" />
        </div>
      ) : null}
      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-1 gap-12 px-4 py-16 sm:px-8 lg:grid-cols-3 lg:py-20">
        <div>
          <h2 className="m-0 text-3xl font-semibold sm:text-4xl">{UI_MESSAGES.HOME.WHERE}</h2>
          {address ? <p className="mt-4 mb-0 text-[17px] text-white/80">{address}</p> : null}
          <div className="mt-7 flex flex-wrap gap-3">
            {address ? (
              <a
                className={`${BTN} bg-white text-forest`}
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
              >
                {UI_MESSAGES.HOME.DIRECTIONS}
              </a>
            ) : null}
            {whatsapp ? (
              <a
                className={`${BTN} border border-white/30 text-white hover:border-white`}
                href={`https://wa.me/${whatsapp}`}
              >
                {UI_MESSAGES.HOME.WHATSAPP}
              </a>
            ) : null}
            {instagram ? (
              <a
                className={`${BTN} border border-white/30 text-white hover:border-white`}
                href={`https://instagram.com/${encodeURIComponent(instagram)}`}
              >
                {UI_MESSAGES.HOME.INSTAGRAM}
              </a>
            ) : null}
          </div>
        </div>
        <div className="lg:col-span-2">
          <h3 className="m-0 text-lg font-semibold">{UI_MESSAGES.HOME.HOURS}</h3>
          <ul className="m-0 mt-4 grid list-none grid-cols-1 gap-x-12 p-0 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-4">
            {WEEK_FROM_MONDAY.map((weekday) => {
              const hours = business?.openingHours.find((item) => item.weekday === weekday);
              const isToday = weekday === today;
              return (
                <li
                  key={weekday}
                  className={`flex justify-between gap-4 border-b border-white/15 py-3 text-[16px] ${isToday ? 'font-semibold text-white' : 'text-white/75'}`}
                >
                  <span>
                    {weekdayLong(weekday)}
                    {isToday ? ` (${UI_MESSAGES.HOME.TODAY})` : ''}
                  </span>
                  <span>{hours ? `${hours.open}–${hours.close}` : UI_MESSAGES.HOME.CLOSED}</span>
                </li>
              );
            })}
          </ul>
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
