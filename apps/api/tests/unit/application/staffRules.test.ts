import { describe, expect, it } from 'vitest';
import {
  PASSWORD_ALPHABET,
  deactivationIssue,
  temporaryPassword,
} from '../../../src/application/staffRules.js';

describe('temporaryPassword', () => {
  it('tem 16 caracteres do alfabeto sem ambíguos, sorteados pela fonte informada', () => {
    // Arrange
    const picks: number[] = [];
    const pick = (max: number) => {
      picks.push(max);
      return picks.length % max;
    };

    // Act
    const password = temporaryPassword(pick);

    // Assert
    expect(password).toHaveLength(16);
    expect(picks.every((max) => max === PASSWORD_ALPHABET.length)).toBe(true);
    expect(password).toBe(PASSWORD_ALPHABET.slice(1, 17));
  });

  it('o alfabeto não tem caracteres que se confundem', () => {
    // Act / Assert
    for (const ambiguous of ['0', 'O', 'o', '1', 'l', 'I'])
      expect(PASSWORD_ALPHABET).not.toContain(ambiguous);
  });
});

describe('deactivationIssue', () => {
  const me = { id: 'eu', role: 'admin' as const, active: true };
  const partner = { id: 'outro', role: 'admin' as const, active: true };
  const ana = { id: 'ana', role: 'professional' as const, active: true };
  const staff = [me, partner, ana];

  it('desativar profissional ou outro admin (sobrando um) é permitido', () => {
    // Act / Assert
    expect(deactivationIssue(staff, 'eu', 'ana')).toBeNull();
    expect(deactivationIssue(staff, 'eu', 'outro')).toBeNull();
  });

  it('desativar a si mesmo é LAST_ADMIN', () => {
    // Act / Assert
    expect(deactivationIssue(staff, 'eu', 'eu')).toBe('LAST_ADMIN');
  });

  it('desativar o último admin ativo é LAST_ADMIN', () => {
    // Arrange
    const alone = [me, { ...partner, active: false }, ana];

    // Act / Assert
    expect(deactivationIssue(alone, 'ana', 'eu')).toBe('LAST_ADMIN');
  });
});
