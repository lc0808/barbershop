import type { BusinessResponse } from '@barbershop/contracts';
import { UI_MESSAGES } from '../../app/messages';

const RATING = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const COUNT = new Intl.NumberFormat('pt-BR');

/** Nota do Google ao lado do status ("★ 4,9 · 312 avaliações no Google"); com link para as avaliações quando houver; sem nota, nada. */
export function ReviewsBadge({ reviews }: { reviews: BusinessResponse['reviews'] }) {
  if (reviews.rating === null || reviews.count === null) return null;
  const rating = RATING.format(reviews.rating);
  const count = COUNT.format(reviews.count);
  const content = (
    <>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="text-brass"
      >
        <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
      </svg>
      <span className="font-semibold text-ink">{rating}</span>
      <span aria-hidden="true">·</span>
      {UI_MESSAGES.HOME.REVIEWS_TEXT.replace('{n}', count)}
    </>
  );
  const label = UI_MESSAGES.HOME.REVIEWS_LABEL.replace('{nota}', rating).replace('{n}', count);
  const className = 'inline-flex items-center gap-1.5 text-sm text-muted';
  return reviews.url ? (
    <a
      href={reviews.url}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className={`${className} no-underline hover:text-ink hover:underline`}
    >
      {content}
    </a>
  ) : (
    <p role="img" aria-label={label} className={`${className} m-0`}>
      {content}
    </p>
  );
}
