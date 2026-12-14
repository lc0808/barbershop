import type { CatalogProfessionalView } from '@barbershop/contracts';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { Avatar } from '../../components/ui/Avatar';
import { BTN_PRIMARY, BTN_SECONDARY, PANEL } from '../../components/ui/styles';
import { flowSearch } from '../../lib/flow';

interface TeamCardProps {
  professional: CatalogProfessionalView;
  services: string;
  currentYear: number;
  worksCount: number;
  onShowWorks: () => void;
}

/** "12 anos de profissão" a partir do ano de início; nada sem o ano. */
function careerLabel(startYear: number | null, currentYear: number): string | null {
  if (startYear === null) return null;
  const years = currentYear - startYear;
  if (years <= 0) return UI_MESSAGES.HOME.CAREER_NEW;
  if (years === 1) return UI_MESSAGES.HOME.CAREER_ONE_YEAR;
  return UI_MESSAGES.HOME.CAREER_YEARS.replace('{n}', String(years));
}

/** Ícone do Instagram (decorativo). */
function InstagramIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Cartão de um profissional: foto, especialidade, tempo de profissão, Instagram, trabalhos e atalho para agendar com ele. */
export function TeamCard({ professional, services, currentYear, worksCount, onShowWorks }: TeamCardProps) {
  const { id, name, photoUrl, specialty, careerStartYear, instagram } = professional;
  const career = careerLabel(careerStartYear, currentYear);
  const titleId = `team-${id}`;

  return (
    <article aria-labelledby={titleId} className={`${PANEL} flex h-full flex-col overflow-hidden`}>
      {photoUrl ? (
        <img
          src={photoUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="block aspect-[4/3] w-full object-cover sm:aspect-square"
        />
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-4">
          {photoUrl ? null : <Avatar name={name} photoUrl={null} />}
          <div className="min-w-0 flex-1">
            <h3 id={titleId} className="m-0 text-lg font-semibold">
              {name}
            </h3>
            {specialty ? <p className="m-0 text-[15px] font-medium text-cognac">{specialty}</p> : null}
          </div>
          {instagram ? (
            <a
              href={`https://instagram.com/${instagram}`}
              target="_blank"
              rel="noreferrer"
              aria-label={UI_MESSAGES.HOME.INSTAGRAM_OF.replace('{nome}', name)}
              className="press -mt-1 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-mist hover:text-ink"
            >
              <InstagramIcon />
            </a>
          ) : null}
        </div>
        {career ? <p className="m-0 mt-3 text-sm text-muted">{career}</p> : null}
        {services ? <p className="m-0 mt-1 text-sm text-muted">{services}</p> : null}
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          <Link
            to={`/agendar/servicos${flowSearch({ serviceIds: [], professionalId: id })}`}
            className={`${BTN_PRIMARY} min-h-11 flex-[1_1_160px] px-4`}
          >
            {UI_MESSAGES.HOME.BOOK_WITH.replace('{nome}', name)}
          </Link>
          {worksCount > 0 ? (
            <button
              type="button"
              onClick={onShowWorks}
              className={`${BTN_SECONDARY} min-h-11 flex-[1_1_160px] cursor-pointer px-4`}
            >
              {UI_MESSAGES.HOME.SEE_WORKS.replace('{n}', String(worksCount))}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
