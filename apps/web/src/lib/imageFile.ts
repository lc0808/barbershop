import type { CropRect } from './imageCrop';
import { outputSize } from './imageCrop';

const JPEG_QUALITY = 0.9;

export interface LoadedImage {
  width: number;
  height: number;
  url: string;
  source: ImageBitmap;
}

/** Abre a foto escolhida já girada conforme a câmera, com um endereço local para a prévia. */
export async function loadImage(file: File): Promise<LoadedImage> {
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  return { width: source.width, height: source.height, url: URL.createObjectURL(file), source };
}

/** Libera a memória da foto aberta. */
export function releaseImage(image: LoadedImage): void {
  image.source.close();
  URL.revokeObjectURL(image.url);
}

/**
 * Desenha o recorte em até 1600 px (opcionalmente em preto e branco) e devolve um JPEG leve para enviar.
 *
 * @throws Error se o navegador não conseguir gerar a imagem
 */
export async function renderCrop(
  source: ImageBitmap,
  rect: CropRect,
  options: { grayscale: boolean },
): Promise<Blob> {
  const size = outputSize(rect);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponível');
  context.filter = options.grayscale ? 'grayscale(1)' : 'none';
  context.drawImage(source, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, size.width, size.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Imagem não gerada'))),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}
