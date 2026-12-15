import type { AdminStaffView, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { PROFESSIONALS_KEY, STAFF_KEY } from './adminKeys';
import { ManagePage } from './ManageHub';
import { NewStaffDialog, PasswordDialog } from './StaffDialogs';

const TEXT = UI_MESSAGES.ADMIN.STAFF_PAGE;
const SMALL_BUTTON = `${BTN_SECONDARY} min-h-11 px-3 text-[14px]`;

type Pending = 'reset' | 'deactivate' | null;

/** Linha de um acesso com as ações de senha e ativação (confirmadas na própria linha). */
function StaffRow({
  member,
  isMe,
  onPassword,
}: {
  member: AdminStaffView;
  isMe: boolean;
  onPassword: (password: string) => void;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<Pending>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fail = (error: unknown) =>
    setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL'));
  const refresh = () => {
    setPending(null);
    void queryClient.invalidateQueries({ queryKey: STAFF_KEY });
    void queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY });
  };
  const reset = useMutation({
    mutationFn: () => api.resetStaffPassword(member.id),
    onSuccess: (result) => {
      setPending(null);
      onPassword(result.temporaryPassword);
    },
    onError: fail,
  });
  const toggle = useMutation({
    mutationFn: (active: boolean) => api.setStaffActive(member.id, active),
    onSuccess: refresh,
    onError: fail,
  });
  const role = member.role === 'admin' ? TEXT.ADMIN : TEXT.ROLE_WITH(TEXT.PROFESSIONAL, member.name);

  return (
    <li
      aria-label={member.email}
      className={`grid min-w-0 gap-3 rounded-[14px] border border-line p-4 ${member.active ? 'bg-paper' : 'border-dashed bg-mist'}`}
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 text-[17px] font-semibold break-all">{member.email}</span>
            {isMe && (
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[13px] font-semibold">
                {TEXT.YOU}
              </span>
            )}
            {!member.active && (
              <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[13px] font-semibold">
                {TEXT.INACTIVE}
              </span>
            )}
          </div>
          <span className="text-[15px] text-muted">{role}</span>
        </div>
        {pending === null && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {member.active && (
              <button type="button" className={SMALL_BUTTON} onClick={() => setPending('reset')}>
                {TEXT.RESET}
              </button>
            )}
            {!isMe && member.active && (
              <button type="button" className={SMALL_BUTTON} onClick={() => setPending('deactivate')}>
                {TEXT.DEACTIVATE}
              </button>
            )}
            {!member.active && (
              <button
                type="button"
                className={SMALL_BUTTON}
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(true)}
              >
                {TEXT.REACTIVATE}
              </button>
            )}
          </div>
        )}
      </div>
      {pending && (
        <div className="grid gap-3 rounded-[10px] border border-line p-3">
          <p className="m-0 text-[15px]">
            {pending === 'reset' ? TEXT.RESET_CONFIRM : TEXT.DEACTIVATE_CONFIRM}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className={BTN_SECONDARY} onClick={() => setPending(null)}>
              {TEXT.KEEP}
            </button>
            <button
              type="button"
              className={BTN_PRIMARY}
              disabled={reset.isPending || toggle.isPending}
              onClick={() => (pending === 'reset' ? reset.mutate() : toggle.mutate(false))}
            >
              {pending === 'reset' ? TEXT.RESET_GO : TEXT.DEACTIVATE_GO}
            </button>
          </div>
        </div>
      )}
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
    </li>
  );
}

/** Tela de acessos ao painel: lista, novo login com senha provisória, nova senha e ativação (só admin). */
export function StaffPage({ user }: { user: StaffUserView }) {
  const queryClient = useQueryClient();
  const enabled = user.role === 'admin';
  const staffQuery = useQuery({ queryKey: STAFF_KEY, queryFn: api.staff, enabled });
  const peopleQuery = useQuery({ queryKey: PROFESSIONALS_KEY, queryFn: api.adminProfessionals, enabled });
  const [creating, setCreating] = useState(false);
  const [shown, setShown] = useState<{ email: string; password: string } | null>(null);
  const staff = staffQuery.data?.staff ?? [];

  return (
    <ManagePage user={user} section="STAFF">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BTN_PRIMARY} onClick={() => setCreating(true)}>
          {TEXT.NEW}
        </button>
      </div>
      {staffQuery.isSuccess && staff.length === 0 && <p className="m-0 text-muted">{TEXT.EMPTY}</p>}
      <ul className="m-0 grid list-none gap-2 p-0">
        {staff.map((member) => (
          <StaffRow
            key={member.id}
            member={member}
            isMe={member.id === user.id}
            onPassword={(password) => setShown({ email: member.email, password })}
          />
        ))}
      </ul>
      {creating && (
        <NewStaffDialog
          professionals={peopleQuery.data?.professionals ?? []}
          onClose={() => setCreating(false)}
          onCreated={(result) => {
            setCreating(false);
            setShown({ email: result.user.email, password: result.temporaryPassword });
            void queryClient.invalidateQueries({ queryKey: STAFF_KEY });
            void queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY });
          }}
        />
      )}
      {shown && (
        <PasswordDialog email={shown.email} password={shown.password} onClose={() => setShown(null)} />
      )}
    </ManagePage>
  );
}
