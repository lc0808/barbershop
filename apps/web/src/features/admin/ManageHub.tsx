import type { StaffUserView } from '@barbershop/contracts';
import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { AdminShell } from './AdminShell';
import { MANAGE_PATHS } from '../../lib/adminPaths';

const TEXT = UI_MESSAGES.ADMIN.MANAGE;

export type ManageSection = keyof typeof TEXT.SECTIONS;

const SECTION_ORDER: readonly ManageSection[] = [
  'SERVICES',
  'PROFESSIONALS',
  'STAFF',
  'FAQ',
  'GALLERY',
  'SETTINGS',
];

/** Caminho da tela de cada seção, na mesma ordem do menu. */
function pathOf(section: ManageSection): string {
  return MANAGE_PATHS[SECTION_ORDER.indexOf(section)] ?? '/painel/mais';
}

/** Página "Mais": atalhos para serviços, profissionais, acessos, perguntas e configurações (só admin). */
export function ManageHubPage({ user }: { user: StaffUserView }) {
  if (user.role !== 'admin') return <Navigate to="/painel" replace />;
  return (
    <AdminShell user={user} title={TEXT.TITLE} lead={TEXT.LEAD}>
      <ul aria-label={TEXT.LIST_LABEL} className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {SECTION_ORDER.map((section) => (
          <li key={section}>
            <Link
              to={pathOf(section)}
              className="press flex h-full flex-col gap-1 rounded-[14px] border border-line bg-paper p-4 no-underline hover:border-brand"
            >
              <span className="text-[17px] font-semibold text-ink">{TEXT.SECTIONS[section].TITLE}</span>
              <span className="text-[14px] text-muted">{TEXT.SECTIONS[section].LEAD}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}

/** Estrutura de uma tela do catálogo (só admin): título, link de volta para "Mais" e conteúdo. */
export function ManagePage({
  user,
  section,
  children,
}: {
  user: StaffUserView;
  section: ManageSection;
  children?: ReactNode;
}) {
  if (user.role !== 'admin') return <Navigate to="/painel" replace />;
  return (
    <AdminShell user={user} title={TEXT.SECTIONS[section].TITLE} lead={TEXT.SECTIONS[section].LEAD}>
      <Link
        to="/painel/mais"
        className="w-fit text-[15px] font-semibold text-brand underline-offset-4 hover:underline"
      >
        {TEXT.BACK}
      </Link>
      {children}
    </AdminShell>
  );
}
