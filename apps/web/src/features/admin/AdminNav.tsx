import type { StaffUserView } from '@barbershop/contracts';
import { Link, useLocation } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { MANAGE_PATHS } from '../../lib/adminPaths';

const ITEM =
  'press flex min-h-11 flex-1 items-center justify-center rounded-[10px] px-4 text-[15px] font-semibold lg:flex-none';
const IDLE = 'text-muted hover:text-ink';
const ACTIVE = 'bg-brand text-paper';

/** Links do painel conforme o papel: horários e "Mais" (catálogo e configurações) só para o admin. */
function itemsFor(user: StaffUserView) {
  const { NAV } = UI_MESSAGES.ADMIN;
  const admin = user.role === 'admin';
  return [
    { to: '/painel', label: NAV.AGENDA, also: [] },
    { to: '/painel/folgas', label: NAV.TIME_OFF, also: [] },
    ...(admin ? [{ to: '/painel/horarios', label: NAV.HOURS, also: [] }] : []),
    ...(admin ? [{ to: '/painel/mais', label: NAV.MORE, also: MANAGE_PATHS }] : []),
  ];
}

/** Diz se o item corresponde à página aberta (o próprio caminho ou uma das telas que ele agrupa). */
function isCurrent(item: { to: string; also: readonly string[] }, pathname: string): boolean {
  return item.to === pathname || item.also.includes(pathname);
}

/** Menu do painel: barra fixa no rodapé no celular, abas no topo no desktop. */
export function AdminNav({ user }: { user: StaffUserView }) {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label={UI_MESSAGES.ADMIN.NAV.LABEL}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0"
    >
      <ul className="m-0 flex list-none gap-1 p-0">
        {itemsFor(user).map((item) => (
          <li key={item.to} className="flex flex-1 lg:flex-none">
            <Link
              to={item.to}
              aria-current={isCurrent(item, pathname) ? 'page' : undefined}
              className={`${ITEM} ${isCurrent(item, pathname) ? ACTIVE : IDLE}`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
