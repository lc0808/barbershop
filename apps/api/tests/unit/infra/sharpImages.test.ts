import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../src/application/errors.js';
import { SharpImageProcessor } from '../../../src/infra/sharpImages.js';

const processor = new SharpImageProcessor();

/** Foto de teste gerada na hora, no formato pedido. */
async function photo(
  width: number,
  height: number,
  format: 'jpeg' | 'png' | 'webp' | 'avif' = 'jpeg',
): Promise<Uint8Array> {
  const image = sharp({ create: { width, height, channels: 3, background: { r: 180, g: 90, b: 40 } } });
  return new Uint8Array(await image.toFormat(format).toBuffer());
}

/** Código do DomainError lançado pela promessa. */
async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'sem erro';
  } catch (error) {
    return error instanceof DomainError ? error.code : 'outro erro';
  }
}

describe('SharpImageProcessor', () => {
  it.each(['jpeg', 'png', 'webp', 'avif'] as const)(
    'converte %s em WebP mantendo o tamanho quando cabe',
    async (format) => {
      // Act
      const result = await processor.process(await photo(800, 600, format));

      // Assert
      expect(result).toMatchObject({ width: 800, height: 600 });
      expect((await sharp(result.bytes).metadata()).format).toBe('webp');
    },
  );

  it('reduz para no máximo 1600 px no lado maior, mantendo a proporção', async () => {
    // Act
    const result = await processor.process(await photo(4000, 3000));

    // Assert
    expect(result).toMatchObject({ width: 1600, height: 1200 });
  });

  it('remove os metadados, inclusive localização GPS', async () => {
    // Arrange
    const withGps = new Uint8Array(
      await sharp(await photo(800, 600))
        .withExif({ IFD0: { Make: 'Celular' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '23/1 33/1 0/1' } })
        .jpeg()
        .toBuffer(),
    );
    expect((await sharp(withGps).metadata()).exif).toBeDefined();

    // Act
    const result = await processor.process(withGps);

    // Assert
    const metadata = await sharp(result.bytes).metadata();
    expect(metadata.exif).toBeUndefined();
    expect(metadata.xmp).toBeUndefined();
  });

  it('aplica a rotação da câmera antes de tirar os metadados', async () => {
    // Arrange
    const rotated = new Uint8Array(
      await sharp(await photo(800, 600))
        .withMetadata({ orientation: 6 })
        .jpeg()
        .toBuffer(),
    );

    // Act
    const result = await processor.process(rotated);

    // Assert
    expect(result).toMatchObject({ width: 600, height: 800 });
  });

  it('o mesmo arquivo gera sempre os mesmos bytes (para o hash não mudar)', async () => {
    // Arrange
    const input = await photo(900, 700);

    // Act
    const [first, second] = await Promise.all([processor.process(input), processor.process(input)]);

    // Assert
    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true);
  });

  it('arquivo que não é imagem é UNSUPPORTED_IMAGE', async () => {
    // Act / Assert
    expect(await codeOf(processor.process(new TextEncoder().encode('<script>alert(1)</script>')))).toBe(
      'UNSUPPORTED_IMAGE',
    );
  });

  it('formato fora da lista (GIF) é UNSUPPORTED_IMAGE', async () => {
    // Arrange
    const gif = new Uint8Array(
      await sharp(await photo(300, 300))
        .gif()
        .toBuffer(),
    );

    // Act / Assert
    expect(await codeOf(processor.process(gif))).toBe('UNSUPPORTED_IMAGE');
  });

  it('imagem menor que 200 px é VALIDATION_ERROR', async () => {
    // Act / Assert
    expect(await codeOf(processor.process(await photo(199, 600)))).toBe('VALIDATION_ERROR');
  });
});
