import { UI_MESSAGES } from '../../app/messages';

/** Selo "Mais pedido" de um serviço destacado pelo estabelecimento. */
export function PopularBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-brass/20 px-2 py-0.5 text-xs font-semibold text-cognac">
      {UI_MESSAGES.HOME.SERVICES_POPULAR}
    </span>
  );
}
