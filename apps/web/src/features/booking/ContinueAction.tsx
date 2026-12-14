import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY } from '../../components/ui/styles';

/** Ação principal da etapa: link quando liberada, botão desabilitado com a orientação quando não. */
export function ContinueAction({
  to,
  state,
  disabledLabel,
}: {
  to: string | null;
  state?: unknown;
  disabledLabel?: string;
}) {
  if (!to)
    return (
      <button type="button" disabled className={`${BTN_PRIMARY} min-h-13 w-full`}>
        {disabledLabel ?? UI_MESSAGES.FLOW.CONTINUE}
      </button>
    );
  return (
    <Link to={to} state={state} className={`${BTN_PRIMARY} min-h-13 w-full`}>
      {UI_MESSAGES.FLOW.CONTINUE}
    </Link>
  );
}
