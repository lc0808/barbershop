import type { CatalogServiceView } from '@barbershop/contracts';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { LINK_ACTION } from '../../components/ui/styles';
import { PopularBadge } from '../../components/ui/PopularBadge';
import { comboParts, savingsLabel } from '../../lib/catalog';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';

/** Junta nomes em português em minúsculas: "corte e barba", "corte, barba e sobrancelha". */
function joinLower(names: string[]): string {
  const lower = names.map((name) => name.toLowerCase());
  if (lower.length <= 1) return lower.join('');
  return `${lower.slice(0, -1).join(', ')} e ${lower.at(-1) ?? ''}`;
}

/** Um serviço na lista do início: nome, selo, descrição, o que inclui (ou as partes do combo e a economia), duração, preço e atalho para agendar. */
export function ServiceCard({ service, all }: { service: CatalogServiceView; all: CatalogServiceView[] }) {
  const parts = comboParts(service, all);
  const savings = savingsLabel(service, all);
  const titleId = `service-${service.id}`;

  return (
    <article aria-labelledby={titleId} className="border-b border-line py-5 last:border-b-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h4 id={titleId} className="m-0 inline text-[17px] font-semibold">
            {service.name}
          </h4>
          {service.popular ? (
            <span className="ml-2 align-[2px]">
              <PopularBadge />
            </span>
          ) : null}
        </div>
        <span className="shrink-0 text-[17px] font-semibold">{formatPrice(service.priceCents)}</span>
      </div>
      {service.description ? <p className="m-0 mt-1 text-[15px] text-muted">{service.description}</p> : null}
      {parts.length > 0 ? (
        <p className="m-0 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-ink">
            {UI_MESSAGES.HOME.COMBO_INCLUDES.replace('{itens}', joinLower(parts.map((part) => part.name)))}
          </span>
          {savings ? (
            <span className="rounded-full bg-forest/10 px-2 py-0.5 font-semibold text-forest">{savings}</span>
          ) : null}
        </p>
      ) : null}
      {service.includes.length > 0 ? (
        <ul
          aria-label={UI_MESSAGES.HOME.SERVICES_INCLUDED}
          className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm text-muted"
        >
          {service.includes.map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="text-forest"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-4">
        <span className="text-sm text-muted">
          {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
        </span>
        <Link
          to={`/agendar/profissional${flowSearch({ serviceIds: [service.id] })}`}
          aria-label={`${UI_MESSAGES.HOME.BOOK} ${service.name}`}
          className={LINK_ACTION}
        >
          {UI_MESSAGES.HOME.BOOK}
        </Link>
      </div>
    </article>
  );
}
