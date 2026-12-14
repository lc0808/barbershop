import { eq, sql } from 'drizzle-orm';
import type { StaffRole, StaffSessionRecord, StaffStore, StaffUserRecord } from '../../application/ports.js';
import type { Database } from './client.js';
import { professionals, staffSessions, staffUsers } from './schema.js';

export interface NewStaffUser {
  email: string;
  passwordHash: string;
  role: StaffRole;
  professionalId: string | null;
}

/** Usuários da equipe e sessões do painel no Postgres. */
export class StaffRepository implements StaffStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Busca pelo e-mail sem diferenciar maiúsculas. */
  async findUserByEmail(email: string): Promise<StaffUserRecord | null> {
    const [row] = await this.selectUsers().where(sql`lower(${staffUsers.email}) = lower(${email})`);
    return row ?? null;
  }

  /** Busca pelo id. */
  async findUserById(id: string): Promise<StaffUserRecord | null> {
    const [row] = await this.selectUsers().where(eq(staffUsers.id, id));
    return row ?? null;
  }

  /**
   * Cadastra um usuário e devolve o id.
   *
   * @throws erro do banco quando o e-mail já existe ou o vínculo com profissional não bate com o papel
   */
  async insertUser(user: NewStaffUser): Promise<string> {
    const [row] = await this.db
      .insert(staffUsers)
      .values({ ...user, email: user.email.toLowerCase() })
      .returning({ id: staffUsers.id });
    if (!row) throw new Error('Usuário não gravado');
    return row.id;
  }

  /** Cria o admin ou, se o e-mail já existe, redefine a senha e reativa o acesso. */
  async upsertAdmin(email: string, passwordHash: string): Promise<'created' | 'updated'> {
    const existing = await this.findUserByEmail(email);
    if (existing) {
      await this.db
        .update(staffUsers)
        .set({ passwordHash, active: true })
        .where(eq(staffUsers.id, existing.id));
      return 'updated';
    }
    await this.insertUser({ email, passwordHash, role: 'admin', professionalId: null });
    return 'created';
  }

  /** Grava uma sessão nova. */
  async createSession(session: Omit<StaffSessionRecord, 'id'>): Promise<void> {
    await this.db.insert(staffSessions).values(session);
  }

  /** Busca a sessão pelo hash do token. */
  async findSession(tokenHash: string): Promise<StaffSessionRecord | null> {
    const [row] = await this.db.select().from(staffSessions).where(eq(staffSessions.tokenHash, tokenHash));
    return row ?? null;
  }

  /** Atualiza validade e último uso. */
  async touchSession(id: string, expiresAt: number, lastSeenAt: number): Promise<void> {
    await this.db.update(staffSessions).set({ expiresAt, lastSeenAt }).where(eq(staffSessions.id, id));
  }

  /** Apaga uma sessão. */
  async deleteSession(id: string): Promise<void> {
    await this.db.delete(staffSessions).where(eq(staffSessions.id, id));
  }

  /** Apaga todas as sessões do usuário. */
  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(staffSessions).where(eq(staffSessions.userId, userId));
  }

  /** Consulta base: usuário com o nome do profissional vinculado (ou o e-mail, para admins). */
  private selectUsers() {
    return this.db
      .select({
        id: staffUsers.id,
        email: staffUsers.email,
        passwordHash: staffUsers.passwordHash,
        role: staffUsers.role,
        professionalId: staffUsers.professionalId,
        name: sql<string>`coalesce(${professionals.name}, ${staffUsers.email})`,
        active: staffUsers.active,
      })
      .from(staffUsers)
      .leftJoin(professionals, eq(professionals.id, staffUsers.professionalId));
  }
}
