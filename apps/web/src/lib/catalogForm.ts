const PRICE_PATTERN = /^\d{1,7}(?:,\d{1,2})?$/;

/** Converte o preço digitado ("45", "45,5", "R$ 1.234,90") em centavos; `null` se não for um valor válido. */
export function parsePriceCents(input: string): number | null {
  const clean = input.replace(/R\$/g, '').replace(/\s/g, '').replace(/\./g, '');
  if (!PRICE_PATTERN.test(clean)) return null;
  const [reais = '0', cents = ''] = clean.split(',');
  return Number(reais) * 100 + Number(cents.padEnd(2, '0'));
}

/** Centavos no formato do campo de preço: "45" ou "45,50". */
export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',');
}

/**
 * Nova ordem (ids) trocando o item com o vizinho do mesmo grupo na direção pedida; `null` se ele já está na ponta.
 */
export function moveInGroup<T extends { id: string }>(
  items: readonly T[],
  id: string,
  direction: -1 | 1,
  groupOf: (item: T) => string,
): string[] | null {
  const index = items.findIndex((item) => item.id === id);
  const current = items[index];
  if (!current) return null;
  const group = groupOf(current);
  const sameGroup = items
    .map((item, position) => ({ item, position }))
    .filter(({ item }) => groupOf(item) === group);
  const place = sameGroup.findIndex(({ position }) => position === index);
  const neighbor = sameGroup[place + direction];
  if (!neighbor) return null;
  const ids = items.map((item) => item.id);
  ids[index] = neighbor.item.id;
  ids[neighbor.position] = current.id;
  return ids;
}
