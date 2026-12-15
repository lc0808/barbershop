import type { AdminBookingView, AdminTimeOffBody, StaffUserView } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useProfessionals } from '../../lib/queries';
import { addDays, formatTime } from '../../lib/time';
import { shortDay } from '../../lib/timeOff';
import { localDateOf } from '@barbershop/core';
import { AdminDialog } from './AdminDialog';

const TEXT = UI_MESSAGES.ADMIN.TIME_OFF_PAGE;
const REASON_MAX = 120;
const BUSINESS = 'business';
const LAST_DEFAULT_HOUR = 22;

/** Trecho de horas sugerido: a próxima hora cheia de hoje, ou amanhã ao meio-dia se já for tarde. */
function suggestedHours(today: string, currentTime: string): { date: string; start: string; end: string } {
  const next = Number(currentTime.slice(0, 2)) + 1;
  if (next > LAST_DEFAULT_HOUR) return { date: addDays(today, 1), start: '12:00', end: '13:00' };
  const pad = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
  return { date: today, start: pad(next), end: pad(next + 1) };
}

/** Campo com rótulo acima, ligado pelo id. */
function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Nova folga ou bloqueio: para quem, dias inteiros ou trecho de horas, motivo e prévia dos agendamentos afetados. */
export function TimeOffDialog({
  user,
  today,
  now,
  timeZone,
  onClose,
  onCreated,
}: {
  user: StaffUserView;
  today: string;
  now: number;
  timeZone: string;
  onClose: () => void;
  onCreated: (conflicts: number) => void;
}) {
  const ids = useId();
  const professionals = useProfessionals();
  const people = professionals.data?.professionals ?? [];
  const [who, setWho] = useState<string | null>(null);
  const [kind, setKind] = useState<'days' | 'hours'>('days');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const currentTime = formatTime(now, timeZone);
  const [suggested] = useState(() => suggestedHours(today, currentTime));
  const [date, setDate] = useState(suggested.date);
  const [start, setStart] = useState(suggested.start);
  const [end, setEnd] = useState(suggested.end);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<AdminBookingView[] | null>(null);
  const chosen = who ?? people[0]?.id ?? BUSINESS;
  const professionalId = user.role === 'admin' ? (chosen === BUSINESS ? null : chosen) : user.professionalId;
  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? '';

  const fail = (error: unknown) =>
    setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL'));
  const create = useMutation({
    mutationFn: (body: AdminTimeOffBody) => api.createTimeOff(body),
    onSuccess: (response) => onCreated(response.conflicts.length),
    onError: fail,
  });
  const preview = useMutation({
    mutationFn: (body: AdminTimeOffBody) => api.timeOffPreview(body),
    onSuccess: (response, body) => {
      if (response.conflicts.length === 0) create.mutate(body);
      else setConflicts(response.conflicts);
    },
    onError: fail,
  });

  /** Corpo do pedido a partir do formulário. */
  const body = (): AdminTimeOffBody => ({
    professionalId,
    period: kind === 'days' ? { kind, from, to } : { kind, date, start, end },
    ...(reason.trim() ? { reason: reason.trim() } : {}),
  });

  /** Confere a ordem do período e pede a prévia dos agendamentos afetados. */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const ordered = kind === 'days' ? from <= to : start < end;
    if (!ordered) {
      setProblem(TEXT.RANGE_ORDER);
      return;
    }
    if (kind === 'hours' && date <= today && (date < today || end <= currentTime)) {
      setProblem(TEXT.PAST);
      return;
    }
    setProblem(null);
    preview.mutate(body());
  };

  const busy = preview.isPending || create.isPending;
  return (
    <AdminDialog title={TEXT.NEW} closeLabel={TEXT.CLOSE} onClose={onClose}>
      {conflicts ? (
        <div className="mt-5 grid gap-4">
          <div>
            <p className="m-0 text-[17px] font-semibold">{TEXT.CONFLICTS(conflicts.length)}</p>
            <p className="m-0 mt-1 text-[15px] text-muted">{TEXT.CONFLICTS_HINT}</p>
          </div>
          <ul className="m-0 grid list-none gap-2 p-0">
            {conflicts.map((item) => (
              <li key={item.id} className="rounded-[10px] border border-line px-4 py-3 text-[15px]">
                {shortDay(localDateOf(Date.parse(item.startsAt), timeZone))} ·{' '}
                {formatTime(item.startsAt, timeZone)}–{formatTime(item.endsAt, timeZone)} ·{' '}
                {item.customer.name}
                {user.role === 'admin' && ` · ${nameOf(item.professionalId)}`}
              </li>
            ))}
          </ul>
          {problem && (
            <p role="alert" className="m-0 text-[15px] text-red">
              {problem}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => setConflicts(null)} className={BTN_SECONDARY}>
              {TEXT.BACK}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => create.mutate(body())}
              className={BTN_PRIMARY}
            >
              {busy ? TEXT.SAVING : TEXT.CONFIRM}
            </button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="mt-5 grid gap-5">
          {user.role === 'admin' && (
            <Field id={`${ids}-who`} label={TEXT.WHO}>
              <select
                id={`${ids}-who`}
                value={chosen}
                onChange={(event) => setWho(event.target.value)}
                className={FIELD}
              >
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
                <option value={BUSINESS}>{TEXT.BUSINESS}</option>
              </select>
            </Field>
          )}
          <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-sm font-semibold">{TEXT.KIND}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['days', 'hours'] as const).map((option) => (
                <label
                  key={option}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] border border-line px-4 has-checked:border-brand"
                >
                  <input
                    type="radio"
                    name={`${ids}-kind`}
                    checked={kind === option}
                    onChange={() => setKind(option)}
                    className="size-5 accent-[var(--color-brand)]"
                  />
                  <span className="text-[15px]">{option === 'days' ? TEXT.DAYS : TEXT.HOURS}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {kind === 'days' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field id={`${ids}-from`} label={TEXT.FROM}>
                <input
                  id={`${ids}-from`}
                  type="date"
                  value={from}
                  min={today}
                  onChange={(event) => setFrom(event.target.value)}
                  className={FIELD}
                />
              </Field>
              <Field id={`${ids}-to`} label={TEXT.TO}>
                <input
                  id={`${ids}-to`}
                  type="date"
                  value={to}
                  min={today}
                  onChange={(event) => setTo(event.target.value)}
                  className={FIELD}
                />
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Field id={`${ids}-date`} label={TEXT.DATE}>
                  <input
                    id={`${ids}-date`}
                    type="date"
                    value={date}
                    min={today}
                    onChange={(event) => setDate(event.target.value)}
                    className={FIELD}
                  />
                </Field>
              </div>
              <Field id={`${ids}-start`} label={TEXT.START}>
                <input
                  id={`${ids}-start`}
                  type="time"
                  step={300}
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                  className={FIELD}
                />
              </Field>
              <Field id={`${ids}-end`} label={TEXT.END}>
                <input
                  id={`${ids}-end`}
                  type="time"
                  step={300}
                  value={end}
                  onChange={(event) => setEnd(event.target.value)}
                  className={FIELD}
                />
              </Field>
            </div>
          )}
          <Field id={`${ids}-reason`} label={TEXT.REASON}>
            <input
              id={`${ids}-reason`}
              value={reason}
              maxLength={REASON_MAX}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby={`${ids}-reason-hint`}
              className={FIELD}
            />
            <p id={`${ids}-reason-hint`} className="m-0 text-[13px] text-muted">
              {TEXT.REASON_HINT}
            </p>
          </Field>
          {problem && (
            <p role="alert" className="m-0 text-[15px] text-red">
              {problem}
            </p>
          )}
          <button type="submit" disabled={busy} className={BTN_PRIMARY}>
            {busy ? TEXT.SAVING : TEXT.SAVE}
          </button>
        </form>
      )}
    </AdminDialog>
  );
}
