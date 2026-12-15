import { and, eq, inArray, lt, sql, type SQL } from 'drizzle-orm';
import { IMAGE_EXTENSION, IMAGE_PATH } from '../../application/imageRefs.js';
import type { ImageStore, StoredImage } from '../../application/ports.js';
import type { Database } from './client.js';
import { businessSettings, galleryPhotos, images, professionals } from './schema.js';

/** Condição "nenhum lugar usa esta imagem": profissional, fotos do site ou galeria. */
function unused(): SQL {
  const path = sql`${IMAGE_PATH} || ${images.id} || ${IMAGE_EXTENSION}`;
  return sql`not exists (select 1 from ${professionals} where ${professionals.photoUrl} = ${path})
    and not exists (select 1 from ${galleryPhotos} where ${galleryPhotos.imageUrl} = ${path})
    and not exists (
      select 1 from ${businessSettings}
      where ${path} in (${businessSettings.heroImageUrl}, ${businessSettings.servicesImageUrl}, ${businessSettings.placeImageUrl})
    )`;
}

/** Apaga, dentro da transação informada, as imagens da lista que nenhum lugar usa; devolve quantas. */
export async function deleteUnusedImages(
  tx: Pick<Database, 'delete'>,
  ids: readonly string[],
): Promise<number> {
  if (ids.length === 0) return 0;
  const removed = await tx
    .delete(images)
    .where(and(inArray(images.id, [...ids]), unused()))
    .returning({ id: images.id });
  return removed.length;
}

/** Imagens do painel no Postgres (bytea). */
export class ImageRepository implements ImageStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Grava a imagem; o mesmo id (mesmo conteúdo) já gravado é ignorado. */
  async save(image: {
    id: string;
    bytes: Uint8Array;
    width: number;
    height: number;
    createdAt: number;
  }): Promise<void> {
    await this.db
      .insert(images)
      .values({ ...image, sizeBytes: image.bytes.byteLength })
      .onConflictDoNothing({ target: images.id });
  }

  /** Bytes e dimensões da imagem, ou `null` se não existe. */
  async find(id: string): Promise<StoredImage | null> {
    const [row] = await this.db
      .select({
        bytes: images.bytes,
        width: images.width,
        height: images.height,
        sizeBytes: images.sizeBytes,
      })
      .from(images)
      .where(eq(images.id, id));
    return row ? { ...row, bytes: new Uint8Array(row.bytes) } : null;
  }

  /** Apaga, entre os ids informados, as imagens que nenhum lugar usa; devolve quantas. */
  async deleteIfUnused(ids: readonly string[]): Promise<number> {
    return deleteUnusedImages(this.db, ids);
  }

  /** Apaga as imagens sem uso enviadas antes do instante informado; devolve quantas. */
  async deleteUnusedOlderThan(before: number): Promise<number> {
    const removed = await this.db
      .delete(images)
      .where(and(lt(images.createdAt, before), unused()))
      .returning({ id: images.id });
    return removed.length;
  }
}
