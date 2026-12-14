import { Link } from 'react-router';
import { UI_MESSAGES } from '../app/messages';
import { BarberMark } from '../components/brand/BarberMark';
import { BTN_PRIMARY } from '../components/ui/styles';

/** Página 404. */
export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-mist px-4 text-center text-ink">
      <BarberMark size={48} />
      <h1 className="m-0 text-[clamp(28px,5vw,40px)] font-semibold">{UI_MESSAGES.NOT_FOUND.TITLE}</h1>
      <p className="m-0 max-w-[40ch] text-[17px] text-muted">{UI_MESSAGES.NOT_FOUND.TEXT}</p>
      <Link to="/" className={`${BTN_PRIMARY} min-h-13 px-7`}>
        {UI_MESSAGES.NOT_FOUND.BACK}
      </Link>
    </main>
  );
}
