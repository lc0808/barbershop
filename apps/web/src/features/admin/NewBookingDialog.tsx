import type { AdminCreateBookingBody, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { maskPhone, NOTES_MAX, validateCustomer, type CustomerErrors } from '../../lib/customer';
import { errorMessage } from '../../lib/errors';
import { formatPrice } from '../../lib/format';
import { useProfessionals, useServices } from '../../lib/queries';
import { AdminDialog } from './AdminDialog';
import { ADMIN_SLOTS_KEY } from './adminKeys';
import { SlotChooser } from './SlotChooser';

const CONFLICTS = new Set(['SLOT_TAKEN', 'SLOT_UNAVAILABLE']);
const PHONE_DIGITS = 11;

/** Consulta do cliente já cadastrado com esse WhatsApp (compartilhada entre a busca e o aviso). */
function customerQuery(phone: string, enabled: boolean) {
  return {
    queryKey: ['admin', 'customer', phone],
    queryFn: () => api.customerLookup(phone),
    enabled,
    staleTime: 60_000,
  };
}

/** Novo agendamento pela equipe: serviços, profissional, horário livre e dados do cliente. */
export function NewBookingDialog({
  user,
  initialDate,
  timeZone,
  onClose,
  onCreated,
}: {
  user: StaffUserView;
  initialDate: string;
  timeZone: string;
  onClose: () => void;
  onCreated: (date: string) => void;
}) {
  const ids = useId();
  const queryClient = useQueryClient();
  const services = useServices();
  const professionals = useProfessionals();
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [chosenProfessional, setChosenProfessional] = useState<string | null>(null);
  const [date, setDate] = useState(initialDate);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const phoneComplete = phone.replace(/\D/g, '').length === PHONE_DIGITS;
  const known = useQuery(customerQuery(phone, phoneComplete));
  const knownName = phoneComplete ? (known.data?.customer?.name ?? null) : null;

  /** Aplica a máscara e, com o número completo, preenche o nome vazio com o já cadastrado. */
  const changePhone = (raw: string) => {
    const masked = maskPhone(raw);
    setPhone(masked);
    if (masked.replace(/\D/g, '').length !== PHONE_DIGITS) return;
    queryClient
      .fetchQuery(customerQuery(masked, true))
      .then((response) => {
        const found = response.customer?.name;
        if (found) setName((current) => (current.trim() === '' ? found : current));
      })
      .catch(() => undefined);
  };
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [errors, setErrors] = useState<CustomerErrors>({});
  const professionalId = user.role === 'professional' ? user.professionalId : chosenProfessional;
  const eligible = (professionals.data?.professionals ?? []).filter((professional) =>
    serviceIds.every((id) => professional.serviceIds.includes(id)),
  );
  const offered = (services.data?.services ?? []).filter(
    (service) =>
      user.role === 'admin' ||
      (user.professionalId !== null && service.professionalIds.includes(user.professionalId)),
  );
  const create = useMutation({
    mutationFn: (body: AdminCreateBookingBody) => api.createStaffBooking(body),
    onSuccess: () => onCreated(date),
    onError: (error) => {
      const code = error instanceof ApiError ? error.code : 'INTERNAL';
      if (CONFLICTS.has(code)) {
        setStartsAt(null);
        void queryClient.invalidateQueries({ queryKey: ADMIN_SLOTS_KEY });
      }
      if (code === 'INVALID_PHONE') setErrors({ phone: 'PHONE' });
      setProblem(errorMessage(code));
    },
  });

  /** Liga ou desliga um serviço; profissional e horário que não servem mais são descartados. */
  const toggle = (id: string) => {
    const next = serviceIds.includes(id) ? serviceIds.filter((item) => item !== id) : [...serviceIds, id];
    setServiceIds(next);
    setStartsAt(null);
    const stillFits = (professionals.data?.professionals ?? []).some(
      (professional) =>
        professional.id === chosenProfessional &&
        next.every((item) => professional.serviceIds.includes(item)),
    );
    if (!stillFits) setChosenProfessional(null);
  };

  /** Confere as escolhas e os dados do cliente e envia. */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (serviceIds.length === 0 || !professionalId || !startsAt) {
      setProblem(UI_MESSAGES.ADMIN.MISSING_CHOICE);
      return;
    }
    const found = validateCustomer({ name, phone });
    setErrors(found);
    if (found.name || found.phone) {
      setProblem(null);
      return;
    }
    setProblem(null);
    create.mutate({
      serviceIds,
      professionalId,
      startsAt,
      customer: { name: name.trim(), phone },
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
  };

  return (
    <AdminDialog
      title={UI_MESSAGES.ADMIN.NEW_BOOKING}
      closeLabel={UI_MESSAGES.ADMIN.NEW_CLOSE}
      onClose={onClose}
      wide
    >
      <form noValidate onSubmit={submit} className="mt-5 grid gap-5">
        <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-semibold">{UI_MESSAGES.ADMIN.SERVICES}</legend>
          {offered.map((service) => (
            <label
              key={service.id}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] border border-line px-4 has-checked:border-brand"
            >
              <input
                type="checkbox"
                checked={serviceIds.includes(service.id)}
                onChange={() => toggle(service.id)}
                className="size-5 accent-[var(--color-brand)]"
              />
              <span className="flex-1 text-[15px]">{service.name}</span>
              <span className="text-[14px] text-muted tabular-nums">{formatPrice(service.priceCents)}</span>
            </label>
          ))}
        </fieldset>
        {user.role === 'admin' && (
          <div className="grid gap-2">
            <label htmlFor={`${ids}-professional`} className="text-sm font-semibold">
              {UI_MESSAGES.ADMIN.PROFESSIONAL}
            </label>
            <select
              id={`${ids}-professional`}
              value={chosenProfessional ?? ''}
              onChange={(event) => {
                setChosenProfessional(event.target.value || null);
                setStartsAt(null);
              }}
              className={FIELD}
            >
              <option value="">{UI_MESSAGES.ADMIN.CHOOSE}</option>
              {eligible.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <SlotChooser
          date={date}
          onDateChange={(next) => {
            setDate(next);
            setStartsAt(null);
          }}
          serviceIds={serviceIds}
          professionalId={professionalId}
          timeZone={timeZone}
          selected={startsAt}
          onSelect={setStartsAt}
        />
        <div className="grid gap-2">
          <label htmlFor={`${ids}-name`} className="text-sm font-semibold">
            {UI_MESSAGES.ADMIN.CUSTOMER_NAME}
          </label>
          <input
            id={`${ids}-name`}
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${ids}-name-error` : undefined}
            className={FIELD}
          />
          {errors.name && (
            <p id={`${ids}-name-error`} className="m-0 text-sm text-red">
              {UI_MESSAGES.ADMIN.NAME_ERROR}
            </p>
          )}
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${ids}-phone`} className="text-sm font-semibold">
            {UI_MESSAGES.ADMIN.WHATSAPP}
          </label>
          <input
            id={`${ids}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={phone}
            onChange={(event) => changePhone(event.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? `${ids}-phone-error` : undefined}
            className={FIELD}
          />
          {errors.phone && (
            <p id={`${ids}-phone-error`} className="m-0 text-sm text-red">
              {UI_MESSAGES.ADMIN.PHONE_ERROR}
            </p>
          )}
          <div aria-live="polite">
            {knownName &&
              (name.trim() === knownName ? (
                <p className="m-0 text-sm text-muted">{UI_MESSAGES.ADMIN.KNOWN_CUSTOMER(knownName)}</p>
              ) : (
                <div className="grid gap-2 rounded-[10px] border border-brass/40 bg-brass/10 p-3">
                  <p className="m-0 text-sm">{UI_MESSAGES.ADMIN.OTHER_NAME(knownName)}</p>
                  <button
                    type="button"
                    onClick={() => setName(knownName)}
                    className="justify-self-start text-sm font-semibold text-action underline underline-offset-4"
                  >
                    {UI_MESSAGES.ADMIN.USE_NAME(knownName)}
                  </button>
                </div>
              ))}
          </div>
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${ids}-notes`} className="text-sm font-semibold">
            {UI_MESSAGES.ADMIN.NOTES_OPTIONAL}
          </label>
          <textarea
            id={`${ids}-notes`}
            rows={2}
            maxLength={NOTES_MAX}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={`${FIELD} py-3`}
          />
        </div>
        {problem && (
          <p role="alert" className="m-0 rounded-xl border border-red/30 bg-red/[0.06] p-3 text-[15px]">
            {problem}
          </p>
        )}
        <button type="submit" disabled={create.isPending} className={`${BTN_PRIMARY} w-full`}>
          {create.isPending ? UI_MESSAGES.ADMIN.SAVING : UI_MESSAGES.ADMIN.SUBMIT_BOOKING}
        </button>
      </form>
    </AdminDialog>
  );
}
