import { ANY_PROFESSIONAL } from '@barbershop/contracts';
import { Link, Navigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { useProfessionals, useServices } from '../../lib/queries';
import { useFlow } from './useFlow';
import { useFlowSummary } from './useFlowSummary';

const OPTION = 'flex min-h-20 items-center gap-4 rounded-xl border p-4 no-underline sm:px-5';

/** Seta à direita das opções clicáveis (decorativa). */
function Chevron() {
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
      className="shrink-0 text-muted"
    >
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

/** Passo 2: qualquer profissional ou um que faça todos os serviços escolhidos; quem não faz aparece desabilitado com o motivo. */
export function ProfessionalStep() {
  const { state, redirectTo } = useFlow('profissional');
  const professionals = useProfessionals();
  const services = useServices();
  const summary = useFlowSummary(state);
  if (redirectTo) return <Navigate to={redirectTo} replace />;
  const error = professionals.error ?? services.error;

  /** Link para o passo 3 com o profissional escolhido. */
  const hrefFor = (professionalId: string) =>
    `/agendar/horario${flowSearch({ serviceIds: state.serviceIds, professionalId })}`;

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.PROFESSIONAL_TITLE}
      step={2}
      backTo={`/agendar/servicos${flowSearch({ serviceIds: state.serviceIds })}`}
      businessName={summary.businessName}
      summary={{ ...summary, professional: undefined }}
    >
      {error ? (
        <p role="alert" className="m-0 mb-4 text-[15px] text-red">
          {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
        </p>
      ) : null}
      <ul className="m-0 grid list-none gap-3 p-0">
        <li>
          <Link
            to={hrefFor(ANY_PROFESSIONAL)}
            className={`${OPTION} press border-line text-ink hover:border-navy`}
          >
            <span aria-hidden="true" className="pole-static size-12 shrink-0 rounded-full" />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold">{UI_MESSAGES.FLOW.ANY_TITLE}</span>
              <span className="block text-[15px] text-muted">{UI_MESSAGES.FLOW.ANY_HINT}</span>
            </span>
            <Chevron />
          </Link>
        </li>
        {professionals.data?.professionals.map((professional) => {
          const missing = (services.data?.services ?? []).filter(
            (service) =>
              state.serviceIds.includes(service.id) && !professional.serviceIds.includes(service.id),
          );
          const avatar = (
            <span
              aria-hidden="true"
              className={`flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold ${missing.length > 0 ? 'bg-line text-muted' : 'bg-navy text-white'}`}
            >
              {professional.name.charAt(0)}
            </span>
          );
          return (
            <li key={professional.id}>
              {missing.length > 0 ? (
                <div
                  role="group"
                  aria-disabled="true"
                  aria-label={professional.name}
                  className={`${OPTION} border-dashed border-line text-muted`}
                >
                  {avatar}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-semibold">{professional.name}</span>
                    <span className="block text-[15px]">
                      {UI_MESSAGES.FLOW.DOES_NOT_DO}{' '}
                      {missing.map((service) => service.name.toLowerCase()).join(', ')}
                    </span>
                  </span>
                </div>
              ) : (
                <Link
                  to={hrefFor(professional.id)}
                  className={`${OPTION} press border-line text-ink hover:border-navy`}
                >
                  {avatar}
                  <span className="min-w-0 flex-1 text-[17px] font-semibold">{professional.name}</span>
                  <Chevron />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </StepShell>
  );
}
