import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { formatPrice } from '../../lib/format';
import { BarberMark } from '../brand/BarberMark';
import { PANEL } from '../ui/styles';

export interface SummaryData {
  services: { id: string; name: string; durationMin: number; priceCents: number }[];
  professional?: string | undefined;
  when?: string | undefined;
  time?: string | undefined;
  action?: ReactNode;
  extra?: ReactNode;
}

interface StepShellProps {
  title: string;
  step?: number;
  backTo?: string;
  businessName?: string | undefined;
  summary?: SummaryData | undefined;
  children: ReactNode;
}

/** Barra de progresso: etapas concluídas em azul, a atual com as listras do poste, as seguintes em cinza. */
function Progress({ step }: { step: number }) {
  return (
    <div aria-hidden="true" className="grid h-1 grid-cols-4 gap-1">
      {UI_MESSAGES.FLOW.STEPS.map((label, index) => (
        <span
          key={label}
          className={index + 1 < step ? 'bg-forest' : index + 1 === step ? 'pole-static' : 'bg-line'}
        />
      ))}
    </div>
  );
}

/** Etapas nomeadas do cabeçalho (desktop). */
function StepList({ step }: { step: number }) {
  return (
    <ol className="m-0 hidden list-none items-center gap-7 p-0 text-sm font-medium lg:flex">
      {UI_MESSAGES.FLOW.STEPS.map((label, index) => {
        const n = index + 1;
        const state = n < step ? 'done' : n === step ? 'current' : 'next';
        return (
          <li
            key={label}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`flex items-center gap-2 ${state === 'next' ? 'text-muted' : 'text-ink'}`}
          >
            <span
              aria-hidden="true"
              className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                state === 'done'
                  ? 'bg-forest text-white'
                  : state === 'current'
                    ? 'border-2 border-forest text-forest'
                    : 'border border-line'
              }`}
            >
              {state === 'done' ? '✓' : n}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

/** Resumo do agendamento: serviços com preço, profissional, data e total, e a ação da etapa. */
function SummaryPanel({ summary }: { summary: SummaryData }) {
  const total = summary.services.reduce((sum, service) => sum + service.priceCents, 0);
  return (
    <aside aria-label={UI_MESSAGES.FLOW.SUMMARY} className={`${PANEL} sticky top-6 hidden p-7 lg:block`}>
      <h2 className="m-0 text-lg font-semibold">{UI_MESSAGES.FLOW.SUMMARY}</h2>
      <ul className="m-0 mt-4 list-none border-t border-line p-0">
        {summary.services.map((service) => (
          <li key={service.id} className="flex justify-between gap-4 border-b border-line py-3">
            <span>
              <span className="block font-medium">{service.name}</span>
              <span className="text-sm text-muted">
                {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
              </span>
            </span>
            <span>{formatPrice(service.priceCents)}</span>
          </li>
        ))}
      </ul>
      {summary.professional ? (
        <p className="m-0 border-b border-line py-3">
          <span className="block font-medium">{summary.professional}</span>
          <span className="text-sm text-muted">{UI_MESSAGES.FLOW.PROFESSIONAL}</span>
        </p>
      ) : null}
      {summary.when ? (
        <p className="m-0 border-b border-line py-3">
          <span className="block font-medium">{summary.when}</span>
          {summary.time ? <span className="text-sm text-muted">{summary.time}</span> : null}
        </p>
      ) : null}
      {summary.extra}
      <p className="m-0 flex justify-between pt-4 text-lg font-semibold">
        <span>{UI_MESSAGES.FLOW.TOTAL}</span>
        <span>{formatPrice(total)}</span>
      </p>
      {summary.action ? <div className="mt-5 grid">{summary.action}</div> : null}
      <p className="m-0 mt-3 text-center text-[13px] text-muted">{UI_MESSAGES.FLOW.PAY_NOTE}</p>
    </aside>
  );
}

/** Barra inferior do celular: resumo em duas linhas, total e a ação da etapa. */
function SummaryBar({ summary }: { summary: SummaryData }) {
  const total = summary.services.reduce((sum, service) => sum + service.priceCents, 0);
  const minutes = summary.services.reduce((sum, service) => sum + service.durationMin, 0);
  const names = summary.services.map((service) => service.name).join(' + ');
  const detail = [
    summary.when,
    summary.time?.split('–')[0],
    minutes ? `${minutes} ${UI_MESSAGES.FLOW.MINUTES}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <section
      aria-label={UI_MESSAGES.FLOW.SUMMARY}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-paper px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_-16px_rgb(31_27_23/0.3)] lg:hidden"
    >
      {summary.services.length > 0 ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 truncate font-semibold">
              {names}
              {summary.professional ? ` com ${summary.professional}` : ''}
            </p>
            {detail ? <p className="m-0 truncate text-sm text-muted">{detail}</p> : null}
          </div>
          <span className="text-lg font-semibold">{formatPrice(total)}</span>
        </div>
      ) : null}
      {summary.action ? <div className="mt-3 grid">{summary.action}</div> : null}
    </section>
  );
}

/** Moldura das telas do fluxo: cabeçalho com marca e etapas, progresso, conteúdo em painel e resumo. */
export function StepShell({ title, step, backTo, businessName, summary, children }: StepShellProps) {
  return (
    <div className="min-h-dvh bg-mist text-ink">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex min-h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3 text-ink no-underline">
            <BarberMark size={32} />
            <span className="truncate font-semibold">{businessName ?? ''}</span>
          </Link>
          {step ? <StepList step={step} /> : null}
          {step ? (
            <span className="text-sm font-medium text-muted lg:hidden">
              {UI_MESSAGES.FLOW.STEP_OF.replace('{n}', String(step))}
            </span>
          ) : (
            <span />
          )}
        </div>
        {step ? <Progress step={step} /> : null}
      </header>
      <div
        className={`mx-auto grid w-full max-w-[1240px] grid-cols-1 items-start gap-8 px-4 py-6 sm:px-8 sm:py-10 ${summary ? 'pb-48 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-16' : 'pb-16'}`}
      >
        <main className={`${PANEL} min-w-0 p-5 sm:p-9`}>
          {backTo ? (
            <Link
              to={backTo}
              className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-medium text-muted no-underline hover:text-ink"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 5l-7 7 7 7" />
              </svg>
              {UI_MESSAGES.FLOW.BACK}
            </Link>
          ) : null}
          <h1 className="m-0 mt-2 text-[clamp(26px,3.4vw,34px)] leading-tight font-semibold">{title}</h1>
          <div className="mt-7">{children}</div>
        </main>
        {summary ? <SummaryPanel summary={summary} /> : null}
      </div>
      {summary ? <SummaryBar summary={summary} /> : null}
    </div>
  );
}
