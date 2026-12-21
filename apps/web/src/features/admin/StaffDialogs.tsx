import type { AdminProfessionalView, AdminStaffCreatedResponse } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { AdminDialog } from './AdminDialog';
import { Field } from './FormParts';

const TEXT = UI_MESSAGES.ADMIN.STAFF_PAGE;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Novo login: e-mail, tipo (profissional ou admin) e, para profissional, quem (ativo e ainda sem acesso). */
export function NewStaffDialog({
  professionals,
  onClose,
  onCreated,
}: {
  professionals: AdminProfessionalView[];
  onClose: () => void;
  onCreated: (result: AdminStaffCreatedResponse) => void;
}) {
  const ids = useId();
  const available = professionals.filter((person) => person.active && !person.access);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'professional' | 'admin'>(available.length > 0 ? 'professional' : 'admin');
  const [professionalId, setProfessionalId] = useState(available[0]?.id ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: api.createStaff,
    onSuccess: onCreated,
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });

  /** Confere o e-mail e envia. */
  const submit = () => {
    const clean = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(clean)) return setProblem(TEXT.INVALID_EMAIL);
    if (role === 'professional' && !professionalId) return setProblem(TEXT.NO_ONE_LEFT);
    setProblem(null);
    create.mutate(role === 'admin' ? { email: clean, role } : { email: clean, role, professionalId });
  };

  return (
    <AdminDialog title={TEXT.NEW} closeLabel={TEXT.CLOSE} onClose={onClose}>
      <form
        noValidate
        className="mt-5 grid min-w-0 gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field id={`${ids}-email`} label={TEXT.EMAIL}>
          <input
            id={`${ids}-email`}
            className={FIELD}
            type="email"
            autoComplete="off"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-semibold">{TEXT.ROLE}</legend>
          {(['professional', 'admin'] as const).map((option) => (
            <div
              key={option}
              className="grid gap-0.5 rounded-[10px] border border-line px-4 py-3 has-checked:border-brand"
            >
              <label className="flex min-h-6 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name={`${ids}-role`}
                  checked={role === option}
                  onChange={() => setRole(option)}
                  aria-describedby={`${ids}-${option}-hint`}
                  className="size-5 shrink-0 accent-[var(--color-brand)]"
                />
                <span className="text-[15px] font-semibold">
                  {option === 'admin' ? TEXT.ADMIN : TEXT.PROFESSIONAL}
                </span>
              </label>
              <span id={`${ids}-${option}-hint`} className="pl-8 text-[14px] text-muted">
                {option === 'admin' ? TEXT.ADMIN_HINT : TEXT.PROFESSIONAL_HINT}
              </span>
            </div>
          ))}
        </fieldset>
        {role === 'professional' &&
          (available.length > 0 ? (
            <Field id={`${ids}-who`} label={TEXT.WHO}>
              <select
                id={`${ids}-who`}
                className={FIELD}
                value={professionalId}
                onChange={(e) => setProfessionalId(e.target.value)}
              >
                {available.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <p className="m-0 text-[15px] text-muted">{TEXT.NO_ONE_LEFT}</p>
          ))}
        {problem && (
          <p role="alert" className="m-0 text-[15px] text-red">
            {problem}
          </p>
        )}
        <button type="submit" className={BTN_PRIMARY} disabled={create.isPending}>
          {create.isPending ? TEXT.CREATING : TEXT.CREATE}
        </button>
      </form>
    </AdminDialog>
  );
}

/** Mostra a senha provisória uma única vez, com botão de copiar. */
export function PasswordDialog({
  email,
  password,
  onClose,
}: {
  email: string;
  password: string;
  onClose: () => void;
}) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  return (
    <AdminDialog title={TEXT.PASSWORD_TITLE} closeLabel={TEXT.CLOSE} onClose={onClose}>
      <div className="grid min-w-0 gap-4">
        <Field id={id} label={TEXT.PASSWORD_FOR(email)}>
          <input
            id={id}
            className={`${FIELD} font-mono tracking-wider`}
            readOnly
            value={password}
            onFocus={(event) => event.target.select()}
          />
        </Field>
        <p className="m-0 text-[15px]">{TEXT.PASSWORD_HINT}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className={BTN_SECONDARY}
            onClick={() => {
              void navigator.clipboard.writeText(password).then(() => setCopied(true));
            }}
          >
            {copied ? TEXT.COPIED : TEXT.COPY}
          </button>
          <button type="button" className={BTN_PRIMARY} onClick={onClose}>
            {TEXT.DONE}
          </button>
        </div>
      </div>
    </AdminDialog>
  );
}
