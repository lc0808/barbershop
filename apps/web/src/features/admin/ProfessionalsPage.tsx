import type { AdminBookingView, AdminProfessionalView, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, LINK_ACTION } from '../../components/ui/styles';
import { api } from '../../lib/api';
import { moveInGroup } from '../../lib/catalogForm';
import { useBusiness } from '../../lib/queries';
import { AffectedBookings } from './AffectedBookings';
import { PROFESSIONALS_KEY, SERVICES_KEY } from './adminKeys';
import { ManagePage } from './ManageHub';
import { ProfessionalDialog } from './ProfessionalDialog';

const TEXT = UI_MESSAGES.ADMIN.PROFESSIONALS_PAGE;
const SMALL_BUTTON = `${BTN_SECONDARY} min-h-11 px-3 text-[14px]`;
const SAME_GROUP = () => 'all';

/** Situação do login no painel em uma linha. */
function accessLine(person: AdminProfessionalView): string {
  if (!person.access) return TEXT.NO_ACCESS;
  return person.access.active ? TEXT.ACCESS(person.access.email) : TEXT.ACCESS_OFF(person.access.email);
}

/** Linha de um profissional: dados, serviços, acesso, alerta de horários e ações. */
function ProfessionalRow({
  person,
  serviceNames,
  canUp,
  canDown,
  busy,
  onMove,
  onEdit,
}: {
  person: AdminProfessionalView;
  serviceNames: string[];
  canUp: boolean;
  canDown: boolean;
  busy: boolean;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
}) {
  return (
    <li
      aria-label={person.name}
      className={`flex min-w-0 flex-col gap-3 rounded-[14px] border border-line p-4 sm:flex-row sm:items-center ${person.active ? 'bg-paper' : 'border-dashed bg-mist'}`}
    >
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-semibold">{person.name}</span>
          {person.specialty && <span className="text-[15px] text-muted">{person.specialty}</span>}
          {!person.active && (
            <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[13px] font-semibold">
              {TEXT.INACTIVE}
            </span>
          )}
        </div>
        <span className="text-[15px]">
          {serviceNames.length > 0 ? serviceNames.join(', ') : TEXT.NO_SERVICES}
        </span>
        <span className="text-[14px] break-words text-muted">{accessLine(person)}</span>
        {person.active && !person.hasHours && (
          <p className="m-0 flex flex-wrap gap-x-2 text-[14px] font-semibold text-red">
            <span>{TEXT.NO_HOURS}</span>
            <Link to="/painel/horarios" className={LINK_ACTION}>
              {TEXT.SET_HOURS}
            </Link>
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          className={SMALL_BUTTON}
          aria-label={TEXT.UP(person.name)}
          disabled={busy || !canUp}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          className={SMALL_BUTTON}
          aria-label={TEXT.DOWN(person.name)}
          disabled={busy || !canDown}
          onClick={() => onMove(1)}
        >
          ↓
        </button>
        <button
          type="button"
          className={`${SMALL_BUTTON} flex-1 sm:flex-none`}
          aria-label={TEXT.EDIT(person.name)}
          onClick={onEdit}
        >
          {TEXT.EDIT_SHORT}
        </button>
      </div>
    </li>
  );
}

/** Tela de profissionais: lista, ordem, cadastro, edição e desativação com afetados (só admin). */
export function ProfessionalsPage({ user }: { user: StaffUserView }) {
  const queryClient = useQueryClient();
  const business = useBusiness();
  const [editing, setEditing] = useState<AdminProfessionalView | 'new' | null>(null);
  const [notice, setNotice] = useState<{ text: string; hoursLink: boolean } | null>(null);
  const [affected, setAffected] = useState<AdminBookingView[]>([]);
  const enabled = user.role === 'admin';
  const peopleQuery = useQuery({ queryKey: PROFESSIONALS_KEY, queryFn: api.adminProfessionals, enabled });
  const servicesQuery = useQuery({ queryKey: SERVICES_KEY, queryFn: api.adminServices, enabled });
  const people = peopleQuery.data?.professionals ?? [];
  const services = servicesQuery.data?.services ?? [];
  const timeZone = business.data?.timeZone;

  const order = useMutation({
    mutationFn: api.orderProfessionals,
    onSettled: () => queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY }),
  });

  /** Troca com o vizinho e grava a ordem inteira. */
  const move = (id: string, direction: -1 | 1) => {
    const ids = moveInGroup(people, id, direction, SAME_GROUP);
    if (!ids) return;
    queryClient.setQueryData(PROFESSIONALS_KEY, {
      professionals: ids
        .map((item) => people.find((person) => person.id === item))
        .filter((item) => item !== undefined),
    });
    order.mutate(ids);
  };

  return (
    <ManagePage user={user} section="PROFESSIONALS">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BTN_PRIMARY} onClick={() => setEditing('new')}>
          {TEXT.NEW}
        </button>
      </div>
      {notice && (
        <p
          role="status"
          className="m-0 flex flex-wrap gap-x-2 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]"
        >
          <span>{notice.text}</span>
          {notice.hoursLink && (
            <Link to="/painel/horarios" className={LINK_ACTION}>
              {TEXT.SET_HOURS}
            </Link>
          )}
        </p>
      )}
      {affected.length > 0 && timeZone && (
        <AffectedBookings conflicts={affected} user={user} timeZone={timeZone} />
      )}
      {peopleQuery.isSuccess && people.length === 0 && <p className="m-0 text-muted">{TEXT.EMPTY}</p>}
      <ul className="m-0 grid list-none gap-2 p-0">
        {people.map((person) => (
          <ProfessionalRow
            key={person.id}
            person={person}
            serviceNames={services
              .filter((service) => person.serviceIds.includes(service.id))
              .map((service) => service.name)}
            canUp={moveInGroup(people, person.id, -1, SAME_GROUP) !== null}
            canDown={moveInGroup(people, person.id, 1, SAME_GROUP) !== null}
            busy={order.isPending}
            onMove={(direction) => move(person.id, direction)}
            onEdit={() => setEditing(person)}
          />
        ))}
      </ul>
      {editing && timeZone && (
        <ProfessionalDialog
          professional={editing === 'new' ? null : editing}
          services={services}
          timeZone={timeZone}
          currentYear={new Date().getFullYear()}
          onClose={() => setEditing(null)}
          onSaved={(result) => {
            setEditing(null);
            setAffected(result.conflicts);
            setNotice({
              text: result.created ? TEXT.CREATED(result.name) : TEXT.SAVED,
              hoursLink: result.created,
            });
            void queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY });
            void queryClient.invalidateQueries({ queryKey: SERVICES_KEY });
          }}
        />
      )}
    </ManagePage>
  );
}
