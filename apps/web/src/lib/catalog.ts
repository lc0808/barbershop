import type { CatalogServiceView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../app/messages';
import { formatPrice } from './format';

export interface ServiceGroup {
  name: string | null;
  services: CatalogServiceView[];
}

/** Agrupa os serviços por categoria na ordem em que aparecem; os sem categoria vão para `otherLabel` no fim, ou formam um grupo só sem nome. */
export function groupByCategory(services: CatalogServiceView[], otherLabel: string): ServiceGroup[] {
  if (services.every((service) => service.category === null)) return [{ name: null, services }];
  const groups = new Map<string, CatalogServiceView[]>();
  const others: CatalogServiceView[] = [];
  for (const service of services) {
    if (service.category === null) others.push(service);
    else groups.set(service.category, [...(groups.get(service.category) ?? []), service]);
  }
  const named = [...groups].map(([name, items]) => ({ name, services: items }));
  return others.length > 0 ? [...named, { name: otherLabel, services: others }] : named;
}

/** Serviços que formam o combo, na ordem do combo; vazio se não for combo ou se faltar alguma parte. */
export function comboParts(combo: CatalogServiceView, services: CatalogServiceView[]): CatalogServiceView[] {
  const parts = combo.comboOf.map((id) => services.find((service) => service.id === id));
  return parts.every((part) => part !== undefined) ? (parts as CatalogServiceView[]) : [];
}

/** Quanto o combo economiza em relação às partes separadas; `null` se não for combo completo ou não houver desconto. */
export function comboSavingsCents(combo: CatalogServiceView, services: CatalogServiceView[]): number | null {
  const parts = comboParts(combo, services);
  if (parts.length === 0) return null;
  const savings = parts.reduce((sum, part) => sum + part.priceCents, 0) - combo.priceCents;
  return savings > 0 ? savings : null;
}

/** Texto da economia do combo ("R$ 10 a menos que separado") ou `null`. */
export function savingsLabel(service: CatalogServiceView, services: CatalogServiceView[]): string | null {
  const savings = comboSavingsCents(service, services);
  return savings === null ? null : UI_MESSAGES.HOME.COMBO_SAVES.replace('{valor}', formatPrice(savings));
}

/** Itens que o serviço entrega: as partes, se for combo; ele mesmo, se for avulso. */
function itemsOf(service: CatalogServiceView): string[] {
  return service.comboOf.length > 0 ? service.comboOf : [service.id];
}

/** Se o combo `combo` já entrega tudo o que `service` entrega (uma parte dele ou um combo menor contido nele). */
function covers(combo: CatalogServiceView, service: CatalogServiceView): boolean {
  if (combo.id === service.id || combo.comboOf.length === 0) return false;
  return itemsOf(service).every((item) => combo.comboOf.includes(item));
}

/** Combo marcado que já inclui o serviço `id` (como parte ou como combo menor), ou `undefined`. */
export function coveringCombo(
  id: string,
  selectedIds: string[],
  services: CatalogServiceView[],
): CatalogServiceView | undefined {
  const service = services.find((item) => item.id === id);
  if (!service) return undefined;
  return services.find((combo) => selectedIds.includes(combo.id) && covers(combo, service));
}

/** Marca ou desmarca um serviço na ordem do catálogo; marcar um combo desmarca o que ele já inclui (partes e combos menores). */
export function toggleService(selectedIds: string[], id: string, services: CatalogServiceView[]): string[] {
  if (selectedIds.includes(id)) return selectedIds.filter((item) => item !== id);
  const chosen = services.find((service) => service.id === id);
  const next = [
    ...selectedIds.filter((item) => {
      const other = services.find((service) => service.id === item);
      return !(chosen && other && covers(chosen, other));
    }),
    id,
  ];
  return services.map((service) => service.id).filter((item) => next.includes(item));
}
