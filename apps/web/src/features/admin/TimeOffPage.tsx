import type { StaffUserView } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';
import { AdminShell } from './AdminShell';

/** Painel: folgas e bloqueios da agenda. */
export function TimeOffPage({ user }: { user: StaffUserView }) {
  return (
    <AdminShell user={user} title={UI_MESSAGES.ADMIN.TIME_OFF_TITLE} lead={UI_MESSAGES.ADMIN.TIME_OFF_LEAD} />
  );
}
