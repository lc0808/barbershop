import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServerWatch, SERVER_IDLE_MS, WAKING_AFTER_MS } from './serverWatch';

/** Resposta controlada pelo teste, como uma API que ainda está ligando. */
function pendingCall() {
  let answer!: () => void;
  let fail!: (error: Error) => void;
  const call = new Promise<void>((resolve, reject) => {
    answer = resolve;
    fail = reject;
  });
  return { call, answer, fail };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createServerWatch', () => {
  it('avisa só depois do prazo sem resposta e some quando a API responde', async () => {
    // Arrange
    const watch = createServerWatch();
    const { call, answer } = pendingCall();

    // Act
    const tracked = watch.track(call);
    vi.advanceTimersByTime(WAKING_AFTER_MS - 1);
    const before = watch.isWaking();
    vi.advanceTimersByTime(1);
    const during = watch.isWaking();
    answer();
    await tracked;

    // Assert
    expect([before, during, watch.isWaking()]).toEqual([false, true, false]);
  });

  it('não avisa por lentidão se a API respondeu há pouco', async () => {
    // Arrange
    const watch = createServerWatch();
    await watch.track(Promise.resolve());

    // Act
    void watch.track(pendingCall().call);
    vi.advanceTimersByTime(WAKING_AFTER_MS * 2);

    // Assert
    expect(watch.isWaking()).toBe(false);
  });

  it('volta a avisar quando a aba fica parada tempo suficiente para a API dormir', async () => {
    // Arrange
    const watch = createServerWatch();
    await watch.track(Promise.resolve());
    vi.advanceTimersByTime(SERVER_IDLE_MS);

    // Act
    void watch.track(pendingCall().call);
    vi.advanceTimersByTime(WAKING_AFTER_MS);

    // Assert
    expect(watch.isWaking()).toBe(true);
  });

  it('tira o aviso e repassa o erro quando todas as chamadas falham', async () => {
    // Arrange
    const watch = createServerWatch();
    const { call, fail } = pendingCall();
    const tracked = watch.track(call);
    vi.advanceTimersByTime(WAKING_AFTER_MS);

    // Act
    fail(new Error('sem rede'));

    // Assert
    await expect(tracked).rejects.toThrow('sem rede');
    expect(watch.isWaking()).toBe(false);
  });
});
