import type { AdminProfessionalView, AdminServiceView } from '@barbershop/contracts';
import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { centsToInput, parsePriceCents } from '../../lib/catalogForm';
import { errorMessage } from '../../lib/errors';
import { AdminDialog } from './AdminDialog';
import { CheckGroup, CheckOption, Field } from './FormParts';

const TEXT = UI_MESSAGES.ADMIN.SERVICES_PAGE;
const MAX_INCLUDES = 8;
const MAX_INCLUDE_LENGTH = 60;

/** Liga ou desliga um id numa lista, mantendo a ordem de referência. */
function toggle(ids: string[], id: string, on: boolean, order: readonly string[]): string[] {
  const next = on ? [...ids, id] : ids.filter((item) => item !== id);
  return order.filter((item) => next.includes(item));
}

/** Formulário de serviço (novo ou edição) com validação no aparelho antes de enviar. */
export function ServiceDialog({
  service,
  services,
  professionals,
  onClose,
  onSaved,
}: {
  service: AdminServiceView | null;
  services: AdminServiceView[];
  professionals: AdminProfessionalView[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const ids = useId();
  const [name, setName] = useState(service?.name ?? '');
  const [description, setDescription] = useState(service?.description ?? '');
  const [category, setCategory] = useState(service?.category ?? '');
  const [duration, setDuration] = useState(String(service?.durationMin ?? 30));
  const [price, setPrice] = useState(service ? centsToInput(service.priceCents) : '');
  const [includes, setIncludes] = useState(service?.includes.join('\n') ?? '');
  const [popular, setPopular] = useState(service?.popular ?? false);
  const [active, setActive] = useState(service?.active ?? true);
  const [comboOf, setComboOf] = useState(service?.comboOf ?? []);
  const [professionalIds, setProfessionalIds] = useState(service?.professionalIds ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const parts = services.filter(
    (item) => item.active && item.comboOf.length === 0 && item.id !== service?.id,
  );
  const categories = [...new Set(services.map((item) => item.category).filter((item) => item !== null))];
  const professionalOrder = professionals.map((person) => person.id);

  const save = useMutation({
    mutationFn: (body: Parameters<typeof api.createService>[0]) =>
      service ? api.updateService(service.id, { ...body, active }) : api.createService(body),
    onSuccess: onSaved,
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });

  /** Confere os campos e envia; o primeiro problema aparece no alerta. */
  const submit = () => {
    const durationMin = Number(duration);
    const priceCents = parsePriceCents(price);
    const items = includes
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 60) return setProblem(TEXT.ISSUES.NAME);
    if (!Number.isInteger(durationMin) || durationMin < 5 || durationMin > 480 || durationMin % 5 !== 0)
      return setProblem(TEXT.ISSUES.DURATION);
    if (priceCents === null || priceCents > 1_000_000) return setProblem(TEXT.ISSUES.PRICE);
    if (items.length > MAX_INCLUDES || items.some((item) => item.length > MAX_INCLUDE_LENGTH))
      return setProblem(TEXT.ISSUES.INCLUDES);
    setProblem(null);
    save.mutate({
      name: trimmed,
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(category.trim() ? { category: category.trim() } : {}),
      durationMin,
      priceCents,
      includes: items,
      popular,
      comboOf,
      professionalIds,
    });
  };

  return (
    <AdminDialog title={service ? TEXT.EDIT_TITLE : TEXT.NEW} closeLabel={TEXT.CLOSE} onClose={onClose} wide>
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
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field id={`${ids}-category`} label={TEXT.CATEGORY} hint={TEXT.CATEGORY_HINT}>
          <input
            id={`${ids}-category`}
            className={FIELD}
            list={`${ids}-categories`}
            value={category}
            maxLength={40}
            onChange={(e) => setCategory(e.target.value)}
          />
          <datalist id={`${ids}-categories`}>
            {categories.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={`${ids}-duration`} label={TEXT.DURATION}>
            <input
              id={`${ids}-duration`}
              className={FIELD}
              type="number"
              inputMode="numeric"
              min={5}
              max={480}
              step={5}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </Field>
          <Field id={`${ids}-price`} label={TEXT.PRICE}>
            <input
              id={`${ids}-price`}
              className={FIELD}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
        </div>
        <Field id={`${ids}-description`} label={TEXT.DESCRIPTION}>
          <textarea
            id={`${ids}-description`}
            className={`${FIELD} min-h-20 py-3`}
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field id={`${ids}-includes`} label={TEXT.INCLUDES}>
          <textarea
            id={`${ids}-includes`}
            className={`${FIELD} min-h-24 py-3`}
            value={includes}
            onChange={(e) => setIncludes(e.target.value)}
          />
        </Field>
        <CheckGroup legend={TEXT.WHO}>
          {professionals.map((person) => (
            <CheckOption
              key={person.id}
              label={person.name}
              checked={professionalIds.includes(person.id)}
              onChange={(on) => setProfessionalIds(toggle(professionalIds, person.id, on, professionalOrder))}
            />
          ))}
        </CheckGroup>
        <CheckGroup legend={TEXT.COMBO} hint={TEXT.COMBO_HINT}>
          {parts.map((part) => (
            <CheckOption
              key={part.id}
              label={part.name}
              checked={comboOf.includes(part.id)}
              onChange={(on) =>
                setComboOf(
                  toggle(
                    comboOf,
                    part.id,
                    on,
                    parts.map((item) => item.id),
                  ),
                )
              }
            />
          ))}
        </CheckGroup>
        <div className="grid gap-2 sm:grid-cols-2">
          <CheckOption label={TEXT.POPULAR_FIELD} checked={popular} onChange={setPopular} />
          {service && <CheckOption label={TEXT.ACTIVE_FIELD} checked={active} onChange={setActive} />}
        </div>
        {problem && (
          <p role="alert" className="m-0 text-[15px] text-red">
            {problem}
          </p>
        )}
        <button type="submit" className={BTN_PRIMARY} disabled={save.isPending}>
          {save.isPending ? TEXT.SAVING : TEXT.SAVE}
        </button>
      </form>
    </AdminDialog>
  );
}
