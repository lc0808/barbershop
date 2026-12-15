import type { StaffUserView } from '@barbershop/contracts';
import { Navigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { AdminShell } from './AdminShell';

/** Painel: expediente semanal da equipe (só admin; profissional volta para a agenda). */
export function HoursPage({ user }: { user: StaffUserView }) {
  if (user.role !== 'admin') return <Navigate to="/painel" replace />;
  return <AdminShell user={user} title={UI_MESSAGES.ADMIN.HOURS_TITLE} lead={UI_MESSAGES.ADMIN.HOURS_LEAD} />;
}
