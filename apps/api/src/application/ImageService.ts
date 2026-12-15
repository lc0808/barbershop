import { createHash } from 'node:crypto';
import { DomainError } from './errors.js';
import { imageUrl } from './imageRefs.js';
import type { Actor, AppLogger, Clock, ImageProcessor, ImageStore, StoredImage } from './ports.js';

const STALE_AFTER_MS = 24 * 3_600_000;
const IMAGE_ID_PATTERN = /^[0-9a-f]{64}$/;

export interface UploadedImage {
  id: string;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
}

/** Envio de fotos pelo painel e entrega pública. */
export class ImageService {
  /** Recebe o armazenamento, o processamento, o relógio e o logger. */
  constructor(
    private readonly store: ImageStore,
    private readonly processor: ImageProcessor,
    private readonly clock: Clock,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Só o admin envia fotos (a rota chama antes de ler o arquivo).
   *
   * @throws DomainError com FORBIDDEN
   */
  assertAdmin(actor: Actor): void {
    if (actor.role === 'admin') return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }

  /**
   * Processa a foto (WebP sem metadados), grava com o hash do conteúdo como id e apaga as sem uso com mais de 24 h.
   *
   * @throws DomainError com FORBIDDEN, UNSUPPORTED_IMAGE ou VALIDATION_ERROR
   */
  async upload(actor: Actor, input: Uint8Array): Promise<UploadedImage> {
    this.assertAdmin(actor);
    const processed = await this.processor.process(input);
    const id = createHash('sha256').update(processed.bytes).digest('hex');
    const now = this.clock.now();
    await this.store.save({ id, ...processed, createdAt: now });
    const removed = await this.store.deleteUnusedOlderThan(now - STALE_AFTER_MS);
    const sizeBytes = processed.bytes.byteLength;
    this.logger.info(
      { imageId: id, sizeBytes, width: processed.width, height: processed.height },
      'Imagem enviada',
    );
    if (removed > 0) this.logger.info({ count: removed }, 'Imagens órfãs apagadas');
    return { id, url: imageUrl(id), width: processed.width, height: processed.height, sizeBytes };
  }

  /** Imagem pelo id, ou `null` se o id é inválido ou não existe. */
  async find(id: string): Promise<StoredImage | null> {
    return IMAGE_ID_PATTERN.test(id) ? this.store.find(id) : null;
  }
}
