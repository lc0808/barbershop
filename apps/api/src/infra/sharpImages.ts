import sharp from 'sharp';
import { DomainError } from '../application/errors.js';
import type { ImageProcessor } from '../application/ports.js';

const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'heif']);
const ACCEPTED_HEIF_COMPRESSION = 'av1';
const MAX_DIMENSION_PX = 1600;
const MIN_DIMENSION_PX = 200;
const WEBP_QUALITY = 80;
const MAX_INPUT_PIXELS = 50_000_000;

/** Processamento com sharp: confere o formato pelo conteúdo, gira conforme a câmera, reduz e recodifica em WebP. */
export class SharpImageProcessor implements ImageProcessor {
  /**
   * Converte a foto em WebP de até 1600 px, sem nenhum metadado (EXIF, GPS, XMP).
   *
   * @throws DomainError com UNSUPPORTED_IMAGE (não é JPEG, PNG, WebP ou AVIF) ou VALIDATION_ERROR (menor que 200 px)
   */
  async process(input: Uint8Array): Promise<{ bytes: Uint8Array; width: number; height: number }> {
    const metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .metadata()
      .catch(() => {
        throw new DomainError('UNSUPPORTED_IMAGE');
      });
    const avif = metadata.format === 'heif' && metadata.compression === ACCEPTED_HEIF_COMPRESSION;
    if (!metadata.format || !ACCEPTED_FORMATS.has(metadata.format) || (metadata.format === 'heif' && !avif))
      throw new DomainError('UNSUPPORTED_IMAGE');
    const quarterTurn = (metadata.orientation ?? 1) >= 5;
    const width = (quarterTurn ? metadata.height : metadata.width) ?? 0;
    const height = (quarterTurn ? metadata.width : metadata.height) ?? 0;
    if (Math.min(width, height) < MIN_DIMENSION_PX) throw new DomainError('VALIDATION_ERROR');
    const { data, info } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize(MAX_DIMENSION_PX, MAX_DIMENSION_PX, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer({ resolveWithObject: true })
      .catch(() => {
        throw new DomainError('UNSUPPORTED_IMAGE');
      });
    return { bytes: new Uint8Array(data), width: info.width, height: info.height };
  }
}
