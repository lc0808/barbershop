import { useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { ServiceIcon } from '../../components/brand/Icons';
import { ContinueButton, StepShell } from '../../components/layout/StepShell';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch, parseFlow } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useServices } from '../../lib/queries';

/** Passo 1: escolha de um ou mais serviços, com duração e preço somados no resumo. */
export function ServicesStep() {
  const [params, setParams] = useSearchParams();
  const selected = parseFlow(params).serviceIds;
  const services = useServices();
  const chosen = services.data?.services.filter((service) => selected.includes(service.id)) ?? [];
  const minutes = chosen.reduce((sum, service) => sum + service.durationMin, 0);
  const cents = chosen.reduce((sum, service) => sum + service.priceCents, 0);

  /** Marca ou desmarca um serviço, mantendo a ordem do catálogo e descartando escolhas seguintes. */
  const toggle = (id: string) => {
    const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
    const ordered =
      services.data?.services.map((service) => service.id).filter((item) => next.includes(item)) ?? next;
    setParams(new URLSearchParams(flowSearch({ serviceIds: ordered })), { replace: true });
  };

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.SERVICES_TITLE}
      step={1}
      backTo="/"
      summary={
        <>
          <span className="font-mono text-sm">
            {chosen.length > 0
              ? `${chosen.length} ${chosen.length === 1 ? UI_MESSAGES.FLOW.SERVICE_ONE : UI_MESSAGES.FLOW.SERVICE_MANY} · ${minutes} min · ${formatPrice(cents)}`
              : UI_MESSAGES.FLOW.SERVICES_HINT}
          </span>
          <ContinueButton
            to={
              chosen.length > 0
                ? `/agendar/profissional${flowSearch({ serviceIds: chosen.map((s) => s.id) })}`
                : null
            }
          />
        </>
      }
    >
      {services.error ? (
        <p role="alert" className="font-mono text-sm">
          {errorMessage(services.error instanceof ApiError ? services.error.code : 'INTERNAL')}
        </p>
      ) : null}
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
        {services.data?.services.map((service, index) => {
          const checked = selected.includes(service.id);
          return (
            <li key={service.id}>
              <label
                className={`flex min-h-24 cursor-pointer items-center gap-4 border-2 border-ink p-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${checked ? 'bg-ink text-paper' : 'bg-paper-soft'}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggle(service.id)}
                />
                <span className={checked ? 'text-accent' : ''}>
                  <ServiceIcon index={index} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-2xl font-extrabold uppercase semi-condensed">{service.name}</span>
                  <span className="font-mono text-[13px]">
                    {service.durationMin} min · {formatPrice(service.priceCents)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-7 shrink-0 items-center justify-center border-2 font-mono text-sm ${checked ? 'border-accent bg-accent text-ink' : 'border-ink'}`}
                >
                  {checked ? '✓' : ''}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </StepShell>
  );
}
