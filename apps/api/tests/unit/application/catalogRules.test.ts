import { describe, expect, it } from 'vitest';
import { comboIssue } from '../../../src/application/catalogRules.js';

const ACTIVE = [
  { id: 'corte', active: true, comboOf: [] },
  { id: 'barba', active: true, comboOf: [] },
  { id: 'velho', active: false, comboOf: [] },
  { id: 'combo', active: true, comboOf: ['corte', 'barba'] },
];

describe('comboIssue', () => {
  it('serviço simples (sem partes) é válido', () => {
    // Act / Assert
    expect(comboIssue([], ACTIVE)).toBeNull();
  });

  it('combo com 2 serviços ativos e simples é válido', () => {
    // Act / Assert
    expect(comboIssue(['corte', 'barba'], ACTIVE)).toBeNull();
  });

  it.each([
    ['uma parte só', ['corte']],
    ['parte repetida', ['corte', 'corte']],
    ['parte inativa', ['corte', 'velho']],
    ['parte inexistente', ['corte', 'sumiu']],
    ['combo dentro de combo', ['corte', 'combo']],
  ])('recusa %s', (_label, parts) => {
    // Act / Assert
    expect(comboIssue(parts, ACTIVE)).toBe('INVALID_COMBO');
  });

  it('o próprio serviço não pode ser parte dele', () => {
    // Act / Assert
    expect(comboIssue(['corte', 'barba'], ACTIVE, 'corte')).toBe('INVALID_COMBO');
  });
});
