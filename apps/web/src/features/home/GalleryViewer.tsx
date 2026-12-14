import type { GalleryPhotoView } from '@barbershop/contracts';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY } from '../../components/ui/styles';
import { flowSearch } from '../../lib/flow';

interface GalleryViewerProps {
  photos: GalleryPhotoView[];
  index: number;
  professionalName: (id: string | null) => string | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const ROUND =
  'press flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-ink/55 text-white backdrop-blur hover:bg-ink/75';

/** Seta decorativa para a esquerda ou a direita. */
function Arrow({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

/** Visualização ampliada de uma foto da galeria: anterior/próxima por botão ou seta do teclado, Esc ou fundo fecha e devolve o foco. */
export function GalleryViewer({
  photos,
  index,
  professionalName,
  onIndexChange,
  onClose,
}: GalleryViewerProps) {
  const opener = useRef<Element | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const photo = photos[index];
  const total = photos.length;
  const step = (delta: number) => onIndexChange((index + delta + total) % total);

  useEffect(() => {
    opener.current = document.activeElement;
    closeButton.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (total < 2) return;
      if (event.key === 'ArrowRight') onIndexChange((index + 1) % total);
      if (event.key === 'ArrowLeft') onIndexChange((index - 1 + total) % total);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, total, onClose, onIndexChange]);

  if (!photo) return null;
  const name = professionalName(photo.professionalId);

  return createPortal(
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-8">
      <div aria-hidden="true" className="fade-in absolute inset-0 bg-ink/85" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={photo.alt}
        className="sheet-in relative flex max-h-full w-full max-w-[720px] flex-col overflow-hidden rounded-2xl bg-paper"
      >
        <div className="relative min-h-0 flex-1 bg-ink">
          <img
            key={photo.id}
            src={photo.imageUrl}
            alt={photo.alt}
            className="fade-in block max-h-[68dvh] w-full object-contain"
          />
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label={UI_MESSAGES.HOME.CONFIRM_CLOSE}
            className={`${ROUND} absolute top-3 right-3`}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {total > 1 ? (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={UI_MESSAGES.HOME.WORKS_PREV}
                className={`${ROUND} absolute top-1/2 left-3 -translate-y-1/2`}
              >
                <Arrow direction="left" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={UI_MESSAGES.HOME.WORKS_NEXT}
                className={`${ROUND} absolute top-1/2 right-3 -translate-y-1/2`}
              >
                <Arrow direction="right" />
              </button>
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5 sm:px-6">
          <div className="min-w-0">
            <p className="m-0 font-semibold">{photo.style}</p>
            <p className="m-0 text-sm text-muted">
              {name ? `${UI_MESSAGES.HOME.WORKS_BY.replace('{nome}', name)} · ` : ''}
              {UI_MESSAGES.HOME.WORKS_POSITION.replace('{n}', String(index + 1)).replace(
                '{total}',
                String(total),
              )}
            </p>
          </div>
          {name && photo.professionalId ? (
            <Link
              to={`/agendar/servicos${flowSearch({ serviceIds: [], professionalId: photo.professionalId })}`}
              className={`${BTN_PRIMARY} w-full sm:w-auto`}
            >
              {UI_MESSAGES.HOME.BOOK_WITH.replace('{nome}', name)}
            </Link>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
