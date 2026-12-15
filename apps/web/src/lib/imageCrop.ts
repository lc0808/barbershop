export interface CropView {
  zoom: number;
  x: number;
  y: number;
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const MAX_OUTPUT_PX = 1600;

/** Limita o valor ao intervalo. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Maior retângulo na proporção pedida que cabe na foto, antes do zoom. */
function baseSize(
  source: { width: number; height: number },
  aspect: number,
): { width: number; height: number } {
  return source.width / source.height > aspect
    ? { width: source.height * aspect, height: source.height }
    : { width: source.width, height: source.width / aspect };
}

/**
 * Trecho da foto a recortar: proporção fixa, zoom de 1 a 3 e deslocamento de −1 (borda esquerda/topo) a 1
 * (borda direita/baixo).
 */
export function cropRect(
  source: { width: number; height: number },
  aspect: number,
  view: CropView,
): CropRect {
  const base = baseSize(source, aspect);
  const sw = Math.round(base.width / view.zoom);
  const sh = Math.round(base.height / view.zoom);
  return {
    sx: Math.round(((source.width - sw) * (view.x + 1)) / 2),
    sy: Math.round(((source.height - sh) * (view.y + 1)) / 2),
    sw,
    sh,
  };
}

/** Novo enquadramento depois de arrastar a prévia `dx`/`dy` pixels (a foto acompanha o dedo). */
export function panBy(
  source: { width: number; height: number },
  aspect: number,
  view: CropView,
  drag: { dx: number; dy: number; previewWidth: number },
): CropView {
  const rect = cropRect(source, aspect, view);
  const scale = rect.sw / drag.previewWidth;
  const spareX = source.width - rect.sw;
  const spareY = source.height - rect.sh;
  const x = spareX > 0 ? clamp(view.x - (2 * drag.dx * scale) / spareX, -1, 1) : view.x;
  const y = spareY > 0 ? clamp(view.y - (2 * drag.dy * scale) / spareY, -1, 1) : view.y;
  return { ...view, x, y };
}

/** Novo enquadramento com o zoom pedido, limitado de 1 a 3. */
export function zoomTo(view: CropView, zoom: number): CropView {
  return { ...view, zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) };
}

/** Tamanho final do recorte: lado maior até 1600 px, sem ampliar foto pequena. */
export function outputSize(rect: CropRect): { width: number; height: number } {
  const scale = Math.min(1, MAX_OUTPUT_PX / Math.max(rect.sw, rect.sh));
  return { width: Math.round(rect.sw * scale), height: Math.round(rect.sh * scale) };
}

export const ZOOM_RANGE = { min: MIN_ZOOM, max: MAX_ZOOM } as const;
