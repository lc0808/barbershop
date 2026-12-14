import type { StaffUserView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';

/** Agenda do dia do painel (provisória até o ciclo da agenda). */
export function AgendaPage({ user }: { user: StaffUserView }) {
  return (
    <main className="p-8">
      <h1 className="m-0 text-2xl font-semibold">{UI_MESSAGES.ADMIN.TITLE}</h1>
      <p className="text-muted">{user.name}</p>
    </main>
  );
}
