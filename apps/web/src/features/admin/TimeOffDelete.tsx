import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';

const TEXT = UI_MESSAGES.ADMIN.TIME_OFF_PAGE;
const SMALL_BTN = 'min-h-10 px-4 text-[14px]';

/** Excluir bloqueio em dois toques: o botão pede confirmação antes de chamar `onConfirm`. */
export function TimeOffDelete({ onConfirm, pending }: { onConfirm: () => void; pending: boolean }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming)
    return (
      <button type="button" onClick={() => setConfirming(true)} className={`${BTN_SECONDARY} ${SMALL_BTN}`}>
        {TEXT.DELETE}
      </button>
    );
  return (
    <div className="grid gap-2">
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
          disabled={pending}
          onClick={onConfirm}
          className={`${BTN_PRIMARY} ${SMALL_BTN} flex-1`}
        >
          {TEXT.DELETE_YES}
        </button>
      </div>
    </div>
  );
}
