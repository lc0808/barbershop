import type { LoginBody } from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { BarberMark } from '../../components/brand/BarberMark';
import { BTN_PRIMARY, LINK_ACTION, PANEL } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { useBusiness } from '../../lib/queries';
import { safeReturnPath, SESSION_KEY, useSession } from './useSession';

const FIELD =
  'min-h-12 w-full rounded-[10px] border border-line bg-paper px-4 text-base text-ink transition-colors duration-200 hover:border-ink/30 focus:border-brand';

/** Tela de login da equipe; depois de entrar, volta à página do painel que a pessoa queria abrir. */
export function LoginPage() {
  const ids = useId();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const session = useSession();
  const business = useBusiness();
  const target = safeReturnPath(params.get('voltar'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const login = useMutation({
    mutationFn: (body: LoginBody) => api.login(body),
    onSuccess: (result) => {
      queryClient.setQueryData(SESSION_KEY, result.user);
      void navigate(target, { replace: true });
    },
    onError: (error) => {
      setPassword('');
      setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL'));
    },
  });

  if (session.data) return <Navigate to={target} replace />;

  /** Valida o preenchimento e envia as credenciais. */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setProblem(UI_MESSAGES.ADMIN.REQUIRED);
      return;
    }
    setProblem(null);
    login.mutate({ email: email.trim(), password });
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-mist px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex items-center justify-center gap-3">
          <BarberMark />
          <span className="text-lg font-semibold">{business.data?.name ?? UI_MESSAGES.ADMIN.TITLE}</span>
        </div>
        <form noValidate onSubmit={submit} className={`${PANEL} grid gap-5 p-6 sm:p-8`}>
          <div>
            <h1 className="m-0 text-[26px] leading-tight font-semibold tracking-tight">
              {UI_MESSAGES.ADMIN.LOGIN_TITLE}
            </h1>
            <p className="m-0 mt-2 text-[15px] text-muted">{UI_MESSAGES.ADMIN.LOGIN_LEAD}</p>
          </div>
          <div className="grid gap-2">
            <label htmlFor={`${ids}-email`} className="text-sm font-semibold">
              {UI_MESSAGES.ADMIN.EMAIL}
            </label>
            <input
              id={`${ids}-email`}
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={FIELD}
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor={`${ids}-password`} className="text-sm font-semibold">
              {UI_MESSAGES.ADMIN.PASSWORD}
            </label>
            <input
              id={`${ids}-password`}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={FIELD}
            />
          </div>
          {problem && (
            <p
              role="alert"
              className="m-0 rounded-xl border border-red/30 bg-red/[0.06] p-3 text-[15px] text-ink"
            >
              {problem}
            </p>
          )}
          <button type="submit" disabled={login.isPending} className={`${BTN_PRIMARY} w-full`}>
            {login.isPending ? UI_MESSAGES.ADMIN.SUBMITTING : UI_MESSAGES.ADMIN.SUBMIT}
          </button>
          <p className="m-0 text-sm text-muted">{UI_MESSAGES.ADMIN.FORGOT}</p>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link to="/" className={LINK_ACTION}>
            {UI_MESSAGES.ADMIN.BACK_TO_SITE}
          </Link>
        </p>
      </div>
    </main>
  );
}
