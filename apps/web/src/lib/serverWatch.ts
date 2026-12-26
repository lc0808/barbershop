export const WAKING_AFTER_MS = 3_000;
export const SERVER_IDLE_MS = 14 * 60_000;

export interface ServerWatch {
  track<T>(call: Promise<T>): Promise<T>;
  isWaking(): boolean;
  subscribe(listener: () => void): () => void;
}

/**
 * Acompanha as chamadas à API para saber quando ela está saindo do repouso da hospedagem gratuita: nenhuma
 * resposta recente e uma chamada pendente além do prazo. Lentidão comum, logo após uma resposta, não conta.
 */
export function createServerWatch(): ServerWatch {
  const listeners = new Set<() => void>();
  let lastAnswerAt = Number.NEGATIVE_INFINITY;
  let pending = 0;
  let waking = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Troca o estado e avisa quem está ouvindo, só quando muda. */
  function setWaking(next: boolean): void {
    if (waking === next) return;
    waking = next;
    listeners.forEach((listener) => listener());
  }

  /** Cancela a contagem e tira o aviso. */
  function settle(): void {
    clearTimeout(timer);
    timer = undefined;
    setWaking(false);
  }

  /** Observa uma chamada sem mudar o resultado nem o erro dela. */
  async function track<T>(call: Promise<T>): Promise<T> {
    pending += 1;
    if (Date.now() - lastAnswerAt >= SERVER_IDLE_MS) {
      timer ??= setTimeout(() => setWaking(true), WAKING_AFTER_MS);
    }
    try {
      const result = await call;
      lastAnswerAt = Date.now();
      settle();
      return result;
    } finally {
      pending -= 1;
      if (pending === 0) settle();
    }
  }

  return {
    track,
    isWaking: () => waking,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const serverWatch = createServerWatch();
