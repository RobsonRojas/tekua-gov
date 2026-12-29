import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ShareNeedButton from './ShareNeedButton';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));

const share = (writeText: () => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(<ShareNeedButton needId="n1" />);
  fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
};

describe('ShareNeedButton', () => {
  it('copia o link da tela do pedido e confirma', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    share(writeText);
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/praca/n1`);
    expect(await screen.findByText('Link copiado')).toBeInTheDocument();
  });

  it('mostra o link para cópia manual quando o navegador não permite copiar', async () => {
    share(vi.fn().mockRejectedValue(new Error('denied')));
    expect(await screen.findByDisplayValue(`${window.location.origin}/praca/n1`)).toBeInTheDocument();
  });
});
