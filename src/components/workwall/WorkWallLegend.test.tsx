import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import WorkWallLegend from './WorkWallLegend';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));

describe('WorkWallLegend', () => {
  it('explica as cores das colunas e das marcações dos cartões', () => {
    render(<WorkWallLegend columns={[{ id: 'open', title: 'Abertas', color: '#3b82f6' }]} />);
    const legend = screen.getByRole('list', { name: 'Legenda de cores' });
    ['Abertas', 'Criada a partir de reunião', 'Urgente', 'Importante'].forEach((label) =>
      expect(legend).toHaveTextContent(label));
  });
});
