import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BarberMark } from '../brand/BarberMark';
import { BTN_PRIMARY, WRAP } from '../ui/styles';

/** Cabeçalho do site: marca, navegação por âncoras (a partir do tablet) e o botão de agendar. */
export function SiteHeader({ name }: { name: string | undefined }) {
  return (
    <header className="border-b border-line bg-paper">
      <div className={`${WRAP} flex min-h-[72px] items-center justify-between gap-4`}>
        <Link
          to="/"
          aria-label={name ? undefined : UI_MESSAGES.NAV.HOME}
          className="flex min-w-0 items-center gap-3 text-ink no-underline"
        >
          <BarberMark />
          <span className="truncate text-[17px] font-semibold">{name ?? ''}</span>
        </Link>
        <nav
          aria-label={UI_MESSAGES.NAV.MAIN}
          className="hidden items-center gap-8 text-[15px] font-medium md:flex"
        >
          <a href="#servicos" className="text-ink no-underline hover:text-action">
            {UI_MESSAGES.NAV.SERVICES}
          </a>
          <a href="#equipe" className="text-ink no-underline hover:text-action">
            {UI_MESSAGES.NAV.TEAM}
          </a>
          <a href="#endereco" className="text-ink no-underline hover:text-action">
            {UI_MESSAGES.NAV.PLACE}
          </a>
        </nav>
        <span className="hidden sm:block">
          <Link to="/agendar/servicos" className={BTN_PRIMARY}>
            {UI_MESSAGES.NAV.BOOK}
          </Link>
        </span>
      </div>
    </header>
  );
}
