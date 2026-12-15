import type { AdminTimeOffView, StaffUserView } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { canDeleteTimeOff, describeTimeOff } from '../../lib/timeOff';
import { AdminDialog } from './AdminDialog';
import { TimeOffDelete } from './TimeOffDelete';

const TEXT = UI_MESSAGES.ADMIN.TIME_OFF_PAGE;

/** Detalhes de um bloqueio tocado na agenda: quem, período, motivo e excluir (para quem pode). */
export function TimeOffSheet({
  block,
  who,
  user,
  timeZone,
  onClose,
  onDeleted,
}: {
  block: AdminTimeOffView;
  who: string;
  user: StaffUserView;
  timeZone: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: () => api.deleteTimeOff(block.id),
    onSuccess: onDeleted,
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });
  return (
    <AdminDialog title={TEXT.SHEET_TITLE} closeLabel={TEXT.CLOSE} onClose={onClose}>
      <div className="mt-5 grid gap-4">
        <div className="time-off rounded-xl border border-line p-4">
          <p className="m-0 text-[13px] font-semibold tracking-wide text-muted uppercase">{who}</p>
          <p className="m-0 mt-0.5 text-[17px] font-semibold">{describeTimeOff(block, timeZone)}</p>
          {block.reason && <p className="m-0 mt-0.5 text-[15px] [overflow-wrap:anywhere]">{block.reason}</p>}
        </div>
        {problem && (
          <p role="alert" className="m-0 text-[15px] text-red">
            {problem}
          </p>
        )}
        {canDeleteTimeOff(user, block.professionalId) && (
          <TimeOffDelete onConfirm={() => remove.mutate()} pending={remove.isPending} />
        )}
      </div>
    </AdminDialog>
  );
}
