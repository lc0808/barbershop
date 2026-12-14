import { useSearchParams } from 'react-router';
import { flowSearch, missingStep, parseFlow, type FlowState, type FlowStep } from '../../lib/flow';

/** Estado do fluxo lido da URL e, se faltar dado de um passo anterior, o caminho para onde redirecionar. */
export function useFlow(step: FlowStep): { state: FlowState; redirectTo: string | null } {
  const [params] = useSearchParams();
  const state = parseFlow(params);
  const missing = missingStep(step, state);
  return { state, redirectTo: missing ? `/agendar/${missing}${flowSearch(state)}` : null };
}
