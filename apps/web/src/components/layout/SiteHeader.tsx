import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { ScissorsIcon } from '../brand/Icons';

/** Cabeçalho do site: marca, navegação por âncoras e chamada para agendar; quebra em linhas no celular. */
export function SiteHeader({ name }: { name: string | undefined }) {
  return (
    <header className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-2 border-ink px-4 py-4 sm:px-10">
      <Link to="/" className="flex min-w-0 items-center gap-3 text-ink no-underline">
        <ScissorsIcon size={30} />
        <span className="truncate text-2xl font-black uppercase condensed sm:text-3xl">{name ?? ' '}</span>
      </Link>
      <nav
        aria-label="Seções"
        className="order-3 flex w-full flex-wrap gap-x-6 gap-y-2 font-mono text-[13px] uppercase sm:order-none sm:w-auto"
      >
        <a href="#tabela" className="text-ink no-underline hover:text-accent">
          {UI_MESSAGES.NAV.TABLE}
        </a>
        <a href="#cadeiras" className="text-ink no-underline hover:text-accent">
          {UI_MESSAGES.NAV.CHAIRS}
        </a>
        <a href="#endereco" className="text-ink no-underline hover:text-accent">
          {UI_MESSAGES.NAV.ADDRESS}
        </a>
      </nav>
      <Link
        to="/agendar/servicos"
        className="inline-flex min-h-11 items-center bg-ink px-5 font-mono text-[13px] font-semibold uppercase text-paper no-underline hover:bg-accent hover:text-ink"
      >
        {UI_MESSAGES.NAV.BOOK}
      </Link>
    </header>
  );
}
