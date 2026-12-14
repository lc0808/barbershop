import { DomainError } from './errors.js';
import type {
  Actor,
  AppLogger,
  Clock,
  PasswordHasher,
  StaffStore,
  StaffUserRecord,
  TokenService,
} from './ports.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = 14 * DAY_MS;

export interface StaffUserSummary {
  id: string;
  email: string;
  role: StaffUserRecord['role'];
  professionalId: string | null;
  name: string;
}

/** Login da equipe com sessão no banco, válida por 14 dias desde o último uso. */
export class AuthService {
  private dummyHash: Promise<string> | undefined;

  /** Recebe o armazenamento da equipe, o hash de senha, o gerador de tokens, o relógio e o logger. */
  constructor(
    private readonly store: StaffStore,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly clock: Clock,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Confere e-mail e senha e abre uma sessão; o token só existe na resposta (no banco fica o hash).
   *
   * @throws DomainError com INVALID_CREDENTIALS, igual para e-mail inexistente, senha errada ou usuário inativo
   */
  async login(email: string, password: string): Promise<{ user: StaffUserSummary; token: string }> {
    const user = await this.store.findUserByEmail(email.trim().toLowerCase());
    const valid = await this.hasher.verify(user?.passwordHash ?? (await this.decoyHash()), password);
    if (!user || !valid || !user.active) {
      this.logger.warn({ reason: 'INVALID_CREDENTIALS' }, 'Login recusado');
      throw new DomainError('INVALID_CREDENTIALS');
    }
    const token = this.tokens.generate();
    const now = this.clock.now();
    await this.store.createSession({
      userId: user.id,
      tokenHash: this.tokens.hash(token),
      expiresAt: now + SESSION_TTL_MS,
      lastSeenAt: now,
    });
    this.logger.info({ userId: user.id, role: user.role }, 'Login na equipe');
    return { user: summarize(user), token };
  }

  /**
   * Identifica o dono da sessão e, se ela foi usada depois de um dia, estende a validade.
   *
   * @throws DomainError com UNAUTHENTICATED quando não há sessão válida ou o usuário foi desativado
   */
  async authenticate(token: string | undefined): Promise<Actor> {
    return actorOf((await this.current(token)).user);
  }

  /**
   * Como `authenticate`, mas devolve o usuário completo para a tela de sessão.
   *
   * @throws DomainError com UNAUTHENTICATED
   */
  async me(token: string | undefined): Promise<StaffUserSummary> {
    return summarize((await this.current(token)).user);
  }

  /** Encerra a sessão do token ou, com `all`, todas as sessões do mesmo usuário. Token inválido é ignorado. */
  async logout(token: string | undefined, all: boolean): Promise<void> {
    if (!token) return;
    const session = await this.store.findSession(this.tokens.hash(token));
    if (!session) return;
    if (all) await this.store.deleteUserSessions(session.userId);
    else await this.store.deleteSession(session.id);
  }

  /** Hash real de uma senha descartável, gerado uma vez, para e-mail inexistente custar o mesmo tempo. */
  private decoyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash(this.tokens.generate());
    return this.dummyHash;
  }

  /**
   * Busca a sessão válida e o usuário ativo dela, renovando a validade quando preciso.
   *
   * @throws DomainError com UNAUTHENTICATED
   */
  private async current(token: string | undefined): Promise<{ user: StaffUserRecord }> {
    if (!token) throw new DomainError('UNAUTHENTICATED');
    const session = await this.store.findSession(this.tokens.hash(token));
    if (!session) throw new DomainError('UNAUTHENTICATED');
    const now = this.clock.now();
    if (session.expiresAt <= now) {
      await this.store.deleteSession(session.id);
      throw new DomainError('UNAUTHENTICATED');
    }
    const user = await this.store.findUserById(session.userId);
    if (!user?.active) throw new DomainError('UNAUTHENTICATED');
    if (now - session.lastSeenAt > DAY_MS)
      await this.store.touchSession(session.id, now + SESSION_TTL_MS, now);
    return { user };
  }
}

/** Dados do usuário que podem sair na resposta (sem hash). */
function summarize(user: StaffUserRecord): StaffUserSummary {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    professionalId: user.professionalId,
    name: user.name,
  };
}

/** Recorte do usuário usado nas checagens de permissão. */
function actorOf(user: StaffUserRecord): Actor {
  return { userId: user.id, role: user.role, professionalId: user.professionalId };
}
