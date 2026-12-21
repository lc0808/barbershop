import type { AdminGalleryPhoto, AdminProfessionalView, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { moveInGroup } from '../../lib/catalogForm';
import { errorMessage } from '../../lib/errors';
import { AdminDialog } from './AdminDialog';
import { GALLERY_KEY, PROFESSIONALS_KEY } from './adminKeys';
import { Field } from './FormParts';
import { ImagePicker } from './ImagePicker';
import { ManagePage } from './ManageHub';

const TEXT = UI_MESSAGES.ADMIN.GALLERY_PAGE;
const SMALL_BUTTON = `${BTN_SECONDARY} min-h-11 px-3 text-[14px]`;
const SAME_GROUP = () => 'all';
const GALLERY_MAX = 60;
const GALLERY_ASPECT = 4 / 5;

/** Mensagem de erro em português a partir do erro da API. */
function problemOf(error: unknown): string {
  return errorMessage(error instanceof ApiError ? error.code : 'INTERNAL');
}

/** Seletor de profissional (opcional) usado no envio e na edição. */
function ProfessionalSelect({
  id,
  value,
  professionals,
  onChange,
}: {
  id: string;
  value: string;
  professionals: readonly AdminProfessionalView[];
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={TEXT.PROFESSIONAL}>
      <select id={id} className={FIELD} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{TEXT.NO_PROFESSIONAL}</option>
        {professionals.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Envio de fotos: estilo e profissional primeiro, depois uma foto por vez com enquadramento 4:5. */
function GalleryUpload({
  professionals,
  onAdded,
}: {
  professionals: readonly AdminProfessionalView[];
  onAdded: () => void;
}) {
  const ids = useId();
  const [style, setStyle] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const create = useMutation({
    mutationFn: api.createGalleryPhoto,
    onSuccess: () => {
      setRound((value) => value + 1);
      onAdded();
    },
    onError: (error) => setProblem(problemOf(error)),
  });
  const cleanStyle = style.trim();
  const ready = cleanStyle.length >= 3 && cleanStyle.length <= 40;
  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="grid min-w-0 gap-4 rounded-[14px] border border-line bg-paper p-4"
    >
      <div className="grid gap-1">
        <h2 id={`${ids}-title`} className="m-0 text-[17px] font-semibold">
          {TEXT.ADD}
        </h2>
        <p className="m-0 text-[14px] text-muted">{TEXT.ADD_HINT}</p>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <Field id={`${ids}-style`} label={TEXT.STYLE}>
          <input
            id={`${ids}-style`}
            className={FIELD}
            maxLength={40}
            value={style}
            onChange={(event) => setStyle(event.target.value)}
          />
        </Field>
        <ProfessionalSelect
          id={`${ids}-professional`}
          value={professionalId}
          professionals={professionals}
          onChange={setProfessionalId}
        />
      </div>
      {ready ? (
        <ImagePicker
          key={round}
          label={TEXT.PICKER}
          aspect={GALLERY_ASPECT}
          currentUrl={null}
          onUploaded={(image) => {
            setProblem(null);
            create.mutate({
              imageId: image.id,
              alt: cleanStyle,
              style: cleanStyle,
              ...(professionalId ? { professionalId } : {}),
            });
          }}
        />
      ) : (
        <p className="m-0 text-[15px] text-muted">{TEXT.NEED_STYLE}</p>
      )}
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
    </section>
  );
}

/** Edição de descrição, estilo e profissional de uma foto. */
function GalleryDialog({
  photo,
  professionals,
  onClose,
  onSaved,
}: {
  photo: AdminGalleryPhoto;
  professionals: readonly AdminProfessionalView[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const ids = useId();
  const [alt, setAlt] = useState(photo.alt);
  const [style, setStyle] = useState(photo.style);
  const [professionalId, setProfessionalId] = useState(photo.professionalId ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () =>
      api.updateGalleryPhoto(photo.id, {
        alt: alt.trim(),
        style: style.trim(),
        ...(professionalId ? { professionalId } : {}),
      }),
    onSuccess: onSaved,
    onError: (error) => setProblem(problemOf(error)),
  });
  return (
    <AdminDialog title={TEXT.EDIT_TITLE} closeLabel={TEXT.CLOSE} onClose={onClose} wide>
      <form
        noValidate
        className="mt-5 grid min-w-0 gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const [cleanAlt, cleanStyle] = [alt.trim(), style.trim()];
          const ok =
            cleanAlt.length >= 3 &&
            cleanAlt.length <= 120 &&
            cleanStyle.length >= 2 &&
            cleanStyle.length <= 40;
          if (!ok) return setProblem(TEXT.ISSUE);
          setProblem(null);
          save.mutate();
        }}
      >
        <img
          src={photo.imageUrl}
          alt=""
          className="w-full max-w-[200px] rounded-[10px] border border-line object-cover"
          style={{ aspectRatio: GALLERY_ASPECT }}
        />
        <Field id={`${ids}-alt`} label={TEXT.ALT} hint={TEXT.ALT_HINT}>
          <input
            id={`${ids}-alt`}
            aria-describedby={`${ids}-alt-hint`}
            className={FIELD}
            maxLength={120}
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
          />
        </Field>
        <Field id={`${ids}-style`} label={TEXT.STYLE_FIELD}>
          <input
            id={`${ids}-style`}
            className={FIELD}
            maxLength={40}
            value={style}
            onChange={(event) => setStyle(event.target.value)}
          />
        </Field>
        <ProfessionalSelect
          id={`${ids}-professional`}
          value={professionalId}
          professionals={professionals}
          onChange={setProfessionalId}
        />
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

/** Linha de uma foto com miniatura, ordem, edição e exclusão confirmada na própria linha. */
function GalleryRow({
  photo,
  professionalName,
  canUp,
  canDown,
  busy,
  onMove,
  onEdit,
  onDeleted,
}: {
  photo: AdminGalleryPhoto;
  professionalName: string | null;
  canUp: boolean;
  canDown: boolean;
  busy: boolean;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({ mutationFn: () => api.deleteGalleryPhoto(photo.id), onSuccess: onDeleted });
  return (
    <li aria-label={photo.alt} className="grid min-w-0 gap-3 rounded-[14px] border border-line bg-paper p-4">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src={photo.imageUrl}
            alt={photo.alt}
            loading="lazy"
            className="h-20 w-16 shrink-0 rounded-[8px] border border-line object-cover"
          />
          <div className="grid min-w-0 gap-1">
            <span className="text-[17px] font-semibold break-words">{photo.alt}</span>
            <span className="text-[15px] break-words text-muted">
              {professionalName ? `${photo.style} · ${professionalName}` : photo.style}
            </span>
          </div>
        </div>
        {!confirming && (
          <div className="grid grid-cols-[44px_44px_minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:flex sm:shrink-0">
            <button
              type="button"
              className={SMALL_BUTTON}
              aria-label={TEXT.UP(photo.alt)}
              disabled={busy || !canUp}
              onClick={() => onMove(-1)}
            >
              ↑
            </button>
            <button
              type="button"
              className={SMALL_BUTTON}
              aria-label={TEXT.DOWN(photo.alt)}
              disabled={busy || !canDown}
              onClick={() => onMove(1)}
            >
              ↓
            </button>
            <button type="button" className={SMALL_BUTTON} aria-label={TEXT.EDIT(photo.alt)} onClick={onEdit}>
              {TEXT.EDIT_SHORT}
            </button>
            <button type="button" className={SMALL_BUTTON} onClick={() => setConfirming(true)}>
              {TEXT.DELETE}
            </button>
          </div>
        )}
      </div>
      {confirming && (
        <div className="grid gap-3 rounded-[10px] border border-line p-3">
          <p className="m-0 text-[15px]">{TEXT.DELETE_CONFIRM}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className={BTN_SECONDARY} onClick={() => setConfirming(false)}>
              {TEXT.KEEP}
            </button>
            <button
              type="button"
              className={BTN_PRIMARY}
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              {TEXT.DELETE_GO}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Tela da galeria: envio, descrição, estilo, profissional, ordem e exclusão (só admin). */
export function GalleryPage({ user }: { user: StaffUserView }) {
  const queryClient = useQueryClient();
  const enabled = user.role === 'admin';
  const gallery = useQuery({ queryKey: GALLERY_KEY, queryFn: api.adminGallery, enabled });
  const people = useQuery({ queryKey: PROFESSIONALS_KEY, queryFn: api.adminProfessionals, enabled });
  const [editing, setEditing] = useState<AdminGalleryPhoto | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const photos = gallery.data?.photos ?? [];
  const professionals = people.data?.professionals ?? [];
  const refresh = (message: string) => {
    setNotice(message);
    void queryClient.invalidateQueries({ queryKey: GALLERY_KEY });
  };
  const order = useMutation({
    mutationFn: api.orderGallery,
    onSettled: () => queryClient.invalidateQueries({ queryKey: GALLERY_KEY }),
  });

  /** Troca com a vizinha e grava a ordem inteira. */
  const move = (id: string, direction: -1 | 1) => {
    const ids = moveInGroup(photos, id, direction, SAME_GROUP);
    if (!ids) return;
    queryClient.setQueryData(GALLERY_KEY, {
      photos: ids
        .map((key) => photos.find((photo) => photo.id === key))
        .filter((photo) => photo !== undefined),
    });
    order.mutate(ids);
  };

  /** Nome do profissional da foto, se houver. */
  const nameOf = (id: string | null) => professionals.find((person) => person.id === id)?.name ?? null;

  return (
    <ManagePage user={user} section="GALLERY">
      {gallery.isSuccess && (
        <>
          <p className="m-0 text-[15px] text-muted">{TEXT.COUNT(photos.length)}</p>
          {photos.length >= GALLERY_MAX ? (
            <p className="m-0 rounded-xl border border-line bg-paper p-3 text-[15px]">{TEXT.FULL}</p>
          ) : (
            <GalleryUpload professionals={professionals} onAdded={() => refresh(TEXT.ADDED)} />
          )}
        </>
      )}
      {notice && (
        <p role="status" className="m-0 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]">
          {notice}
        </p>
      )}
      {gallery.isSuccess && photos.length === 0 && <p className="m-0 text-muted">{TEXT.EMPTY}</p>}
      <ul className="m-0 grid list-none gap-2 p-0">
        {photos.map((photo) => (
          <GalleryRow
            key={photo.id}
            photo={photo}
            professionalName={nameOf(photo.professionalId)}
            canUp={moveInGroup(photos, photo.id, -1, SAME_GROUP) !== null}
            canDown={moveInGroup(photos, photo.id, 1, SAME_GROUP) !== null}
            busy={order.isPending}
            onMove={(direction) => move(photo.id, direction)}
            onEdit={() => setEditing(photo)}
            onDeleted={() => refresh(TEXT.DELETED)}
          />
        ))}
      </ul>
      {editing && (
        <GalleryDialog
          photo={editing}
          professionals={professionals}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh(TEXT.SAVED);
          }}
        />
      )}
    </ManagePage>
  );
}
