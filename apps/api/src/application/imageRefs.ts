export const IMAGE_PATH = '/api/public/images/';
export const IMAGE_EXTENSION = '.webp';
const IMAGE_URL_PATTERN = /^\/api\/public\/images\/([0-9a-f]{64})\.webp$/;

/** Caminho público de uma imagem enviada, no mesmo endereço do site. */
export function imageUrl(id: string): string {
  return `${IMAGE_PATH}${id}${IMAGE_EXTENSION}`;
}

/** Id da imagem enviada a partir do caminho salvo; `null` para caminhos que não são do painel (ex.: /demo/...). */
export function imageIdOf(url: string | null): string | null {
  return url?.match(IMAGE_URL_PATTERN)?.[1] ?? null;
}
