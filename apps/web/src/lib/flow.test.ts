import { describe, expect, it } from 'vitest';
import { flowSearch, missingStep, parseFlow, type FlowState, type FlowStep } from './flow';

describe('estado do fluxo na URL', () => {
  it('lê e escreve o estado com chaves em português', () => {
    // Arrange
    const state = {
      serviceIds: ['a', 'b'],
      professionalId: 'any',
      date: '2026-12-15',
      startsAt: '2026-12-15T12:00:00.000Z',
    };

    // Act
    const search = flowSearch(state);

    // Assert
    expect(search).toBe('?servicos=a%2Cb&profissional=any&data=2026-12-15&hora=2026-12-15T12%3A00%3A00.000Z');
    expect(parseFlow(new URLSearchParams(search))).toEqual(state);
  });

  it('ignora valores vazios ou inválidos', () => {
    // Act
    const state = parseFlow(new URLSearchParams('?servicos=,a,&data=15-12-2026&hora=amanha'));

    // Assert
    expect(state).toEqual({ serviceIds: ['a'] });
  });

  it.each([
    ['dados', { serviceIds: [] }, 'servicos'],
    ['dados', { serviceIds: ['a'] }, 'profissional'],
    ['dados', { serviceIds: ['a'], professionalId: 'any' }, 'horario'],
    ['horario', { serviceIds: ['a'], professionalId: 'any' }, null],
    [
      'dados',
      { serviceIds: ['a'], professionalId: 'any', date: '2026-12-15', startsAt: '2026-12-15T12:00:00.000Z' },
      null,
    ],
  ] satisfies [FlowStep, FlowState, FlowStep | null][])(
    'no passo %s com %j, falta %s',
    (step, state, expected) => {
      // Act / Assert
      expect(missingStep(step, state)).toBe(expected);
    },
  );
});
