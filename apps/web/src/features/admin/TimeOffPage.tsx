import type { AdminTimeOffItem, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness, useProfessionals } from '../../lib/queries';
import { todayIn } from '../../lib/time';
import { describeTimeOff } from '../../lib/timeOff';
import { useNow } from '../../lib/useNow';
import { AdminShell } from './AdminShell';
import { TIME_OFF_KEY } from './adminKeys';
import { TimeOffDialog } from './TimeOffDialog';

const TEXT = UI_MESSAGES.ADMIN.TIME_OFF_PAGE;
const SMALL_BTN = 'min-h-10 px-4 text-[14px]';

/** Um bloqueio da lista, com exclusão em dois toques para quem pode excluir. */
function TimeOffRow({
  item,
  who,
  period,
  canDelete,
  onDelete,
  deleting,
}: {
  item: AdminTimeOffItem;
  who: string;
  period: string;
  canDelete: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="grid gap-3 rounded-xl border border-line bg-paper p-4 sm:flex sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[13px] font-semibold tracking-wide text-muted uppercase">{who}</p>
        <p className="m-0 mt-0.5 text-[16px] font-semibold">{period}</p>
        {item.reason && (
          <p className="m-0 mt-0.5 text-[15px] text-muted [overflow-wrap:anywhere]">{item.reason}</p>
        )}
      </div>
      {canDelete &&
        (confirming ? (
          <div className="grid gap-2 sm:max-w-[320px]">
            <p className="m-0 text-[14px]">{TEXT.DELETE_CONFIRM}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className={`${BTN_SECONDARY} ${SMALL_BTN} flex-1`}
              >
                {TEXT.DELETE_NO}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={onDelete}
                className={`${BTN_PRIMARY} ${SMALL_BTN} flex-1`}
              >
                {TEXT.DELETE_YES}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${BTN_SECONDARY} ${SMALL_BTN}`}
          >
            {TEXT.DELETE}
          </button>
        ))}
    </li>
  );
}

/** Painel: próximos bloqueios (folgas, feriados, compromissos), com criar e excluir. */
export function TimeOffPage({ user }: { user: StaffUserView }) {
  const business = useBusiness();
  const professionals = useProfessionals();
  const now = useNow();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const list = useQuery({ queryKey: TIME_OFF_KEY, queryFn: api.timeOffList });
  const timeZone = business.data?.timeZone;

  /** Recarrega a lista e a agenda depois de uma mudança. */
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: TIME_OFF_KEY });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'agenda'] });
  };
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteTimeOff(id),
    onSuccess: () => {
      setNotice(TEXT.DELETED);
      refresh();
    },
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });

  /** Nome de quem está bloqueado: o profissional ou a barbearia toda. */
  const whoOf = (item: AdminTimeOffItem) =>
    item.professionalId === null
      ? TEXT.BUSINESS
      : (professionals.data?.professionals.find((person) => person.id === item.professionalId)?.name ?? '');

  return (
    <AdminShell user={user} title={UI_MESSAGES.ADMIN.TIME_OFF_TITLE} lead={UI_MESSAGES.ADMIN.TIME_OFF_LEAD}>
      <div className="fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 lg:static lg:justify-self-start">
        <button
          type="button"
          onClick={() => setCreating(true)}
          className={`${BTN_PRIMARY} w-full shadow-lg lg:shadow-none`}
        >
          {TEXT.NEW}
        </button>
      </div>
      {notice && (
        <p role="status" className="m-0 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]">
          {notice}
        </p>
      )}
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
      {list.isError && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {errorMessage(list.error instanceof ApiError ? list.error.code : 'INTERNAL')}
        </p>
      )}
      {list.data &&
        timeZone &&
        (list.data.timeOff.length === 0 ? (
          <p className="m-0 rounded-xl bg-paper p-4 text-[15px] text-muted">{TEXT.EMPTY}</p>
        ) : (
          <ul aria-label={TEXT.LIST_LABEL} className="m-0 grid list-none gap-3 p-0">
            {list.data.timeOff.map((item) => (
              <TimeOffRow
                key={item.id}
                item={item}
                who={whoOf(item)}
                period={describeTimeOff(item, timeZone)}
                canDelete={
                  user.role === 'admin' ||
                  (item.professionalId !== null && item.professionalId === user.professionalId)
                }
                deleting={remove.isPending}
                onDelete={() => remove.mutate(item.id)}
              />
            ))}
          </ul>
        ))}
      {creating && timeZone && (
        <TimeOffDialog
          user={user}
          today={todayIn(timeZone, now)}
          now={now}
          timeZone={timeZone}
          onClose={() => setCreating(false)}
          onCreated={(conflicts) => {
            setCreating(false);
            setProblem(null);
            setNotice(conflicts === 0 ? TEXT.CREATED : TEXT.CREATED_WITH(conflicts));
            refresh();
          }}
        />
      )}
    </AdminShell>
  );
}
