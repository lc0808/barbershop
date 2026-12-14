import { describe, expect, it } from 'vitest';
import { SlotService } from '../../../src/application/SlotService.js';
import { ANA, BEARD, BRUNO, CUT, at, scenario } from '../../support/scenario.js';

/** Monta o serviço sobre o cenário padrão. */
function setup() {
  const ctx = scenario();
  return { ...ctx, slots: new SlotService(ctx.schedule, ctx.clock) };
}

describe('SlotService', () => {
  it('lista os horários de um profissional considerando expediente e agendamentos do dia', async () => {
    // Arrange
    const { slots, schedule } = setup();
    schedule.busy.push({ professionalId: ANA, start: at('2026-12-15T12:30Z'), end: at('2026-12-15T13:00Z') });

    // Act
    const result = await slots.list({ date: '2026-12-15', serviceIds: [CUT], professionalId: ANA });

    // Assert
    expect(result).toEqual([{ startsAt: at('2026-12-15T12:00Z'), professionalIds: [ANA] }]);
  });

  it('soma a duração de vários serviços', async () => {
    // Arrange
    const { slots } = setup();

    // Act
    const result = await slots.list({ date: '2026-12-15', serviceIds: [CUT, BEARD], professionalId: ANA });

    // Assert
    expect(result.map((slot) => slot.startsAt)).toEqual([at('2026-12-15T12:00Z'), at('2026-12-15T12:15Z')]);
  });

  it('com "qualquer", une os horários e indica quem está livre em cada um', async () => {
    // Arrange
    const { slots, schedule } = setup();
    schedule.busy.push({ professionalId: ANA, start: at('2026-12-15T12:00Z'), end: at('2026-12-15T12:30Z') });

    // Act
    const result = await slots.list({ date: '2026-12-15', serviceIds: [CUT], professionalId: 'any' });

    // Assert
    expect(result).toEqual([
      { startsAt: at('2026-12-15T12:00Z'), professionalIds: [BRUNO] },
      { startsAt: at('2026-12-15T12:15Z'), professionalIds: [BRUNO] },
      { startsAt: at('2026-12-15T12:30Z'), professionalIds: [ANA, BRUNO] },
    ]);
  });

  it('com "qualquer", considera só quem faz todos os serviços', async () => {
    // Arrange
    const { slots } = setup();

    // Act
    const result = await slots.list({ date: '2026-12-15', serviceIds: [CUT, BEARD], professionalId: 'any' });

    // Assert
    expect(result.every((slot) => slot.professionalIds.length === 1 && slot.professionalIds[0] === ANA)).toBe(
      true,
    );
  });

  it.each([
    ['SERVICE_NOT_FOUND', { serviceIds: ['c0000000-0000-4000-8000-000000000099'], professionalId: ANA }],
    ['PROFESSIONAL_NOT_FOUND', { serviceIds: [CUT], professionalId: 'a0000000-0000-4000-8000-000000000099' }],
    ['SERVICE_NOT_OFFERED', { serviceIds: [BEARD], professionalId: BRUNO }],
  ])('recusa com %s', async (code, input) => {
    // Arrange
    const { slots } = setup();

    // Act / Assert
    await expect(slots.list({ date: '2026-12-15', ...input })).rejects.toMatchObject({ code });
  });
});
