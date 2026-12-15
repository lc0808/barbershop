import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { booking } from '../../test/admin';
import { RAFAEL } from '../../test/server';
import { BookingBlock } from './BookingBlock';

describe('BookingBlock compacto', () => {
  it('informa o status também em texto, não só pela cor', () => {
    // Act
    render(
      <BookingBlock
        compact
        booking={booking('b1', RAFAEL, '2026-12-15T12:00:00.000Z', '2026-12-15T12:20:00.000Z', {
          status: 'completed',
        })}
        timeZone="America/Sao_Paulo"
        onSelect={() => undefined}
      />,
    );

    // Assert
    expect(screen.getByRole('button')).toHaveAccessibleName(/Concluído/);
  });
});
