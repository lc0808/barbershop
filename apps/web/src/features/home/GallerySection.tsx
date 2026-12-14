import type { CatalogProfessionalView, GalleryPhotoView } from '@barbershop/contracts';
import { useCallback, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { ChipScroller } from '../../components/ui/ChipScroller';
import { WRAP } from '../../components/ui/styles';
import { GalleryViewer } from './GalleryViewer';

export const GALLERY_ID = 'trabalhos';

const CHIP =
  'press inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-line bg-paper px-4 text-sm font-medium whitespace-nowrap text-ink aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-white';

interface GallerySectionProps {
  photos: GalleryPhotoView[];
  professionals: CatalogProfessionalView[];
  professionalId: string | null;
  onClearProfessional: () => void;
}

/** Galeria de trabalhos: filtro por estilo (e por profissional, vindo da equipe) e foto ampliada ao clicar. */
export function GallerySection({
  photos,
  professionals,
  professionalId,
  onClearProfessional,
}: GallerySectionProps) {
  const [style, setStyle] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const styles = [...new Set(photos.map((photo) => photo.style))];
  const visible = photos.filter(
    (photo) =>
      (!style || photo.style === style) && (!professionalId || photo.professionalId === professionalId),
  );
  const nameOf = (id: string | null) => professionals.find((item) => item.id === id)?.name ?? null;
  const filteredName = nameOf(professionalId);

  return (
    <section id={GALLERY_ID} aria-labelledby="works-title" className={`${WRAP} scroll-mt-20 py-16 lg:py-24`}>
      <h2 id="works-title" className="m-0 text-3xl font-semibold sm:text-4xl">
        {UI_MESSAGES.HOME.WORKS}
      </h2>
      <p className="m-0 mt-4 max-w-[52ch] text-[17px] text-muted">{UI_MESSAGES.HOME.WORKS_LEAD}</p>
      <ChipScroller
        role="group"
        aria-label={UI_MESSAGES.HOME.WORKS_FILTER}
        activeKey={`${style}-${professionalId}`}
        className="mt-8 sm:flex-wrap"
      >
        {[null, ...styles].map((item) => (
          <button
            key={item ?? 'all'}
            type="button"
            aria-pressed={style === item}
            onClick={() => setStyle(item)}
            className={CHIP}
          >
            {item ?? UI_MESSAGES.HOME.WORKS_ALL}
          </button>
        ))}
        {filteredName ? (
          <button
            type="button"
            onClick={onClearProfessional}
            aria-label={`${UI_MESSAGES.HOME.WORKS_OF.replace('{nome}', filteredName)}, ${UI_MESSAGES.HOME.WORKS_CLEAR}`}
            className={`${CHIP} border-cognac bg-cognac/10`}
          >
            {UI_MESSAGES.HOME.WORKS_OF.replace('{nome}', filteredName)}
            <span aria-hidden="true" className="text-base leading-none">
              ×
            </span>
          </button>
        ) : null}
      </ChipScroller>
      <ul className="m-0 mt-6 grid list-none grid-cols-2 gap-2 p-0 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {visible.map((photo, index) => (
          <li key={photo.id} className="rise" style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={photo.alt}
              className="group relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden rounded-xl border-0 bg-mist p-0"
            >
              <img
                src={photo.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="block size-full object-cover transition-transform duration-500 ease-[var(--ease-out)] group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <span className="absolute bottom-2 left-2 rounded-full bg-paper/92 px-2.5 py-1 text-xs font-semibold text-ink">
                {photo.style}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null ? (
        <GalleryViewer
          photos={visible}
          index={open}
          professionalName={nameOf}
          onIndexChange={setOpen}
          onClose={close}
        />
      ) : null}
    </section>
  );
}
