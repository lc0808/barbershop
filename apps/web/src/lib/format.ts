/** Preço em reais: sem centavos quando redondo ("R$ 45"), com vírgula quando não ("R$ 45,50"). */
export function formatPrice(cents: number): string {
  const reais = cents / 100;
  return `R$ ${Number.isInteger(reais) ? reais : reais.toFixed(2).replace('.', ',')}`;
}

/** Número curto da "senha": os 4 últimos caracteres do id do agendamento, em maiúsculas. */
export function ticketNumber(bookingId: string): string {
  return bookingId.slice(-4).toUpperCase();
}

/** Duração curta em português: "30 min", "2 h", "1 h 30 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
