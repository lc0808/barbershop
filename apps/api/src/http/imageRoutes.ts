import type { FastifyInstance, FastifyRequest } from 'fastify';
import { DomainError } from '../application/errors.js';
import type { ImageService, UploadedImage } from '../application/ImageService.js';
import type { Actor } from '../application/ports.js';
import { sendError } from './errors.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const FILE_PATTERN = /^([0-9a-f]{64})\.webp$/;

/**
 * Lê o arquivo do campo `file` inteiro na memória (até 10 MB).
 *
 * @throws DomainError com VALIDATION_ERROR (sem arquivo) ou FILE_TOO_LARGE
 */
async function readFile(request: FastifyRequest): Promise<Uint8Array> {
  const part = await request
    .file({ limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } })
    .catch(() => undefined);
  if (part?.fieldname !== 'file') throw new DomainError('VALIDATION_ERROR');
  const bytes = await part.toBuffer().catch((error: unknown) => {
    const tooLarge = error instanceof Error && 'code' in error && error.code === 'FST_REQ_FILE_TOO_LARGE';
    throw new DomainError(tooLarge ? 'FILE_TOO_LARGE' : 'VALIDATION_ERROR');
  });
  return new Uint8Array(bytes);
}

/** Rotas de imagens: envio pelo painel (só admin, com limite por sessão) e entrega pública com cache imutável. */
export function registerImageRoutes(
  app: FastifyInstance,
  deps: {
    actorOf: (request: FastifyRequest) => Promise<Actor>;
    images: ImageService;
    uploadRateLimit: { max: number; timeWindowMs: number };
  },
): void {
  app.post(
    '/admin/images',
    {
      config: {
        rateLimit: {
          max: deps.uploadRateLimit.max,
          timeWindow: deps.uploadRateLimit.timeWindowMs,
          keyGenerator: (request) => request.cookies.sid ?? request.ip,
        },
      },
    },
    async (request, reply): Promise<{ image: UploadedImage }> => {
      const actor = await deps.actorOf(request);
      deps.images.assertAdmin(actor);
      const bytes = await readFile(request);
      void reply.status(201);
      return { image: await deps.images.upload(actor, bytes) };
    },
  );

  app.get('/public/images/:file', async (request, reply) => {
    const { file } = request.params as { file: string };
    const id = FILE_PATTERN.exec(file)?.[1];
    const image = id ? await deps.images.find(id) : null;
    if (!image) return sendError(reply, 'NOT_FOUND');
    return reply
      .header('content-type', 'image/webp')
      .header('cache-control', IMMUTABLE)
      .send(Buffer.from(image.bytes));
  });
}
