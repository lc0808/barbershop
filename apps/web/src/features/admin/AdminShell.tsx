import type { StaffUserView } from '@barbershop/contracts';
import type { ReactNode } from 'react';
import { AdminHeader } from './AdminHeader';

/** Estrutura das páginas do painel: barra com menu, título, texto de apoio e conteúdo. */
export function AdminShell({
  user,
  title,
  lead,
  children,
}: {
  user: StaffUserView;
  title: string;
  lead: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-mist">
      <AdminHeader user={user} />
      <main className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-4 px-4 pt-5 pb-44 sm:px-6 lg:pb-8">
        <div>
          <h1 className="m-0 text-[26px] leading-tight font-semibold tracking-tight lg:text-[28px]">
            {title}
          </h1>
          <p className="m-0 mt-1 text-[15px] text-muted">{lead}</p>
        </div>
        {children}
      </main>
    </div>
  );
}
