import { createInterface } from 'node:readline/promises';
import { StaffAccountService } from '../application/StaffAccountService.js';
import { loadEnv } from '../config/env.js';
import { Argon2Hasher } from '../infra/argon2.js';
import { openPglite, openPostgres } from '../infra/db/client.js';
import { StaffRepository } from '../infra/db/StaffRepository.js';
import { createLogger } from '../infra/logger.js';

/**
 * Cria o admin do painel ou redefine a senha dele. Pede e-mail e senha no terminal; para rodar sem
 * interação (ex.: shell do Render), aceita ADMIN_EMAIL e ADMIN_PASSWORD no ambiente.
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const { email, password } = await askCredentials();
  const database = env.DATABASE_URL
    ? await openPostgres(env.DATABASE_URL)
    : await openPglite(env.PGLITE_DATA_DIR);
  try {
    const accounts = new StaffAccountService(
      new StaffRepository(database.db),
      new Argon2Hasher(),
      createLogger({ level: 'warn' }),
    );
    const result = await accounts.ensureAdmin(email, password);
    process.stdout.write(result === 'created' ? 'Admin criado.\n' : 'Senha do admin redefinida.\n');
  } catch {
    process.stderr.write(
      'Não foi possível salvar: confira o e-mail e use uma senha com pelo menos 8 caracteres.\n',
    );
    process.exitCode = 1;
  } finally {
    await database.close();
  }
}

/** Lê e-mail e senha do ambiente ou, na falta deles, pergunta no terminal. */
async function askCredentials(): Promise<{ email: string; password: string }> {
  const fromEnv = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
  if (fromEnv.email && fromEnv.password) return { email: fromEnv.email, password: fromEnv.password };
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const email = await prompt.question('E-mail do admin: ');
  const password = await prompt.question('Senha (mínimo 8 caracteres): ');
  prompt.close();
  return { email, password };
}

await main();
