import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MeetingTranscriptDialog from './MeetingTranscriptDialog';
import { matchMember, openTitles, toReviewDrafts } from './meetingDrafts';
import { apiClient } from '../../lib/api';
import { extractMeetingActivities } from '../../lib/gemini';

vi.mock('../../lib/api', () => ({ apiClient: { invoke: vi.fn() } }));
vi.mock('../../lib/gemini', () => ({ extractMeetingActivities: vi.fn() }));
vi.mock('../../context/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, profile: { role: 'admin', roles: ['admin'] } }),
}));
vi.mock('react-i18next', () => {
  const t = (key: string, fallback?: string) => fallback ?? key;
  return { useTranslation: () => ({ t }) };
});

const members = [{ id: 'u1', full_name: 'Maria Souza' }, { id: 'u2', full_name: 'João Lima' }, { id: 'u3', full_name: 'João Reis' }];
const draft = (title: string, rewardAmount: number | null = 10) => ({
  type: 'task' as const, title, description: 'x', excerpt: '', assignees: [], rewardAmount,
});

describe('meetingDrafts', () => {
  it('só sugere quando o nome corresponde a exatamente um membro', () => {
    expect(matchMember('maria', members)?.id).toBe('u1');
    expect(matchMember('João', members)).toBeNull();
    expect(matchMember('Joao Lima', members)?.id).toBe('u2');
    expect(matchMember('Pedro', members)).toBeNull();
  });

  it('desmarca duplicata de atividade não concluída', () => {
    const existing = openTitles([
      { title: { pt: 'Limpar a Horta' }, status: 'open' },
      { title: { pt: 'Pintar' }, status: 'completed' },
    ]);
    const result = toReviewDrafts([draft('limpar a horta'), draft('Pintar')], members, existing, true);
    expect(result.map((d) => d.selected)).toEqual([false, true]);
  });
});

describe('MeetingTranscriptDialog', () => {
  const onCreated = vi.fn();
  const createCalls = () => vi.mocked(apiClient.invoke).mock.calls.filter((c) => c[1] === 'createActivity');
  let failB = true;

  beforeEach(() => {
    vi.clearAllMocks();
    failB = true;
    vi.mocked(extractMeetingActivities).mockResolvedValue([draft('A'), draft('B'), draft('Sem valor', null)]);
    vi.mocked(apiClient.invoke).mockImplementation((async (_d: string, action: string, params: { title?: string }) => {
      if (action !== 'createActivity') return { data: [], error: null };
      if (params.title === 'B' && failB) return { data: null, error: 'INSUFFICIENT_AVAILABLE_BALANCE: available=5, required=10' };
      return { data: { id: `id-${params.title}` }, error: null };
    }) as never);
    render(<MeetingTranscriptDialog onClose={vi.fn()} onCreated={onCreated} />);
  });

  const analyze = async () => {
    fireEvent.change(screen.getByRole('textbox', { name: 'Transcrição' }), { target: { value: 'reunião' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Analisar' }));
    await screen.findByRole('button', { name: /Criar selecionados/ });
  };

  it('exige ciência do aviso antes de analisar', () => {
    fireEvent.change(screen.getByRole('textbox', { name: 'Transcrição' }), { target: { value: 'reunião' } });
    expect(screen.getByRole('button', { name: 'Analisar' })).toBeDisabled();
  });

  it('não cria nada sem confirmação, trata falha parcial e não recria', async () => {
    await analyze();
    expect(createCalls()).toHaveLength(0);
    expect(screen.getByText('Incompleto')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Criar selecionados (2)' }));
    expect(await screen.findByText(/Saldo do beneficiário insuficiente/)).toBeInTheDocument();
    expect(createCalls()).toHaveLength(2);
    expect(onCreated).toHaveBeenCalledTimes(1);

    failB = false;
    fireEvent.click(screen.getByRole('button', { name: 'Criar selecionados (1)' }));
    await waitFor(() => expect(createCalls()).toHaveLength(3));
    expect(createCalls().map((c) => (c[2] as { title: string }).title)).toEqual(['A', 'B', 'B']);
  });
});
