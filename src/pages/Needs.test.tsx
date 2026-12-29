import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Needs from './Needs';

const need = {
  id: 'n1', title: 'Telhado', description: 'Consertar', status: 'open', accepts_gift: true,
  surreal_amount: null, brl_amount: null, dual_brl_amount: null, dual_surreal_amount: null,
  author: { id: 'a', full_name: 'Ana' },
};

vi.mock('../lib/api', () => ({
  apiClient: { invoke: vi.fn(async () => ({ data: [need], error: null })) },
}));
vi.mock('react-i18next', () => {
  const t = (key: string, fallback?: string) => fallback ?? key;
  return { useTranslation: () => ({ t }) };
});

describe('Needs: card do pedido', () => {
  it('oferece compartilhar e abre o pedido na tela própria', async () => {
    render(
      <MemoryRouter initialEntries={['/praca']}>
        <Routes>
          <Route path="/praca" element={<Needs />} />
          <Route path="/praca/:id" element={<p>tela do pedido</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('button', { name: 'Compartilhar' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Visualizar' }));
    expect(screen.getByText('tela do pedido')).toBeInTheDocument();
  });
});
