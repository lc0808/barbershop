import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import type { Database } from '../../src/infra/db/client.js';
import { StaffRepository } from '../../src/infra/db/StaffRepository.js';
import { SITE_ORIGIN } from './testApp.js';

export const ADMIN_EMAIL = 'dono@barbearia.com';
export const ADMIN_PASSWORD = 'segredo-123';

/** Cadastra um usuário da equipe com a senha no formato do hasher de teste. */
export async function addStaff(
  db: Database,
  user: { email: string; password: string; role: 'admin' | 'professional'; professionalId?: string },
): Promise<string> {
  return new StaffRepository(db).insertUser({
    email: user.email,
    passwordHash: `hashed:${user.password}`,
    role: user.role,
    professionalId: user.professionalId ?? null,
  });
}

/** Extrai o valor do cookie `sid` de uma resposta, se houver. */
export function sidFrom(response: LightMyRequestResponse): string | undefined {
  return response.cookies.find((cookie) => cookie.name === 'sid')?.value;
}

/** Cliente do painel: manda o Origin do site e guarda o cookie de sessão entre chamadas. */
export class StaffClient {
  sid: string | undefined;

  /** Recebe a aplicação em teste. */
  constructor(private readonly app: FastifyInstance) {}

  /** Faz o login e guarda o cookie; devolve a resposta crua. */
  async login(email: string, password: string): Promise<LightMyRequestResponse> {
    const response = await this.request({
      method: 'POST',
      url: '/admin/auth/login',
      payload: { email, password },
    });
    this.sid = sidFrom(response) ?? this.sid;
    return response;
  }

  /** Faz uma requisição com o cookie atual e o Origin do site. */
  request(options: InjectOptions): Promise<LightMyRequestResponse> {
    return this.app.inject({
      ...options,
      headers: { origin: SITE_ORIGIN, ...options.headers },
      cookies: this.sid ? { sid: this.sid } : {},
    });
  }
}
