import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NeedDetail from './NeedDetail';
import { apiClient } from '../lib/api';
import type { Need } from '../components/needs/needsConfig';

vi.mock('../lib/api', () => ({ apiClient: { invoke: vi.fn() } }));

const auth = vi.hoisted(() => ({ userId: 'author' }));
vi.mock('../context/useAuth', () => ({
  useAuth: () => ({ user: { id: auth.userId }, profile: { role: 'member', roles: [] } }),
}));

vi.mock('react-i18next', () => {
  const t = (key: string, fallback?: string) => fallback ?? key;
  return { useTranslation: () => ({ t, i18n: { language: 'pt' } }) };
});

const base: Need = {
  id: 'n1', author_id: 'author', provider_id: 'helper', title: 'Telhado', description: 'Consertar',
  accepts_gift: true, surreal_amount: 50, brl_amount: 40, dual_brl_amount: 80, dual_surreal_amount: 30,
  chosen_door: 'gift', status: 'in_progress', created_at: '2026-12-29T12:00:00Z',
  author: { id: 'author', full_name: 'Ana' }, provider: { id: 'helper', full_name: 'Bia' },
};

const show = (need: Partial<Need>, userId = 'author') => {
  auth.userId = userId;
  vi.mocked(apiClient.invoke).mockImplementation((async (_domain: string, action: string) =>
    action === 'get'
      ? { data: { need: { ...base, ...need }, offers: [] }, error: null }
      : { data: {}, error: null }) as never);
  render(
    <MemoryRouter initialEntries={['/praca/n1']}>
      <Routes><Route path="/praca/:id" element={<NeedDetail />} /></Routes>
    </MemoryRouter>,
  );
};

const confirmButton = () => screen.findByRole('button', { name: 'Confirmar atendimento' });
const sent = (action: string, params: object) =>
  waitFor(() => expect(apiClient.invoke).toHaveBeenCalledWith('api-needs', action, params));

describe('NeedDetail: liquidação por porta', () => {
  beforeEach(() => vi.clearAllMocks());

  it('Dádiva avisa sobre o registro público e confirma sem declarar pagamento', async () => {
    show({ chosen_door: 'gift' });
    expect(await screen.findByText(/não pode ser apagado/)).toBeInTheDocument();
    fireEvent.click(await confirmButton());
    await sent('confirm', { needId: 'n1', brlPaid: false, message: '' });
  });

  it('Surreal confirma direto', async () => {
    show({ chosen_door: 'surreal' });
    expect(await confirmButton()).toBeEnabled();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it.each([['brl' as const, '40,00'], ['dual' as const, '80,00']])(
    '%s só confirma depois de declarar o pagamento em Reais',
    async (door, amount) => {
      show({ chosen_door: door });
      expect(await confirmButton()).toBeDisabled();
      fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(amount) }));
      fireEvent.click(await confirmButton());
      await sent('confirm', { needId: 'n1', brlPaid: true, message: '' });
    },
  );

  it('quem atende confirma o recebimento, e no Preço Duplo não há cancelamento', async () => {
    show({ chosen_door: 'dual', status: 'awaiting_receipt' }, 'helper');
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar recebimento' }));
    await sent('confirmReceipt', { needId: 'n1' });
    expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument();
  });

  it('o autor não cancela um pedido em atendimento', async () => {
    show({});
    await confirmButton();
    expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument();
  });
});
