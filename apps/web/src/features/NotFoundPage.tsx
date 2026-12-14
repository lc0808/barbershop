import { Link } from 'react-router';
import { UI_MESSAGES } from '../app/messages';
import { StripeBand } from '../components/brand/StripeBand';

/** Página 404 no estilo do site. */
export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <StripeBand />
      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-center gap-6 px-4 sm:px-10">
        <h1 className="m-0 text-[clamp(64px,14vw,200px)] leading-[0.85] font-black uppercase condensed">
          {UI_MESSAGES.NOT_FOUND.TITLE}
        </h1>
        <p className="m-0 font-mono text-sm uppercase">{UI_MESSAGES.NOT_FOUND.TEXT}</p>
        <Link
          to="/"
          className="inline-flex min-h-12 w-fit items-center bg-ink px-6 font-mono text-sm font-semibold text-paper uppercase no-underline"
        >
          {UI_MESSAGES.NOT_FOUND.BACK}
        </Link>
      </main>
    </div>
  );
}
