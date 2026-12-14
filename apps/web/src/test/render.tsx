import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, type InitialEntry } from 'react-router';

/** Renderiza uma tela com React Query (sem novas tentativas) e roteador em memória na rota dada. */
export function renderRoute(
  element: ReactElement,
  options: { path?: string; url?: InitialEntry } = {},
): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[options.url ?? '/']}>
        <Routes>
          <Route path={options.path ?? '/'} element={element} />
          <Route path="*" element={<p>outra rota</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
