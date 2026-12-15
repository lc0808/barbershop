import { describe, expect, it } from 'vitest';
import { imageIdOf, imageUrl } from '../../../src/application/imageRefs.js';

const ID = 'ab'.repeat(32);

describe('imageUrl e imageIdOf', () => {
  it('monta o caminho público pelo mesmo endereço do site e lê o id de volta', () => {
    // Act / Assert
    expect(imageUrl(ID)).toBe(`/api/public/images/${ID}.webp`);
    expect(imageIdOf(imageUrl(ID))).toBe(ID);
  });

  it('caminhos que não são do painel não têm id', () => {
    // Act / Assert
    expect(imageIdOf('/demo/rafael.jpg')).toBeNull();
    expect(imageIdOf(null)).toBeNull();
    expect(imageIdOf('/api/public/images/curto.webp')).toBeNull();
  });
});
