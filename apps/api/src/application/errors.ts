import type { ErrorCode } from '@barbershop/contracts';

/** Erro de regra de negócio com o código que a API devolve ao cliente. */
export class DomainError extends Error {
  /** Cria o erro com o código do contrato; a mensagem é só para depuração. */
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = 'DomainError';
  }
}
