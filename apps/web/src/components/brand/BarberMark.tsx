import { useId } from 'react';

/** Marca: ícone de poste de barbeiro (tampas e cilindro com listras na cor de ação) num selo na cor da marca; decorativa. */
export function BarberMark({ size = 36 }: { size?: number }) {
  const clip = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" className="shrink-0">
      <rect width="36" height="36" rx="10" fill="var(--color-brand)" />
      <defs>
        <clipPath id={clip}>
          <rect x="14" y="10" width="8" height="16" rx="1" />
        </clipPath>
      </defs>
      <circle cx="18" cy="6.2" r="1.6" fill="#fff" />
      <rect x="12.5" y="7.6" width="11" height="2.4" rx="1.2" fill="#fff" />
      <rect x="14" y="10" width="8" height="16" fill="#fff" />
      <g clipPath={`url(#${clip})`}>
        {[-6, 2, 10, 18].map((offset) => (
          <g key={offset}>
            <path
              d={`M10 ${offset + 10} L26 ${offset + 2} L26 ${offset + 4.4} L10 ${offset + 12.4}Z`}
              fill="var(--color-action)"
            />
            <path
              d={`M10 ${offset + 14} L26 ${offset + 6} L26 ${offset + 8.4} L10 ${offset + 16.4}Z`}
              fill="var(--color-action)"
            />
          </g>
        ))}
      </g>
      <rect x="12.5" y="26" width="11" height="2.4" rx="1.2" fill="#fff" />
      <rect x="16" y="28.4" width="4" height="1.8" rx="0.9" fill="#fff" />
    </svg>
  );
}
