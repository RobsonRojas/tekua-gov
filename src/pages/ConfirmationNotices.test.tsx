import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import RegisterWork from './RegisterWork';
import CreateTask from './CreateTask';
import CreateDemand from './CreateDemand';

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({ select: vi.fn(() => ({ neq: vi.fn(() => ({ order: vi.fn(() => Promise.resolve({ data: [], error: null })) })) })) })),
    rpc: vi.fn(() => Promise.resolve({ data: 'id', error: null })),
  },
}));
vi.mock('../lib/api', () => ({ apiClient: { invoke: vi.fn(() => Promise.resolve({ data: [], error: null })) } }));
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' }, profile: { role: 'member' } }) }));
vi.mock('../utils/activityLogger', () => ({ logActivity: vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_k: string, d?: string) => (typeof d === 'string' ? d : _k), i18n: { language: 'pt' } }),
}));

const wrap = (ui: React.ReactElement) =>
  render(<BrowserRouter><ThemeProvider theme={createTheme()}>{ui}</ThemeProvider></BrowserRouter>);

describe('avisos nos formulários sem confirmação/aprovação', () => {
  it('criação de tarefa não exibe avisos de confirmação nem campo de confirmações', () => {
    wrap(<CreateTask />);
    expect(screen.queryByText(/o solicitante \(ou um administrador\) confirma/)).toBeNull();
    expect(screen.queryByLabelText(/Confirmações Necessárias|work\.minConfirmations/)).toBeNull();
  });

  it('criação de demanda não exibe avisos de confirmação nem campo de confirmações', () => {
    wrap(<CreateDemand />);
    expect(screen.queryByText(/o solicitante \(ou um administrador\) confirma/)).toBeNull();
    expect(screen.queryByLabelText(/Confirmações Necessárias|work\.minConfirmations/)).toBeNull();
  });

  it('registro de trabalho informa conclusão direta e pagamento imediato', () => {
    wrap(<RegisterWork />);
    expect(screen.getByText(/registrado diretamente como concluído/)).toBeInTheDocument();
    expect(screen.queryByText(/Para Validar/)).toBeNull();
  });
});
