import { useEffect, useState } from 'react';

const MINUTE_MS = 60_000;

/** Instante atual, guardado em estado e atualizado a cada minuto (para status "aberto agora" e o dia de hoje). */
export function useNow(intervalMs: number = MINUTE_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
