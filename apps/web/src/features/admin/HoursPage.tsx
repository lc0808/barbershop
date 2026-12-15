import type { AdminBookingView, StaffUserView } from '@barbershop/contracts';
import { weeklyHoursIssue } from '@barbershop/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Navigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness, useProfessionals } from '../../lib/queries';
import type { WeekDays } from '../../lib/weekHours';
import { AdminDialog } from './AdminDialog';
import { AdminShell } from './AdminShell';
import { AffectedBookings } from './AffectedBookings';
import { ConflictList } from './ConflictList';
import { WeekEditor } from './WeekEditor';

const TEXT = UI_MESSAGES.ADMIN.HOURS_PAGE;

/** Editor da semana de um profissional: rascunho local, validação, prévia de conflitos e gravação. */
function ProfessionalHours({
  professionalId,
  initial,
  timeZone,
  onSaved,
}: {
  professionalId: string;
  initial: WeekDays;
  timeZone: string;
  onSaved: (conflicts: AdminBookingView[]) => void;
}) {
  const [days, setDays] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<AdminBookingView[] | null>(null);
  const dirty = JSON.stringify(days) !== JSON.stringify(initial);
  const fail = (error: unknown) =>
    setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL'));
  const save = useMutation({
    mutationFn: () => api.saveHours(professionalId, { days }),
    onSuccess: (response) => {
      setConflicts(null);
      onSaved(response.conflicts);
    },
    onError: fail,
  });
  const preview = useMutation({
    mutationFn: () => api.hoursPreview(professionalId, { days }),
    onSuccess: (response) => {
      if (response.conflicts.length === 0) save.mutate();
      else setConflicts(response.conflicts);
    },
    onError: fail,
  });

  /** Valida a semana no aparelho e pede a prévia dos agendamentos que ficariam fora. */
  const submit = () => {
    const issue = weeklyHoursIssue(days);
    if (issue) {
      setProblem(TEXT.ISSUES[issue]);
      return;
    }
    setProblem(null);
    preview.mutate();
  };

  const busy = preview.isPending || save.isPending;
  return (
    <>
      <WeekEditor days={days} onChange={setDays} />
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
      <div className="fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 grid gap-2 lg:static lg:flex lg:justify-end">
        {dirty && (
          <button
            type="button"
            onClick={() => setDays(initial)}
            className={`${BTN_SECONDARY} hidden lg:inline-flex`}
          >
            {TEXT.DISCARD}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className={`${BTN_PRIMARY} w-full shadow-lg lg:w-auto lg:shadow-none`}
        >
          {busy ? TEXT.SAVING : TEXT.SAVE}
        </button>
      </div>
      {conflicts && (
        <AdminDialog
          title={TEXT.CONFLICTS(conflicts.length)}
          closeLabel={TEXT.BACK}
          onClose={() => setConflicts(null)}
        >
          <div className="mt-3 grid gap-4">
            <p className="m-0 text-[15px] text-muted">{TEXT.CONFLICTS_HINT}</p>
            <ConflictList conflicts={conflicts} timeZone={timeZone} />
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setConflicts(null)} className={BTN_SECONDARY}>
                {TEXT.BACK}
              </button>
              <button type="button" disabled={busy} onClick={() => save.mutate()} className={BTN_PRIMARY}>
                {busy ? TEXT.SAVING : TEXT.CONFIRM}
              </button>
            </div>
          </div>
        </AdminDialog>
      )}
    </>
  );
}

/** Painel: expediente semanal da equipe (só admin; profissional volta para a agenda). */
export function HoursPage({ user }: { user: StaffUserView }) {
  const ids = useId();
  const business = useBusiness();
  const professionals = useProfessionals();
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [affected, setAffected] = useState<AdminBookingView[]>([]);
  const people = professionals.data?.professionals ?? [];
  const professionalId = chosen ?? people[0]?.id ?? null;
  const hours = useQuery({
    queryKey: ['admin', 'hours', professionalId],
    queryFn: () => api.hours(professionalId ?? ''),
    enabled: user.role === 'admin' && professionalId !== null,
  });
  if (user.role !== 'admin') return <Navigate to="/painel" replace />;
  const timeZone = business.data?.timeZone;

  return (
    <AdminShell user={user} title={UI_MESSAGES.ADMIN.HOURS_TITLE} lead={UI_MESSAGES.ADMIN.HOURS_LEAD}>
      <div className="grid max-w-[360px] gap-2">
        <label htmlFor={`${ids}-professional`} className="text-sm font-semibold">
          {TEXT.PROFESSIONAL}
        </label>
        <select
          id={`${ids}-professional`}
          value={professionalId ?? ''}
          onChange={(event) => {
            setNotice(null);
            setAffected([]);
            setChosen(event.target.value);
          }}
          className={FIELD}
        >
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </div>
      {notice && (
        <p role="status" className="m-0 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]">
          {notice}
        </p>
      )}
      {affected.length > 0 && timeZone && (
        <AffectedBookings conflicts={affected} user={user} timeZone={timeZone} />
      )}
      {hours.isError && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {errorMessage(hours.error instanceof ApiError ? hours.error.code : 'INTERNAL')}
        </p>
      )}
      {hours.data && timeZone && professionalId && (
        <ProfessionalHours
          key={`${professionalId}-${hours.dataUpdatedAt}`}
          professionalId={professionalId}
          initial={hours.data.days}
          timeZone={timeZone}
          onSaved={(conflicts) => {
            setNotice(conflicts.length === 0 ? TEXT.SAVED : TEXT.SAVED_WITH(conflicts.length));
            setAffected(conflicts);
            void queryClient.invalidateQueries({ queryKey: ['admin'] });
          }}
        />
      )}
    </AdminShell>
  );
}
