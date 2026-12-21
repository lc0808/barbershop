import type { AdminFaqItem, StaffUserView } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { moveInGroup } from '../../lib/catalogForm';
import { errorMessage } from '../../lib/errors';
import { AdminDialog } from './AdminDialog';
import { FAQ_KEY } from './adminKeys';
import { Field } from './FormParts';
import { ManagePage } from './ManageHub';

const TEXT = UI_MESSAGES.ADMIN.FAQ_PAGE;
const SMALL_BUTTON = `${BTN_SECONDARY} min-h-11 px-3 text-[14px]`;
const SAME_GROUP = () => 'all';

/** Formulário de pergunta (nova ou edição), com conferência de tamanho no aparelho. */
function FaqDialog({
  item,
  onClose,
  onSaved,
}: {
  item: AdminFaqItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const ids = useId();
  const [question, setQuestion] = useState(item?.question ?? '');
  const [answer, setAnswer] = useState(item?.answer ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: { question: string; answer: string }) =>
      item ? api.updateFaq(item.id, body) : api.createFaq(body),
    onSuccess: onSaved,
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });

  return (
    <AdminDialog title={item ? TEXT.EDIT_TITLE : TEXT.NEW} closeLabel={TEXT.CLOSE} onClose={onClose} wide>
      <form
        noValidate
        className="mt-5 grid min-w-0 gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const body = { question: question.trim(), answer: answer.trim() };
          const ok =
            body.question.length >= 5 &&
            body.question.length <= 160 &&
            body.answer.length >= 5 &&
            body.answer.length <= 800;
          if (!ok) return setProblem(TEXT.ISSUE);
          setProblem(null);
          save.mutate(body);
        }}
      >
        <Field id={`${ids}-question`} label={TEXT.QUESTION}>
          <input
            id={`${ids}-question`}
            className={FIELD}
            maxLength={160}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </Field>
        <Field id={`${ids}-answer`} label={TEXT.ANSWER}>
          <textarea
            id={`${ids}-answer`}
            className={`${FIELD} min-h-32 py-3`}
            maxLength={800}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
        </Field>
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

/** Linha de uma pergunta com ordem, edição e exclusão confirmada na própria linha. */
function FaqRow({
  item,
  canUp,
  canDown,
  busy,
  onMove,
  onEdit,
  onDeleted,
}: {
  item: AdminFaqItem;
  canUp: boolean;
  canDown: boolean;
  busy: boolean;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({ mutationFn: () => api.deleteFaq(item.id), onSuccess: onDeleted });
  return (
    <li
      aria-label={item.question}
      className="grid min-w-0 gap-3 rounded-[14px] border border-line bg-paper p-4"
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
        <div className="grid min-w-0 flex-1 gap-1">
          <span className="text-[17px] font-semibold break-words">{item.question}</span>
          <span className="text-[15px] break-words whitespace-pre-line text-muted">{item.answer}</span>
        </div>
        {!confirming && (
          <div className="grid grid-cols-[44px_44px_minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:flex sm:shrink-0">
            <button
              type="button"
              className={SMALL_BUTTON}
              aria-label={TEXT.UP(item.question)}
              disabled={busy || !canUp}
              onClick={() => onMove(-1)}
            >
              ↑
            </button>
            <button
              type="button"
              className={SMALL_BUTTON}
              aria-label={TEXT.DOWN(item.question)}
              disabled={busy || !canDown}
              onClick={() => onMove(1)}
            >
              ↓
            </button>
            <button
              type="button"
              className={SMALL_BUTTON}
              aria-label={TEXT.EDIT(item.question)}
              onClick={onEdit}
            >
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

/** Tela de perguntas frequentes: lista, ordem, criação, edição e exclusão (só admin). */
export function FaqPage({ user }: { user: StaffUserView }) {
  const queryClient = useQueryClient();
  const faq = useQuery({ queryKey: FAQ_KEY, queryFn: api.adminFaq, enabled: user.role === 'admin' });
  const [editing, setEditing] = useState<AdminFaqItem | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const items = faq.data?.items ?? [];
  const refresh = (message: string) => {
    setNotice(message);
    void queryClient.invalidateQueries({ queryKey: FAQ_KEY });
  };
  const order = useMutation({
    mutationFn: api.orderFaq,
    onSettled: () => queryClient.invalidateQueries({ queryKey: FAQ_KEY }),
  });

  /** Troca com a vizinha e grava a ordem inteira. */
  const move = (id: string, direction: -1 | 1) => {
    const ids = moveInGroup(items, id, direction, SAME_GROUP);
    if (!ids) return;
    queryClient.setQueryData(FAQ_KEY, {
      items: ids.map((key) => items.find((item) => item.id === key)).filter((item) => item !== undefined),
    });
    order.mutate(ids);
  };

  return (
    <ManagePage user={user} section="FAQ">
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
      {faq.isSuccess && items.length === 0 && <p className="m-0 text-muted">{TEXT.EMPTY}</p>}
      <ul className="m-0 grid list-none gap-2 p-0">
        {items.map((item) => (
          <FaqRow
            key={item.id}
            item={item}
            canUp={moveInGroup(items, item.id, -1, SAME_GROUP) !== null}
            canDown={moveInGroup(items, item.id, 1, SAME_GROUP) !== null}
            busy={order.isPending}
            onMove={(direction) => move(item.id, direction)}
            onEdit={() => setEditing(item)}
            onDeleted={() => refresh(TEXT.DELETED)}
          />
        ))}
      </ul>
      {editing && (
        <FaqDialog
          item={editing === 'new' ? null : editing}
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
