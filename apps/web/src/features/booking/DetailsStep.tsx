import { ANY_PROFESSIONAL, type CreateBookingBody } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { api, ApiError } from '../../lib/api';
import { maskPhone, NAME_MAX, NOTES_MAX, validateCustomer, type CustomerErrors } from '../../lib/customer';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useBusiness, useProfessionals, useServices } from '../../lib/queries';
import { formatDayMonth, formatTime, weekdayShort } from '../../lib/time';
import { useFlow } from './useFlow';

interface Draft {
  name: string;
  phone: string;
  notes: string;
}

const EMPTY: Draft = { name: '', phone: '', notes: '' };
const CONFLICTS = new Set(['SLOT_TAKEN', 'SLOT_UNAVAILABLE']);
const FIELD =
  'min-h-12 w-full border-2 border-ink bg-paper-soft px-4 font-mono text-base text-ink aria-[invalid=true]:border-accent';

/** Lê o rascunho repassado pelo passo 3 depois de um conflito, se for válido. */
function carriedDraft(state: unknown): Draft {
  if (state && typeof state === 'object' && 'draft' in state) {
    const draft = state.draft as Partial<Draft> | undefined;
    return { name: draft?.name ?? '', phone: draft?.phone ?? '', notes: draft?.notes ?? '' };
  }
  return EMPTY;
}

/** Passo 4: resumo, nome, WhatsApp e observação; confirma na API e abre a senha. */
export function DetailsStep() {
  const { state, redirectTo } = useFlow('dados');
  const navigate = useNavigate();
  const location = useLocation();
  const ids = useId();
  const [draft, setDraft] = useState<Draft>(() => carriedDraft(location.state));
  const [errors, setErrors] = useState<CustomerErrors>({});
  const business = useBusiness();
  const services = useServices();
  const professionals = useProfessionals();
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

  const chosen = services.data?.services.filter((service) => state.serviceIds.includes(service.id)) ?? [];
  const professional =
    state.professionalId === ANY_PROFESSIONAL
      ? UI_MESSAGES.FLOW.ANY_TITLE
      : professionals.data?.professionals.find((item) => item.id === state.professionalId)?.name;
  const timeZone = business.data?.timeZone;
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

  return (
    <StepShell title={UI_MESSAGES.FLOW.DETAILS_TITLE} step={4} backTo={`/agendar/horario${timeStepSearch}`}>
      <dl className="m-0 mb-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y-2 border-ink py-4 font-mono text-sm">
        <dt className="text-muted uppercase">{UI_MESSAGES.TICKET.SERVICES}</dt>
        <dd className="m-0">{chosen.map((service) => service.name).join(' + ')}</dd>
        <dt className="text-muted uppercase">{UI_MESSAGES.TICKET.WITH}</dt>
        <dd className="m-0">{professional}</dd>
        <dt className="text-muted uppercase">Quando</dt>
        <dd className="m-0">
          {state.date && state.startsAt && timeZone
            ? `${weekdayShort(state.date)} ${formatDayMonth(state.date)} · ${formatTime(state.startsAt, timeZone)}`
            : ''}
        </dd>
        <dt className="text-muted uppercase">{UI_MESSAGES.TICKET.TOTAL}</dt>
        <dd className="m-0">{formatPrice(chosen.reduce((sum, service) => sum + service.priceCents, 0))}</dd>
      </dl>

      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-name`} className="font-mono text-[13px] uppercase">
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
            <p id={`${ids}-name-error`} className="m-0 font-mono text-[13px]">
              {UI_MESSAGES.FLOW.NAME_ERROR}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-phone`} className="font-mono text-[13px] uppercase">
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
          <p id={`${ids}-phone-${errors.phone ? 'error' : 'hint'}`} className="m-0 font-mono text-[13px]">
            {errors.phone ? UI_MESSAGES.FLOW.PHONE_ERROR : UI_MESSAGES.FLOW.PHONE_HINT}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-notes`} className="font-mono text-[13px] uppercase">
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
          <p role="alert" className="m-0 bg-accent p-4 font-mono text-sm text-ink">
            {errorMessage((booking.error as ApiError).code)}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={booking.isPending}
          className="min-h-14 bg-ink font-mono text-base font-semibold text-paper uppercase hover:bg-accent hover:text-ink disabled:opacity-60"
        >
          {booking.isPending ? UI_MESSAGES.FLOW.SENDING : `${UI_MESSAGES.FLOW.CONFIRM} →`}
        </button>
        <p className="m-0 font-mono text-[13px]">{UI_MESSAGES.FLOW.PAY_NOTE}</p>
      </form>
    </StepShell>
  );
}
