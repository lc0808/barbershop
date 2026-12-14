import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import { Link, Navigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { useProfessionals, useServices } from '../../lib/queries';
import { useFlow } from './useFlow';

const OPTION = 'flex min-h-20 items-center gap-4 border-2 border-ink p-4 no-underline';

/** Passo 2: "qualquer barbeiro" ou um profissional que faça todos os serviços escolhidos. */
export function ProfessionalStep() {
  const { state, redirectTo } = useFlow('profissional');
  const professionals = useProfessionals();
  const services = useServices();
  if (redirectTo) return <Navigate to={redirectTo} replace />;
  const error = professionals.error ?? services.error;

  /** Link para o passo 3 com o profissional escolhido. */
  const hrefFor = (professionalId: string) =>
    `/agendar/horario${flowSearch({ serviceIds: state.serviceIds, professionalId })}`;

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.PROFESSIONAL_TITLE}
      step={2}
      backTo={`/agendar/servicos${flowSearch(state)}`}
    >
      {error ? (
        <p role="alert" className="font-mono text-sm">
          {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
        </p>
      ) : null}
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
        <li className="sm:col-span-2">
          <Link
            to={hrefFor(ANY_PROFESSIONAL)}
            className={`${OPTION} bg-accent text-ink hover:bg-ink hover:text-paper`}
          >
            <span className="flex flex-1 flex-col gap-1">
              <span className="text-3xl font-black uppercase condensed">{UI_MESSAGES.FLOW.ANY_TITLE}</span>
              <span className="font-mono text-[13px]">{UI_MESSAGES.FLOW.ANY_HINT}</span>
            </span>
            <span aria-hidden="true" className="font-mono text-xl">
              →
            </span>
          </Link>
        </li>
        {professionals.data?.professionals.map((professional, index) => {
          const missing = state.serviceIds.filter((id) => !professional.serviceIds.includes(id));
          const content = (
            <>
              <span
                aria-hidden="true"
                className="flex size-14 shrink-0 items-center justify-center bg-ink text-3xl font-black text-accent condensed"
              >
                {professional.name.charAt(0)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-mono text-[12px] uppercase">
                  {UI_MESSAGES.HOME.CHAIR} {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-2xl font-extrabold uppercase semi-condensed">{professional.name}</span>
                {missing.length > 0 ? (
                  <span className="font-mono text-[13px]">
                    {UI_MESSAGES.FLOW.DOES_NOT_DO}{' '}
                    {services.data?.services
                      .filter((service) => missing.includes(service.id))
                      .map((service) => service.name)
                      .join(', ')}
                  </span>
                ) : null}
              </span>
            </>
          );
          return (
            <li key={professional.id}>
              {missing.length > 0 ? (
                <div aria-disabled="true" className={`${OPTION} border-dashed text-muted`}>
                  {content}
                </div>
              ) : (
                <Link
                  to={hrefFor(professional.id)}
                  className={`${OPTION} bg-paper-soft text-ink hover:bg-ink hover:text-paper`}
                >
                  {content}
                  <span aria-hidden="true" className="font-mono text-xl">
                    →
                  </span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </StepShell>
  );
}
