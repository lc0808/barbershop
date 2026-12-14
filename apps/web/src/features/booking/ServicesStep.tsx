import { useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch, parseFlow } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useServices } from '../../lib/queries';
import { PopularBadge } from '../../components/ui/PopularBadge';
import { coveringCombo, savingsLabel, toggleService } from '../../lib/catalog';
import { ContinueAction } from './ContinueAction';
import { useFlowSummary } from './useFlowSummary';

/** Passo 1: escolha de um ou mais serviços; o resumo soma duração e preço. */
export function ServicesStep() {
  const [params, setParams] = useSearchParams();
  const state = parseFlow(params);
  const services = useServices();
  const summary = useFlowSummary(state);

  /** Marca ou desmarca um serviço, mantendo profissional e dia; o horário sai porque a duração mudou. */
  const toggle = (id: string) => {
    const serviceIds = toggleService(state.serviceIds, id, services.data?.services ?? []);
    setParams(new URLSearchParams(flowSearch({ ...state, serviceIds, startsAt: undefined })), {
      replace: true,
    });
  };

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.SERVICES_TITLE}
      step={1}
      backTo="/"
      businessName={summary.businessName}
      summary={{
        ...summary,
        action: (
          <ContinueAction
            to={
              summary.services.length > 0
                ? `/agendar/profissional${flowSearch({ ...state, serviceIds: summary.services.map((s) => s.id) })}`
                : null
            }
            disabledLabel={UI_MESSAGES.FLOW.SERVICES_EMPTY}
          />
        ),
      }}
    >
      {services.error ? (
        <p role="alert" className="m-0 mb-4 text-[15px] text-red">
          {errorMessage(services.error instanceof ApiError ? services.error.code : 'INTERNAL')}
        </p>
      ) : null}
      <ul className="m-0 grid list-none gap-3 p-0">
        {services.data?.services.map((service) => {
          const checked = state.serviceIds.includes(service.id);
          const combo = coveringCombo(service.id, state.serviceIds, services.data.services);
          return (
            <li key={service.id}>
              <label
                className={`flex min-h-20 items-center gap-4 rounded-xl border p-4 transition-colors duration-200 has-focus-visible:outline-3 has-focus-visible:outline-forest sm:px-5 ${
                  combo
                    ? 'cursor-not-allowed border-dashed border-line text-muted'
                    : `press cursor-pointer ${checked ? 'border-forest bg-forest/[0.04]' : 'border-line hover:border-ink/30'}`
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  disabled={Boolean(combo)}
                  onChange={() => toggle(service.id)}
                />
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-md border-[1.5px] transition-colors duration-200 ${
                    checked ? 'border-forest bg-forest text-white' : 'border-[#b9c0cc]'
                  }`}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={checked ? '' : 'invisible'}
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[17px] font-semibold">{service.name}</span>
                    {service.popular ? <PopularBadge /> : null}
                  </span>
                  {service.description ? (
                    <span className="block text-[15px] text-muted">{service.description}</span>
                  ) : null}
                  {savingsLabel(service, services.data.services) ? (
                    <span className="mt-1 block text-sm font-semibold text-forest">
                      {savingsLabel(service, services.data.services)}
                    </span>
                  ) : null}
                  {combo ? (
                    <span className="mt-1 block text-sm font-medium text-cognac">
                      {UI_MESSAGES.FLOW.INCLUDED_IN.replace('{combo}', combo.name)}
                    </span>
                  ) : null}
                </span>
                <span className="text-right">
                  <span className="block font-semibold">{formatPrice(service.priceCents)}</span>
                  <span className="block text-sm text-muted">
                    {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </StepShell>
  );
}
