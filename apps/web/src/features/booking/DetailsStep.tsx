import type { CreateBookingBody } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { BTN_PRIMARY } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { maskPhone, NAME_MAX, NOTES_MAX, validateCustomer, type CustomerErrors } from '../../lib/customer';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { useFlow } from './useFlow';
import { useFlowSummary } from './useFlowSummary';

interface Draft {
  name: string;
  phone: string;
  notes: string;
}

const EMPTY: Draft = { name: '', phone: '', notes: '' };
const CONFLICTS = new Set(['SLOT_TAKEN', 'SLOT_UNAVAILABLE']);
const FIELD =
  'min-h-12 w-full rounded-[10px] border border-line bg-paper px-4 text-base text-ink transition-colors duration-200 hover:border-ink/30 focus:border-forest aria-[invalid=true]:border-red';
const FORM_ID = 'customer-details';

/** Lê o rascunho repassado pelo passo 3 depois de um conflito, se for válido. */
function carriedDraft(state: unknown): Draft {
  if (state && typeof state === 'object' && 'draft' in state) {
    const draft = state.draft as Partial<Draft> | undefined;
    return { name: draft?.name ?? '', phone: draft?.phone ?? '', notes: draft?.notes ?? '' };
  }
  return EMPTY;
}

/** Passo 4: nome, WhatsApp e observação; confirma na API e abre o agendamento. */
export function DetailsStep() {
  const { state, redirectTo } = useFlow('dados');
  const navigate = useNavigate();
  const location = useLocation();
  const ids = useId();
  const [draft, setDraft] = useState<Draft>(() => carriedDraft(location.state));
  const [errors, setErrors] = useState<CustomerErrors>({});
  const summary = useFlowSummary(state);
  const timeStepSearch = flowSearch({
    serviceIds: state.serviceIds,
    ...(state.professionalId ? { professionalId: state.professionalId } : {}),
    ...(state.date ? { date: state.date } : {}),
  });
  const booking = useMutation({
    mutationFn: (body: CreateBookingBody) => api.createBooking(body),
    onSuccess: (result) =>
      void navigate(`/agendamento/${encodeURIComponent(result.manageToken)}?novo=1`, { replace: true }),
    onError: (error) => {
      if (error instanceof ApiError && CONFLICTS.has(error.code)) {
        void navigate(`/agendar/horario${timeStepSearch}`, {
          state: { notice: error.code, draft },
        });
      }
      if (error instanceof ApiError && error.code === 'INVALID_PHONE') setErrors({ phone: 'PHONE' });
    },
  });
  if (redirectTo) return <Navigate to={redirectTo} replace />;

  const apiError =
    booking.error instanceof ApiError &&
    !CONFLICTS.has(booking.error.code) &&
    booking.error.code !== 'INVALID_PHONE';

  /** Valida no navegador e envia o agendamento. */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateCustomer(draft);
    setErrors(found);
    if (found.name || found.phone) return;
    const notes = draft.notes.trim();
    booking.mutate({
      serviceIds: state.serviceIds,
      professionalId: state.professionalId as string,
      startsAt: state.startsAt as string,
      customer: { name: draft.name.trim(), phone: draft.phone, ...(notes ? { notes } : {}) },
    });
  };

  const confirm = (
    <button
      type="submit"
      form={FORM_ID}
      disabled={booking.isPending}
      className={`${BTN_PRIMARY} min-h-13 w-full`}
    >
      {booking.isPending ? UI_MESSAGES.FLOW.SENDING : UI_MESSAGES.FLOW.CONFIRM}
    </button>
  );

  return (
    <StepShell
      title={UI_MESSAGES.FLOW.DETAILS_TITLE}
      step={4}
      backTo={`/agendar/horario${flowSearch(state)}`}
      businessName={summary.businessName}
      summary={{ ...summary, action: confirm }}
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-name`} className="text-[15px] font-medium">
            {UI_MESSAGES.FLOW.NAME}
          </label>
          <input
            id={`${ids}-name`}
            className={FIELD}
            autoComplete="name"
            maxLength={NAME_MAX}
            value={draft.name}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${ids}-name-error` : undefined}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          {errors.name ? (
            <p id={`${ids}-name-error`} className="m-0 text-sm text-red">
              {UI_MESSAGES.FLOW.NAME_ERROR}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-phone`} className="text-[15px] font-medium">
            {UI_MESSAGES.FLOW.PHONE}
          </label>
          <input
            id={`${ids}-phone`}
            className={FIELD}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={draft.phone}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={`${ids}-phone-${errors.phone ? 'error' : 'hint'}`}
            onChange={(event) => setDraft({ ...draft, phone: maskPhone(event.target.value) })}
          />
          <p
            id={`${ids}-phone-${errors.phone ? 'error' : 'hint'}`}
            className={`m-0 text-sm ${errors.phone ? 'text-red' : 'text-muted'}`}
          >
            {errors.phone ? UI_MESSAGES.FLOW.PHONE_ERROR : UI_MESSAGES.FLOW.PHONE_HINT}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-notes`} className="text-[15px] font-medium">
            {UI_MESSAGES.FLOW.NOTES}
          </label>
          <textarea
            id={`${ids}-notes`}
            className={`${FIELD} min-h-24 py-3`}
            maxLength={NOTES_MAX}
            value={draft.notes}
            onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
          />
        </div>
        {apiError ? (
          <p role="alert" className="m-0 rounded-xl border border-red/30 bg-red/[0.06] p-4 text-[15px]">
            {errorMessage((booking.error as ApiError).code)}
          </p>
        ) : null}
      </form>
    </StepShell>
  );
}
