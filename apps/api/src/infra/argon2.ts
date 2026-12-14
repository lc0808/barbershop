import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../application/ports.js';

const ARGON2ID = 2;

/** Hash de senha com argon2id (parâmetros padrão da biblioteca, recomendados pela OWASP). */
export class Argon2Hasher implements PasswordHasher {
  /** Gera o hash com sal aleatório. */
  hash(plain: string): Promise<string> {
    return hash(plain, { algorithm: ARGON2ID });
  }

  /** Confere a senha; hash malformado conta como senha errada. */
  async verify(stored: string, plain: string): Promise<boolean> {
    try {
      return await verify(stored, plain);
    } catch {
      return false;
    }
  }
}
