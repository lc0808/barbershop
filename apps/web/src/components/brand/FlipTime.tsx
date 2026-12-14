/** Horário em plaquinhas, como os painéis de aeroporto, com animação de virada ao aparecer. */
export function FlipTime({ time, delayMs = 0 }: { time: string; delayMs?: number }) {
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {time.split('').map((char, index) => (
        <span
          key={index}
          className="anim-flip flex h-9 w-6 sm:h-10 sm:w-7 items-center justify-center rounded-sm bg-ink-soft font-mono text-xl sm:text-2xl font-semibold text-paper shadow-[inset_0_-20px_0_#1e1d19]"
          style={{ animationDelay: `${delayMs + index * 40}ms` }}
        >
          {char}
        </span>
      ))}
    </span>
  );
}
