import { useSyncExternalStore } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { serverWatch } from '../../lib/serverWatch';
import { PANEL } from '../ui/styles';

/** Aviso flutuante enquanto a API sai do repouso da hospedagem gratuita; some quando ela responde. */
export function WakingNotice() {
  const waking = useSyncExternalStore(serverWatch.subscribe, serverWatch.isWaking);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center"
    >
      {waking ? (
        <p className={`${PANEL} m-0 max-w-md px-4 py-3 text-[15px] text-ink shadow-lg`}>
          {UI_MESSAGES.SERVER_WAKING}
        </p>
      ) : null}
    </div>
  );
}
