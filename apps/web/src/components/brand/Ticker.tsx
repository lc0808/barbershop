import { ScissorsIcon } from './Icons';

/** Letreiro corrido com as palavras repetidas e tesouras entre elas (decorativo). */
export function Ticker({ words }: { words: readonly string[] }) {
  const items = [...words, ...words];
  return (
    <div aria-hidden="true" className="overflow-hidden border-t-2 border-ink bg-ink py-4 text-paper sm:py-6">
      <div className="anim-ticker flex w-max items-center gap-8 text-4xl font-black uppercase condensed sm:gap-10 sm:text-6xl">
        {items.map((word, index) => (
          <span key={`${word}-${index}`} className="flex items-center gap-8 sm:gap-10">
            {word}
            <span className="text-accent">
              <ScissorsIcon size={36} strokeWidth={2.2} />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
