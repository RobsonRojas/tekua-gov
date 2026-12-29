import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ActivityCard from './ActivityCard';

vi.mock('../lib/api', () => ({ apiClient: { invoke: vi.fn() } }));
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, profile: { role: 'member', roles: [] } }) }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key, i18n: { language: 'pt' } }),
}));

const show = (origin: string | null) =>
  render(
    <MemoryRouter>
      <ActivityCard
        activity={{ id: 'a1', title: { pt: 'Limpar' }, description: { pt: 'x' }, status: 'open', reward_amount: 10, origin }}
        onRefresh={vi.fn()}
      />
    </MemoryRouter>,
  );

describe('ActivityCard: origem', () => {
  it('marca a atividade criada a partir de reunião', () => {
    show('meeting');
    expect(screen.getByText('Da reunião')).toBeInTheDocument();
  });

  it('não marca as demais', () => {
    show(null);
    expect(screen.queryByText('Da reunião')).not.toBeInTheDocument();
  });
});
