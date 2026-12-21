import type { AdminUploadedImage } from '@barbershop/contracts';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../components/ui/styles';
import { ApiError, uploadImage } from '../../lib/api';
import { cropRect, panBy, zoomTo, ZOOM_RANGE, type CropView } from '../../lib/imageCrop';
import { loadImage, releaseImage, renderCrop, type LoadedImage } from '../../lib/imageFile';
import { errorMessage } from '../../lib/errors';
import { CheckOption } from './FormParts';

const TEXT = UI_MESSAGES.ADMIN.IMAGE_PICKER;
const ACCEPT = 'image/jpeg,image/png,image/webp';
const KEY_STEP = 0.25;
const ZOOM_STEP = 0.25;
const KEY_MOVES: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
};
const CENTER: CropView = { zoom: 1, x: 0, y: 0 };

/** Limita o deslocamento a −1…1. */
function clampOffset(value: number): number {
  return Math.min(1, Math.max(-1, value));
}

/**
 * Seletor de foto do painel: escolher arquivo ou câmera, enquadrar arrastando ou pelo teclado na proporção fixa,
 * opção de preto e branco, e envio com progresso.
 */
export function ImagePicker({
  label,
  aspect,
  currentUrl,
  grayscaleOption = false,
  onUploaded,
}: {
  label: string;
  aspect: number;
  currentUrl: string | null;
  grayscaleOption?: boolean;
  onUploaded: (image: AdminUploadedImage) => void;
}) {
  const ids = useId();
  const input = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [view, setView] = useState<CropView>(CENTER);
  const [grayscale, setGrayscale] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(
    () => () => {
      if (image) releaseImage(image);
    },
    [image],
  );

  /** Abre a foto escolhida no enquadramento. */
  const open = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    setSent(false);
    try {
      setImage(await loadImage(file));
      setView(CENTER);
    } catch {
      setProblem(TEXT.OPEN_ERROR);
    }
  };

  /** Fecha o enquadramento sem enviar. */
  const cancel = () => {
    setImage(null);
    setProgress(null);
    if (input.current) input.current.value = '';
  };

  /** Recorta no aparelho e envia. */
  const send = async () => {
    if (!image) return;
    setProblem(null);
    setProgress(0);
    try {
      const blob = await renderCrop(image.source, cropRect(image, aspect, view), { grayscale });
      const { image: uploaded } = await uploadImage(blob, setProgress);
      setImage(null);
      setSent(true);
      onUploaded(uploaded);
    } catch (error) {
      setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL'));
    } finally {
      setProgress(null);
    }
  };

  /** Teclado na prévia: setas movem, + e − aproximam. */
  const onKey = (event: KeyboardEvent) => {
    const move = KEY_MOVES[event.key];
    if (move) {
      event.preventDefault();
      setView({ ...view, x: clampOffset(view.x + move.x), y: clampOffset(view.y + move.y) });
    } else if (event.key === '+' || event.key === '=') setView(zoomTo(view, view.zoom + ZOOM_STEP));
    else if (event.key === '-') setView(zoomTo(view, view.zoom - ZOOM_STEP));
  };

  /** Arrastar com dedo ou mouse: a foto acompanha o movimento. */
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current || !image || !preview.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current = { x: event.clientX, y: event.clientY };
    setView(panBy(image, aspect, view, { dx, dy, previewWidth: preview.current.clientWidth }));
  };

  const rect = image ? cropRect(image, aspect, view) : null;
  return (
    <div role="group" aria-labelledby={`${ids}-label`} className="grid min-w-0 content-start gap-3">
      <span id={`${ids}-label`} className="text-sm font-semibold">
        {label}
      </span>
      {!image && currentUrl && (
        <img
          src={currentUrl}
          alt={TEXT.CURRENT}
          className="h-44 w-auto max-w-full justify-self-start rounded-[10px] border border-line object-cover"
          style={{ aspectRatio: aspect }}
        />
      )}
      {image && rect && (
        <div role="group" aria-label={TEXT.CROP} className="grid min-w-0 gap-3">
          <div
            ref={preview}
            role="img"
            aria-label={TEXT.PREVIEW}
            aria-describedby={`${ids}-crop-hint`}
            tabIndex={0}
            onKeyDown={onKey}
            onPointerDown={(event) => {
              drag.current = { x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture?.(event.pointerId);
            }}
            onPointerMove={onPointerMove}
            onPointerUp={() => {
              drag.current = null;
            }}
            className="relative w-full max-w-[420px] cursor-grab touch-none overflow-hidden rounded-[10px] border border-line bg-ink/5 focus-visible:outline-2 focus-visible:outline-brand"
            style={{
              aspectRatio: aspect,
              backgroundImage: `url("${image.url}")`,
              backgroundSize: `${(image.width / rect.sw) * 100}% auto`,
              backgroundPosition: `${(rect.sx / Math.max(1, image.width - rect.sw)) * 100}% ${(rect.sy / Math.max(1, image.height - rect.sh)) * 100}%`,
              backgroundRepeat: 'no-repeat',
              filter: grayscale ? 'grayscale(1)' : undefined,
            }}
          />
          <p id={`${ids}-crop-hint`} className="m-0 text-[14px] text-muted">
            {TEXT.CROP_HINT}
          </p>
          <label className="grid max-w-[420px] gap-1 text-sm font-semibold">
            {TEXT.ZOOM}
            <input
              type="range"
              min={ZOOM_RANGE.min}
              max={ZOOM_RANGE.max}
              step={0.05}
              value={view.zoom}
              onChange={(event) => setView(zoomTo(view, Number(event.target.value)))}
              className="accent-[var(--color-brand)]"
            />
          </label>
          {grayscaleOption && (
            <CheckOption label={TEXT.GRAYSCALE} checked={grayscale} onChange={setGrayscale} />
          )}
          <div className="grid gap-2 sm:flex">
            <button type="button" className={BTN_SECONDARY} onClick={cancel} disabled={progress !== null}>
              {TEXT.CANCEL}
            </button>
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={() => void send()}
              disabled={progress !== null}
            >
              {progress === null ? TEXT.USE : TEXT.SENDING(Math.round(progress * 100))}
            </button>
          </div>
        </div>
      )}
      {!image && (
        <div className="grid gap-1">
          <label htmlFor={`${ids}-file`} className={`${BTN_SECONDARY} w-fit cursor-pointer`}>
            {currentUrl ? TEXT.CHANGE : TEXT.CHOOSE}
          </label>
          <input
            ref={input}
            id={`${ids}-file`}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            onChange={(event) => void open(event.target.files?.[0])}
          />
          <p className="m-0 text-[14px] text-muted">{TEXT.HINT}</p>
        </div>
      )}
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
      {sent && (
        <p role="status" className="m-0 text-[15px]">
          {TEXT.SENT}
        </p>
      )}
    </div>
  );
}
