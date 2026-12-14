import { Navigate, useLocation, useNavigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { errorMessage } from '../../lib/errors';
import { flowSearch, type FlowState } from '../../lib/flow';
import { ContinueAction } from './ContinueAction';
import { SlotPicker } from './SlotPicker';
import { useFlow } from './useFlow';
import { useFlowSummary } from './useFlowSummary';

export interface TimeStepState {
  notice?: string;
  draft?: unknown;
}

/** Passo 3: dia e horário; escolher marca o horário e libera "Continuar". Repassa o rascunho do cliente após um conflito. */
export function TimeStep() {
  const { state, redirectTo } = useFlow('horario');
  const navigate = useNavigate();
  const location = useLocation();
  const carried = (location.state ?? {}) as TimeStepState;
  const summary = useFlowSummary(state);
  if (redirectTo) return <Navigate to={redirectTo} replace />;
  const base = { serviceIds: state.serviceIds, professionalId: state.professionalId as string };

  /** Atualiza a URL do passo mantendo o aviso e o rascunho. */
  const go = (next: FlowState) =>
    void navigate(`/agendar/horario${flowSearch(next)}`, { replace: true, state: location.state });

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.TIME_TITLE}
      step={3}
      backTo={`/agendar/profissional${flowSearch({ serviceIds: state.serviceIds })}`}
      businessName={summary.businessName}
      summary={{
        ...summary,
        action: (
          <ContinueAction
            to={state.date && state.startsAt ? `/agendar/dados${flowSearch(state)}` : null}
            state={carried.draft ? { draft: carried.draft } : undefined}
            disabledLabel={UI_MESSAGES.FLOW.PICK_TIME}
          />
        ),
      }}
    >
      {carried.notice ? (
        <p
          role="alert"
          className="m-0 mb-6 rounded-xl border border-red/30 bg-red/[0.06] p-4 text-[15px] text-ink"
        >
          {errorMessage(carried.notice)}
        </p>
      ) : null}
      <SlotPicker
        serviceIds={state.serviceIds}
        professionalId={base.professionalId}
        date={state.date}
        selected={state.startsAt}
        onDateChange={(date) => go({ ...base, date })}
        onSelect={(slot, date) => go({ ...base, date, startsAt: slot.startsAt })}
      />
    </StepShell>
  );
}
