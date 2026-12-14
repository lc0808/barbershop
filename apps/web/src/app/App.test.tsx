import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('mostra o título da página inicial', () => {
    // Act
    render(<App />);

    // Assert
    expect(screen.getByRole('heading', { name: 'Agendamento online' })).toBeInTheDocument();
  });
});
