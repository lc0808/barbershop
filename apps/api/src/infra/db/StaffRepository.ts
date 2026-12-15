import { asc, eq, sql } from 'drizzle-orm';
import type {
  StaffAdminStore,
  StaffMemberRecord,
  StaffRole,
  StaffSessionRecord,
  StaffStore,
  StaffUserRecord,
} from '../../application/ports.js';
import type { Database } from './client.js';
import { professionals, staffSessions, staffUsers } from './schema.js';

export interface NewStaffUser {
  email: string;
  passwordHash: string;
  role: StaffRole;
  professionalId: string | null;
}

/** Usuários da equipe e sessões do painel no Postgres. */
export class StaffRepository implements StaffStore, StaffAdminStore {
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

  /** Todos os acessos, por e-mail, sem o hash. */
  async listStaff(): Promise<StaffMemberRecord[]> {
    const rows = await this.selectUsers().orderBy(asc(staffUsers.email));
    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      professionalId: row.professionalId,
      name: row.name,
      active: row.active,
    }));
  }

  /** Troca o hash da senha e encerra as sessões do usuário, numa transação. */
  async setPassword(id: string, passwordHash: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.update(staffUsers).set({ passwordHash }).where(eq(staffUsers.id, id));
      await tx.delete(staffSessions).where(eq(staffSessions.userId, id));
    });
  }

  /** Ativa ou desativa o acesso; desativar encerra as sessões, numa transação. */
  async setActive(id: string, active: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.update(staffUsers).set({ active }).where(eq(staffUsers.id, id));
      if (!active) await tx.delete(staffSessions).where(eq(staffSessions.userId, id));
    });
  }

  /** Diz se o e-mail já tem acesso (sem diferenciar maiúsculas). */
  async emailTaken(email: string): Promise<boolean> {
    return (await this.findUserByEmail(email)) !== null;
  }

  /** `true`/`false` conforme o profissional está ativo; `null` se não existe. */
  async professionalActive(id: string): Promise<boolean | null> {
    const [row] = await this.db
      .select({ active: professionals.active })
      .from(professionals)
      .where(eq(professionals.id, id));
    return row?.active ?? null;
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
