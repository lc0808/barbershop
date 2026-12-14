import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StripeBand } from '../brand/StripeBand';

const TOTAL_STEPS = 4;

interface StepShellProps {
  title: string;
  step?: number;
  backTo?: string;
  children: ReactNode;
  summary?: ReactNode;
}

/** Moldura das telas do fluxo: faixa, voltar, progresso, título grande e resumo fixo no rodapé. */
export function StepShell({ title, step, backTo, children, summary }: StepShellProps) {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <StripeBand />
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-4 border-b-2 border-ink px-4 py-3 sm:px-8">
        {backTo ? (
          <Link
            to={backTo}
            className="inline-flex min-h-11 items-center font-mono text-[13px] text-ink uppercase no-underline"
          >
            {UI_MESSAGES.FLOW.BACK}
          </Link>
        ) : (
          <span />
        )}
        {step ? (
          <div className="flex items-center gap-3">
            <span className="font-mono text-[13px] uppercase">
              {UI_MESSAGES.FLOW.STEP} {step}/{TOTAL_STEPS}
            </span>
            <span aria-hidden="true" className="flex gap-1">
              {Array.from({ length: TOTAL_STEPS }, (_, index) => (
                <span key={index} className={`h-2 w-5 ${index < step ? 'bg-accent' : 'bg-ink/15'}`} />
              ))}
            </span>
          </div>
        ) : null}
      </header>
      <main className={`mx-auto max-w-3xl px-4 pt-8 sm:px-8 ${summary ? 'pb-44' : 'pb-16'}`}>
        <h1 className="m-0 mb-8 text-[clamp(56px,12vw,104px)] leading-[0.85] font-black uppercase condensed">
          {title}
        </h1>
        {children}
      </main>
      {summary ? (
        <section
          aria-label={UI_MESSAGES.FLOW.SUMMARY}
          className="fixed inset-x-0 bottom-0 z-10 bg-ink pb-[env(safe-area-inset-bottom)] text-paper"
        >
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
            {summary}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Botão principal do resumo: link quando liberado, botão desabilitado quando não. */
export function ContinueButton({
  to,
  label = UI_MESSAGES.FLOW.CONTINUE,
}: {
  to: string | null;
  label?: string;
}) {
  const className =
    'inline-flex min-h-12 items-center justify-center bg-accent px-6 font-mono text-sm font-semibold text-ink uppercase no-underline';
  if (!to)
    return (
      <button type="button" disabled className={`${className} cursor-not-allowed opacity-40`}>
        {label}
      </button>
    );
  return (
    <Link to={to} className={className}>
      {label}
    </Link>
  );
}
