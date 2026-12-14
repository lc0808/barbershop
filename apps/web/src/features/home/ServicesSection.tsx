import type { CatalogServiceView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { ChipScroller } from '../../components/ui/ChipScroller';
import { PANEL, WRAP } from '../../components/ui/styles';
import { groupByCategory } from '../../lib/catalog';
import { formatPrice } from '../../lib/format';
import { ServiceCard } from './ServiceCard';

/** Âncora de um grupo de serviços pela posição (o nome da categoria é texto livre, com acento e espaço). */
function groupAnchor(index: number): string {
  return `servicos-${index + 1}`;
}

/** Seção de serviços do início: coluna fixa (título, índice das categorias, foto) ao lado da lista agrupada. */
export function ServicesSection({
  services,
  image,
}: {
  services: CatalogServiceView[];
  image: string | null | undefined;
}) {
  const groups = groupByCategory(services, UI_MESSAGES.HOME.SERVICES_OTHERS);
  const named = groups.filter((group) => group.name !== null);

  return (
    <section id="servicos" aria-labelledby="services-title" className="bg-mist">
      <div
        className={`${WRAP} grid grid-cols-1 gap-8 py-16 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-20 lg:py-24`}
      >
        <div className="lg:sticky lg:top-8 lg:self-start">
          <h2 id="services-title" className="m-0 text-3xl font-semibold sm:text-4xl">
            {UI_MESSAGES.NAV.SERVICES}
          </h2>
          <p className="m-0 mt-4 max-w-[36ch] text-[17px] text-muted">{UI_MESSAGES.HOME.SERVICES_LEAD}</p>
          {named.length > 1 ? (
            <nav aria-label={UI_MESSAGES.HOME.SERVICES_INDEX} className="mt-6 lg:mt-8">
              <ChipScroller
                as="ul"
                className="m-0 list-none p-0 lg:block lg:overflow-visible lg:border-t lg:border-line lg:[mask-image:none]"
              >
                {groups.map((group, index) =>
                  group.name ? (
                    <li key={group.name} className="shrink-0">
                      <a
                        href={`#${groupAnchor(index)}`}
                        className="press flex min-h-10 items-center gap-3 rounded-full border border-line bg-paper px-4 text-sm font-medium whitespace-nowrap text-ink no-underline hover:border-ink/30 lg:min-h-12 lg:justify-between lg:rounded-none lg:border-0 lg:border-b lg:bg-transparent lg:px-0 lg:text-[15px] lg:hover:text-cognac"
                      >
                        <span>{group.name}</span>
                        <span className="hidden text-sm font-normal text-muted lg:inline">
                          {UI_MESSAGES.HOME.SERVICES_FROM.replace(
                            '{preco}',
                            formatPrice(Math.min(...group.services.map((service) => service.priceCents))),
                          )}
                        </span>
                      </a>
                    </li>
                  ) : null,
                )}
              </ChipScroller>
            </nav>
          ) : null}
          {image ? (
            <img
              src={image}
              alt=""
              loading="lazy"
              className="mt-8 hidden aspect-[4/3] w-full rounded-2xl object-cover lg:block"
            />
          ) : null}
        </div>
        <div className="grid gap-8">
          {groups.map((group, index) => (
            <div key={group.name ?? 'all'} id={groupAnchor(index)} className="scroll-mt-8">
              {group.name ? (
                <h3 className="m-0 mb-3 text-sm font-semibold tracking-[0.08em] text-cognac uppercase">
                  {group.name}
                </h3>
              ) : null}
              <div className={`${PANEL} px-5 sm:px-8`}>
                {group.services.map((service) => (
                  <ServiceCard key={service.id} service={service} all={services} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
