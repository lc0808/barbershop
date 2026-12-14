export interface FlowState {
  serviceIds: string[];
  professionalId?: string | undefined;
  date?: string | undefined;
  startsAt?: string | undefined;
}

export type FlowStep = 'servicos' | 'profissional' | 'horario' | 'dados';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Lê o estado do agendamento da URL, descartando valores vazios ou malformados. */
export function parseFlow(params: URLSearchParams): FlowState {
  const state: FlowState = {
    serviceIds: (params.get('servicos') ?? '').split(',').filter(Boolean),
  };
  const professionalId = params.get('profissional');
  const date = params.get('data');
  const startsAt = params.get('hora');
  if (professionalId) state.professionalId = professionalId;
  if (date && DATE.test(date)) state.date = date;
  if (startsAt && !Number.isNaN(Date.parse(startsAt))) state.startsAt = startsAt;
  return state;
}

/** Escreve o estado do agendamento como query string (chaves em português, só o que estiver preenchido). */
export function flowSearch(state: FlowState): string {
  const params = new URLSearchParams();
  if (state.serviceIds.length > 0) params.set('servicos', state.serviceIds.join(','));
  if (state.professionalId) params.set('profissional', state.professionalId);
  if (state.date) params.set('data', state.date);
  if (state.startsAt) params.set('hora', state.startsAt);
  const search = params.toString();
  return search ? `?${search}` : '';
}

/** Primeiro passo anterior cujo dado falta para abrir `step`, ou `null` se está tudo preenchido. */
export function missingStep(step: FlowStep, state: FlowState): FlowStep | null {
  if (step === 'servicos') return null;
  if (state.serviceIds.length === 0) return 'servicos';
  if (step === 'profissional') return null;
  if (!state.professionalId) return 'profissional';
  if (step === 'horario') return null;
  if (!state.date || !state.startsAt) return 'horario';
  return null;
}
