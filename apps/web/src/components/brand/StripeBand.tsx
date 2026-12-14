/** Faixa listrada do poste de barbeiro, correndo na horizontal (decorativa). */
export function StripeBand() {
  return (
    <div
      aria-hidden="true"
      className="anim-band h-3.5"
      style={{
        background:
          'repeating-linear-gradient(90deg, var(--color-ink) 0 24px, var(--color-accent) 24px 48px, var(--color-paper) 48px 72px, var(--color-accent) 72px 96px)',
        backgroundSize: '96px 14px',
      }}
    />
  );
}
