import type {
  AdminBookingView,
  AdminProfessionalBody,
  AdminProfessionalView,
  AdminServiceView,
} from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { AdminDialog } from './AdminDialog';
import { PROFESSIONALS_KEY } from './adminKeys';
import { ImagePicker } from './ImagePicker';
import { ConflictList } from './ConflictList';
import { CheckGroup, CheckOption, Field } from './FormParts';

const TEXT = UI_MESSAGES.ADMIN.PROFESSIONALS_PAGE;
const INSTAGRAM_PATTERN = /^[A-Za-z0-9._]{1,30}$/;
const FIRST_YEAR = 1950;

/** Foto do profissional: grava assim que é enviada ou removida, independente do resto do formulário. */
function ProfessionalPhoto({
  professionalId,
  initialUrl,
}: {
  professionalId: string;
  initialUrl: string | null;
}) {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState(initialUrl);
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (image: { id: string; url: string } | null) =>
      api.setProfessionalPhoto(professionalId, image?.id ?? null).then(() => image?.url ?? null),
    onSuccess: (next) => {
      setUrl(next);
      void queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY });
    },
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });
  return (
    <div className="grid min-w-0 gap-2">
      <ImagePicker
        label={TEXT.PHOTO}
        aspect={1}
        currentUrl={url}
        grayscaleOption
        onUploaded={(image) => save.mutate(image)}
      />
      {url && (
        <button
          type="button"
          className={`${BTN_SECONDARY} w-fit`}
          disabled={save.isPending}
          onClick={() => save.mutate(null)}
        >
          {TEXT.REMOVE_PHOTO}
        </button>
      )}
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
    </div>
  );
}

/**
 * Formulário de profissional (novo ou edição). Desativar quem estava ativo pede antes a prévia dos agendamentos
 * futuros e só grava depois da confirmação.
 */
export function ProfessionalDialog({
  professional,
  services,
  timeZone,
  currentYear,
  onClose,
  onSaved,
}: {
  professional: AdminProfessionalView | null;
  services: AdminServiceView[];
  timeZone: string;
  currentYear: number;
  onClose: () => void;
  onSaved: (result: { name: string; created: boolean; conflicts: AdminBookingView[] }) => void;
}) {
  const ids = useId();
  const [name, setName] = useState(professional?.name ?? '');
  const [specialty, setSpecialty] = useState(professional?.specialty ?? '');
  const [year, setYear] = useState(professional?.careerStartYear ? String(professional.careerStartYear) : '');
  const [instagram, setInstagram] = useState(professional?.instagram ?? '');
  const [active, setActive] = useState(professional?.active ?? true);
  const [serviceIds, setServiceIds] = useState(professional?.serviceIds ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    body: AdminProfessionalBody;
    conflicts: AdminBookingView[];
  } | null>(null);
  const offered = services.filter((service) => service.active || serviceIds.includes(service.id));
  const fail = (error: unknown) =>
    setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL'));

  const save = useMutation({
    mutationFn: async (body: AdminProfessionalBody) => {
      if (!professional)
        return { name: (await api.createProfessional(body)).professional.name, created: true, conflicts: [] };
      const saved = await api.updateProfessional(professional.id, { ...body, active });
      return { name: saved.professional.name, created: false, conflicts: saved.conflicts };
    },
    onSuccess: onSaved,
    onError: fail,
  });
  const preview = useMutation({
    mutationFn: (body: AdminProfessionalBody) =>
      professional
        ? api.deactivationPreview(professional.id).then((result) => ({ body, conflicts: result.conflicts }))
        : Promise.reject(new Error('sem profissional')),
    onSuccess: (result) => {
      if (result.conflicts.length === 0 && !professional?.access?.active) save.mutate(result.body);
      else setPending(result);
    },
    onError: fail,
  });

  /** Confere os campos; desativação passa pela prévia, o resto grava direto. */
  const submit = () => {
    const trimmed = name.trim();
    const handle = instagram.trim().replace(/^@/, '');
    const startYear = year.trim() ? Number(year) : null;
    if (trimmed.length < 2 || trimmed.length > 40) return setProblem(TEXT.ISSUES.NAME);
    if (
      startYear !== null &&
      (!Number.isInteger(startYear) || startYear < FIRST_YEAR || startYear > currentYear)
    )
      return setProblem(TEXT.ISSUES.YEAR);
    if (handle && !INSTAGRAM_PATTERN.test(handle)) return setProblem(TEXT.ISSUES.INSTAGRAM);
    setProblem(null);
    const body: AdminProfessionalBody = {
      name: trimmed,
      ...(specialty.trim() ? { specialty: specialty.trim() } : {}),
      ...(startYear !== null ? { careerStartYear: startYear } : {}),
      ...(handle ? { instagram: handle } : {}),
      serviceIds,
    };
    if (professional?.active && !active) preview.mutate(body);
    else save.mutate(body);
  };

  const busy = save.isPending || preview.isPending;
  return (
    <AdminDialog
      title={professional ? TEXT.EDIT_TITLE : TEXT.NEW}
      closeLabel={TEXT.CLOSE}
      onClose={onClose}
      wide
    >
      {pending ? (
        <div className="mt-5 grid min-w-0 gap-5">
          {pending.conflicts.length > 0 && (
            <>
              <p className="m-0 text-[15px]">{TEXT.CONFLICTS(pending.conflicts.length)}</p>
              <ConflictList conflicts={pending.conflicts} timeZone={timeZone} />
            </>
          )}
          {professional?.access?.active && (
            <p className="m-0 text-[15px]">{TEXT.ACCESS_WARNING(professional.name)}</p>
          )}
          {problem && (
            <p role="alert" className="m-0 text-[15px] text-red">
              {problem}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className={BTN_SECONDARY} onClick={() => setPending(null)}>
              {TEXT.BACK}
            </button>
            <button
              type="button"
              className={BTN_PRIMARY}
              disabled={save.isPending}
              onClick={() => save.mutate(pending.body)}
            >
              {save.isPending ? TEXT.SAVING : TEXT.CONFIRM}
            </button>
          </div>
        </div>
      ) : (
        <form
          noValidate
          className="mt-5 grid min-w-0 gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Field id={`${ids}-name`} label={TEXT.NAME}>
            <input
              id={`${ids}-name`}
              className={FIELD}
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field id={`${ids}-specialty`} label={TEXT.SPECIALTY}>
            <input
              id={`${ids}-specialty`}
              className={FIELD}
              value={specialty}
              maxLength={60}
              onChange={(e) => setSpecialty(e.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`${ids}-year`} label={TEXT.CAREER_START}>
              <input
                id={`${ids}-year`}
                className={FIELD}
                inputMode="numeric"
                maxLength={4}
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </Field>
            <Field id={`${ids}-instagram`} label={TEXT.INSTAGRAM} hint={TEXT.INSTAGRAM_HINT}>
              <input
                id={`${ids}-instagram`}
                className={FIELD}
                autoCapitalize="none"
                value={instagram}
                maxLength={31}
                onChange={(e) => setInstagram(e.target.value)}
              />
            </Field>
          </div>
          <CheckGroup legend={TEXT.SERVICES}>
            {offered.map((service) => (
              <CheckOption
                key={service.id}
                label={service.name}
                checked={serviceIds.includes(service.id)}
                onChange={(on) =>
                  setServiceIds(
                    offered
                      .map((item) => item.id)
                      .filter((id) => (id === service.id ? on : serviceIds.includes(id))),
                  )
                }
              />
            ))}
          </CheckGroup>
          {professional ? (
            <ProfessionalPhoto professionalId={professional.id} initialUrl={professional.photoUrl} />
          ) : (
            <p className="m-0 text-[15px] text-muted">{TEXT.PHOTO_LATER}</p>
          )}
          {professional && <CheckOption label={TEXT.ACTIVE_FIELD} checked={active} onChange={setActive} />}
          {problem && (
            <p role="alert" className="m-0 text-[15px] text-red">
              {problem}
            </p>
          )}
          <button type="submit" className={BTN_PRIMARY} disabled={busy}>
            {busy ? TEXT.SAVING : TEXT.SAVE}
          </button>
        </form>
      )}
    </AdminDialog>
  );
}
