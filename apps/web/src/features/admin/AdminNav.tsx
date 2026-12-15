import type { StaffUserView } from '@barbershop/contracts';
import { NavLink } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';

const ITEM =
  'press flex min-h-11 flex-1 items-center justify-center rounded-[10px] px-4 text-[15px] font-semibold lg:flex-none';
const IDLE = 'text-muted hover:text-ink';
const ACTIVE = 'bg-brand text-paper';

/** Links do painel conforme o papel: horários só para o admin. */
function itemsFor(user: StaffUserView) {
  const { NAV } = UI_MESSAGES.ADMIN;
  return [
    { to: '/painel', label: NAV.AGENDA },
    { to: '/painel/folgas', label: NAV.TIME_OFF },
    ...(user.role === 'admin' ? [{ to: '/painel/horarios', label: NAV.HOURS }] : []),
  ];
}

/** Menu do painel: barra fixa no rodapé no celular, abas no topo no desktop. */
export function AdminNav({ user }: { user: StaffUserView }) {
  return (
    <nav
      aria-label={UI_MESSAGES.ADMIN.NAV.LABEL}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0"
    >
      <ul className="m-0 flex list-none gap-1 p-0">
        {itemsFor(user).map((item) => (
          <li key={item.to} className="flex flex-1 lg:flex-none">
            <NavLink to={item.to} end className={({ isActive }) => `${ITEM} ${isActive ? ACTIVE : IDLE}`}>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
