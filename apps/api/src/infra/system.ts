import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Clock, RandomSource, TokenService } from '../application/ports.js';

/** Relógio real do sistema. */
export class SystemClock implements Clock {
  /** Instante atual em milissegundos UTC. */
  now(): number {
    return Date.now();
  }
}

/** Tokens de gerenciamento: 32 bytes aleatórios em base64url; no banco fica só o SHA-256. */
export class CryptoTokens implements TokenService {
  /** Gera um token secreto novo. */
  generate(): string {
    return randomBytes(32).toString('base64url');
  }

  /** Hash SHA-256 (hex) do token, para guardar e buscar sem conhecer o token. */
  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

/** Sorteio com o gerador criptográfico do Node. */
export class CryptoRandom implements RandomSource {
  /** Inteiro uniforme em [0, max). */
  pick(max: number): number {
    return randomInt(max);
  }
}
