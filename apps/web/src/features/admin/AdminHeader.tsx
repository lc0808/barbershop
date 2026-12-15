import type { StaffUserView } from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BarberMark } from '../../components/brand/BarberMark';
import { BTN_SECONDARY } from '../../components/ui/styles';
import { api } from '../../lib/api';
import { useBusiness } from '../../lib/queries';
import { AdminNav } from './AdminNav';
import { SESSION_KEY } from './useSession';

/** Barra do painel: marca, quem está logado e o botão de sair. */
export function AdminHeader({ user }: { user: StaffUserView }) {
  const business = useBusiness();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: api.logout,
    onSettled: () => {
      queryClient.setQueryData(SESSION_KEY, null);
      void navigate('/painel/entrar', { replace: true });
    },
  });
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex min-h-16 w-full max-w-[1440px] items-center gap-3 px-4 sm:px-6">
        <BarberMark size={32} />
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-[15px] font-semibold">
            {business.data?.name ?? UI_MESSAGES.ADMIN.TITLE}
          </p>
          <p className="m-0 truncate text-[13px] text-muted">{user.name}</p>
        </div>
        <AdminNav user={user} />
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className={`${BTN_SECONDARY} min-h-10 px-4`}
        >
          {UI_MESSAGES.ADMIN.LOGOUT}
        </button>
      </div>
    </header>
  );
}
