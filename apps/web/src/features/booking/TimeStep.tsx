import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { SLOT_CLASS, SlotPicker } from './SlotPicker';
import { useFlow } from './useFlow';

export interface TimeStepState {
  notice?: string;
  draft?: unknown;
}

/** Passo 3: dia e horário; repassa ao passo 4 o rascunho do cliente quando voltou por conflito. */
export function TimeStep() {
  const { state, redirectTo } = useFlow('horario');
  const navigate = useNavigate();
  const location = useLocation();
  const carried = (location.state ?? {}) as TimeStepState;
  if (redirectTo) return <Navigate to={redirectTo} replace />;
  const base = { serviceIds: state.serviceIds, professionalId: state.professionalId as string };

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.TIME_TITLE}
      step={3}
      backTo={`/agendar/profissional${flowSearch(base)}`}
    >
      {carried.notice ? (
        <p role="alert" className="m-0 mb-6 bg-accent p-4 font-mono text-sm text-ink">
          {errorMessage(carried.notice)}
        </p>
      ) : null}
      <SlotPicker
        serviceIds={state.serviceIds}
        professionalId={base.professionalId}
        date={state.date}
        onDateChange={(date) =>
          void navigate(`/agendar/horario${flowSearch({ ...base, date })}`, {
            replace: true,
            state: location.state,
          })
        }
        renderSlot={(slot, date) => (
          <Link
            to={`/agendar/dados${flowSearch({ ...base, date, startsAt: slot.startsAt })}`}
            state={carried.draft ? { draft: carried.draft } : undefined}
            className={`${SLOT_CLASS} bg-paper-soft text-ink hover:bg-accent`}
          >
            {slot.time}
          </Link>
        )}
      />
    </StepShell>
  );
}
