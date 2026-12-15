import type { AdminServiceView, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { api } from '../../lib/api';
import { moveInGroup } from '../../lib/catalogForm';
import { formatDuration, formatPrice } from '../../lib/format';
import { ManagePage } from './ManageHub';
import { ServiceDialog } from './ServiceDialog';

const TEXT = UI_MESSAGES.ADMIN.SERVICES_PAGE;
const SERVICES_KEY = ['admin', 'services'] as const;
const PROFESSIONALS_KEY = ['admin', 'professionals'] as const;
const SMALL_BUTTON = `${BTN_SECONDARY} min-h-11 px-3 text-[14px]`;

/** Categoria usada para agrupar (sem categoria vira um grupo próprio). */
function groupOf(service: AdminServiceView): string {
  return service.category ?? TEXT.NO_CATEGORY;
}

/** Linha de um serviço: resumo, selos, quem faz e ações de ordem e edição. */
function ServiceRow({
  service,
  services,
  names,
  onEdit,
  onMove,
  busy,
}: {
  service: AdminServiceView;
  services: AdminServiceView[];
  names: Map<string, string>;
  onEdit: () => void;
  onMove: (direction: -1 | 1) => void;
  busy: boolean;
}) {
  const parts = service.comboOf.map((id) => services.find((item) => item.id === id)?.name ?? '');
  const who = service.professionalIds.map((id) => names.get(id) ?? '').filter(Boolean);
  const canMove = (direction: -1 | 1) => moveInGroup(services, service.id, direction, groupOf) !== null;
  return (
    <li
      aria-label={service.name}
      className={`flex min-w-0 flex-col gap-3 rounded-[14px] border border-line bg-paper p-4 sm:flex-row sm:items-center ${service.active ? '' : 'opacity-70'}`}
    >
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-semibold">{service.name}</span>
          {service.popular && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[13px] font-semibold">
              {TEXT.POPULAR}
            </span>
          )}
          {!service.active && (
            <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[13px] font-semibold">
              {TEXT.INACTIVE}
            </span>
          )}
        </div>
        <span className="text-[15px]">
          {formatDuration(service.durationMin)} · {formatPrice(service.priceCents)}
        </span>
        {parts.length > 0 && (
          <span className="text-[14px] text-muted">{TEXT.COMBO_OF(UI_MESSAGES.ADMIN.LIST_AND(parts))}</span>
        )}
        <span className="text-[14px] text-muted">{who.length > 0 ? who.join(', ') : TEXT.NOBODY}</span>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          className={SMALL_BUTTON}
          aria-label={TEXT.UP(service.name)}
          disabled={busy || !canMove(-1)}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          className={SMALL_BUTTON}
          aria-label={TEXT.DOWN(service.name)}
          disabled={busy || !canMove(1)}
          onClick={() => onMove(1)}
        >
          ↓
        </button>
        <button
          type="button"
          className={`${SMALL_BUTTON} flex-1 sm:flex-none`}
          aria-label={TEXT.EDIT(service.name)}
          onClick={onEdit}
        >
          {TEXT.EDIT_SHORT}
        </button>
      </div>
    </li>
  );
}

/** Tela de serviços: lista por categoria, ordem, criação e edição (só admin). */
export function ServicesPage({ user }: { user: StaffUserView }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminServiceView | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const servicesQuery = useQuery({
    queryKey: SERVICES_KEY,
    queryFn: api.adminServices,
    enabled: user.role === 'admin',
  });
  const professionalsQuery = useQuery({
    queryKey: PROFESSIONALS_KEY,
    queryFn: api.adminProfessionals,
    enabled: user.role === 'admin',
  });
  const services = servicesQuery.data?.services ?? [];
  const professionals = professionalsQuery.data?.professionals ?? [];
  const names = new Map(professionals.map((person) => [person.id, person.name]));
  const groups = [...new Set(services.map(groupOf))];

  const order = useMutation({
    mutationFn: api.orderServices,
    onSettled: () => queryClient.invalidateQueries({ queryKey: SERVICES_KEY }),
  });

  /** Troca o serviço com o vizinho da categoria e grava a ordem inteira. */
  const move = (id: string, direction: -1 | 1) => {
    const ids = moveInGroup(services, id, direction, groupOf);
    if (!ids) return;
    queryClient.setQueryData(SERVICES_KEY, {
      services: ids
        .map((item) => services.find((service) => service.id === item))
        .filter((item) => item !== undefined),
    });
    order.mutate(ids);
  };

  return (
    <ManagePage user={user} section="SERVICES">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BTN_PRIMARY} onClick={() => setEditing('new')}>
          {TEXT.NEW}
        </button>
      </div>
      {notice && (
        <p role="status" className="m-0 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]">
          {notice}
        </p>
      )}
      {servicesQuery.isSuccess && services.length === 0 && <p className="m-0 text-muted">{TEXT.EMPTY}</p>}
      {groups.map((group) => (
        <section key={group} aria-label={group} className="grid min-w-0 gap-3">
          <h2 className="m-0 text-[19px] font-semibold">{group}</h2>
          <ul className="m-0 grid list-none gap-2 p-0">
            {services
              .filter((service) => groupOf(service) === group)
              .map((service) => (
                <ServiceRow
                  key={service.id}
                  service={service}
                  services={services}
                  names={names}
                  busy={order.isPending}
                  onEdit={() => setEditing(service)}
                  onMove={(direction) => move(service.id, direction)}
                />
              ))}
          </ul>
        </section>
      ))}
      {editing && (
        <ServiceDialog
          service={editing === 'new' ? null : editing}
          services={services}
          professionals={professionals}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice(TEXT.SAVED);
            void queryClient.invalidateQueries({ queryKey: SERVICES_KEY });
          }}
        />
      )}
    </ManagePage>
  );
}
