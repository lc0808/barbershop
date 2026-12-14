import type { BusinessResponse } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { weekdayName } from '../../lib/time';
import { StripeBand } from '../brand/StripeBand';

/** Rodapé com endereço, horário de funcionamento e contatos; o que não estiver configurado não aparece. */
export function SiteFooter({ business }: { business: BusinessResponse | undefined }) {
  const whatsapp = business?.contacts.whatsapp;
  const instagram = business?.contacts.instagram;
  return (
    <footer id="endereco">
      <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-8 px-4 py-12 font-mono text-sm uppercase leading-relaxed sm:grid-cols-2 sm:px-10 lg:grid-cols-4">
        <p className="m-0">
          {business?.address.line}
          {business?.address.city ? (
            <>
              <br />
              {business.address.city}
            </>
          ) : null}
        </p>
        <div>
          <p className="m-0 text-muted">{UI_MESSAGES.FOOTER.HOURS}</p>
          <ul className="m-0 list-none p-0">
            {business?.openingHours.map((item) => (
              <li key={item.weekday}>
                {weekdayName(item.weekday)} {item.open}–{item.close}
              </li>
            ))}
          </ul>
        </div>
        {whatsapp || instagram ? (
          <div>
            <p className="m-0 text-muted">{UI_MESSAGES.FOOTER.CONTACT}</p>
            {whatsapp ? (
              <a className="block text-ink" href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}>
                {UI_MESSAGES.FOOTER.WHATSAPP}
              </a>
            ) : null}
            {instagram ? (
              <a className="block text-ink" href={`https://instagram.com/${encodeURIComponent(instagram)}`}>
                {UI_MESSAGES.FOOTER.INSTAGRAM}
              </a>
            ) : null}
          </div>
        ) : null}
        <p className="m-0 lg:text-right">© {business?.name}</p>
      </div>
      <StripeBand />
    </footer>
  );
}
