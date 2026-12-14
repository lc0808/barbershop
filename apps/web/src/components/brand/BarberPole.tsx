/** Poste de barbeiro com as listras girando (decorativo); acompanha a altura do contêiner. */
export function BarberPole() {
  return (
    <div aria-hidden="true" className="flex w-12 shrink-0 flex-col items-center sm:w-20 lg:w-24">
      <div className="h-6 w-full rounded-t-[48px] rounded-b-md bg-ink sm:h-10" />
      <div
        className="anim-pole w-3/4 flex-1 border-x-4 border-ink"
        style={{
          background:
            'repeating-linear-gradient(-35deg, var(--color-accent) 0 16px, var(--color-paper) 16px 32px, var(--color-ink) 32px 48px, var(--color-paper) 48px 64px)',
          backgroundSize: '100% 96px',
        }}
      />
      <div className="h-6 w-full rounded-t-md rounded-b-[48px] bg-ink sm:h-10" />
    </div>
  );
}
