import { describe, expect, it } from 'vitest';
import { cropRect, outputSize, panBy, zoomTo } from './imageCrop';

const LANDSCAPE = { width: 4000, height: 3000 };
const CENTER = { zoom: 1, x: 0, y: 0 };

describe('cropRect', () => {
  it('quadrado no centro de uma foto deitada usa toda a altura', () => {
    // Act / Assert
    expect(cropRect(LANDSCAPE, 1, CENTER)).toEqual({ sx: 500, sy: 0, sw: 3000, sh: 3000 });
  });

  it('16:9 numa foto deitada usa toda a largura', () => {
    // Act / Assert
    expect(cropRect(LANDSCAPE, 16 / 9, CENTER)).toEqual({ sx: 0, sy: 375, sw: 4000, sh: 2250 });
  });

  it('zoom 2 corta pela metade e o deslocamento vai até a borda', () => {
    // Act / Assert
    expect(cropRect(LANDSCAPE, 1, { zoom: 2, x: -1, y: 1 })).toEqual({ sx: 0, sy: 1500, sw: 1500, sh: 1500 });
  });
});

describe('panBy e zoomTo', () => {
  it('arrastar para a direita mostra mais da esquerda e para na borda', () => {
    // Act
    const moved = panBy(LANDSCAPE, 1, CENTER, { dx: 50, dy: 0, previewWidth: 300 });
    const far = panBy(LANDSCAPE, 1, CENTER, { dx: 5000, dy: 0, previewWidth: 300 });

    // Assert
    expect(moved.x).toBeCloseTo(-1);
    expect(far.x).toBe(-1);
    expect(far.y).toBe(0);
  });

  it('sem sobra na direção, não move', () => {
    // Act / Assert
    expect(panBy(LANDSCAPE, 1, CENTER, { dx: 0, dy: 80, previewWidth: 300 }).y).toBe(0);
  });

  it('zoom fica entre 1 e 3', () => {
    // Act / Assert
    expect(zoomTo(CENTER, 5).zoom).toBe(3);
    expect(zoomTo(CENTER, 0.5).zoom).toBe(1);
  });
});

describe('outputSize', () => {
  it('reduz o lado maior para 1600 e não amplia foto pequena', () => {
    // Act / Assert
    expect(outputSize({ sx: 0, sy: 0, sw: 3000, sh: 2250 })).toEqual({ width: 1600, height: 1200 });
    expect(outputSize({ sx: 0, sy: 0, sw: 800, sh: 600 })).toEqual({ width: 800, height: 600 });
  });
});
