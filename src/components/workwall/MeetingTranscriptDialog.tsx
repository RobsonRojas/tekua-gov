import React, { useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../../lib/api';
import { extractMeetingActivities } from '../../lib/gemini';
import { useAuth } from '../../context/useAuth';
import { parseReservationError } from '../../hooks/useBeneficiaryBalance';
import {
  ACCEPTED_FILES, MAX_TRANSCRIPT, isComplete, openTitles, readyToCreate, toReviewDrafts,
  type Member, type ReviewDraft,
} from './meetingDrafts';

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

/**
 * Transcrição de reunião → rascunhos → criação confirmada pelo membro.
 * Montado somente enquanto aberto: fechar descarta a transcrição e os rascunhos.
 */
const MeetingTranscriptDialog: React.FC<Props> = ({ onClose, onCreated }) => {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const [transcript, setTranscript] = useState('');
  const [aware, setAware] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [drafts, setDrafts] = useState<ReviewDraft[] | null>(null);

  const hasRole = (role: 'admin' | 'transversal_council') => profile?.role === role || !!profile?.roles?.includes(role);
  // Mesma regra dos formulários: só administradores e conselho atribuem pessoas.
  const canAssign = hasRole('admin') || hasRole('transversal_council');
  const beneficiaries = canAssign ? members : members.filter((m) => m.id === user?.id);
  const tooLong = transcript.length > MAX_TRANSCRIPT;

  const errorText = (message: string): string => {
    const balance = parseReservationError(message);
    if (balance) {
      return `${t('meetingTranscript.errors.balance', 'Saldo do beneficiário insuficiente. Disponível:')} ${balance.available}`;
    }
    const known: Record<string, string> = {
      MEETING_EMPTY: t('meetingTranscript.errors.empty', 'Cole ou envie uma transcrição.'),
      MEETING_TOO_LONG: t('meetingTranscript.errors.tooLong', 'A transcrição passa de 100.000 caracteres.'),
      MEETING_RATE_LIMIT: t('meetingTranscript.errors.rateLimit', 'Limite de análises atingido. Aguarde alguns minutos.'),
      MEETING_AI_UNAVAILABLE: t('meetingTranscript.errors.ai', 'A IA não conseguiu analisar agora. Tente novamente.'),
      Forbidden: t('meetingTranscript.errors.forbidden', 'Você não pode indicar outro membro como beneficiário.'),
    };
    const code = Object.keys(known).find((key) => message.includes(key));
    return code ? known[code] : message;
  };

  const readFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ACCEPTED_FILES.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      setError(`${t('meetingTranscript.errors.file', 'Formato não suportado. Aceitos:')} ${ACCEPTED_FILES.join(', ')}`);
      return;
    }
    setError('');
    setTranscript(await file.text());
  };

  const analyze = async () => {
    setAnalyzing(true);
    setError('');
    try {
      const extracted = await extractMeetingActivities(transcript);
      // Listas auxiliares: a falha delas só deixa de sugerir nomes e duplicatas.
      const [users, activities] = await Promise.all([
        apiClient.invoke('api-members', 'fetchUsers'),
        apiClient.invoke('api-work', 'fetchActivities', { limit: 500 }),
      ]);
      const people = (users.data as Member[] | null) ?? [];
      setMembers(people);
      setDrafts(toReviewDrafts(extracted, people, openTitles((activities.data as []) ?? []), canAssign));
    } catch (e) {
      setError(errorText((e as Error).message));
    } finally {
      setAnalyzing(false);
    }
  };

  const update = (key: number, changes: Partial<ReviewDraft>) =>
    setDrafts((list) => list!.map((d) => (d.key === key ? { ...d, ...changes } : d)));

  const create = async () => {
    setCreating(true);
    let created = 0;
    // Uma chamada por item: cada um tem seu resultado e a reserva de saldo é avaliada em ordem.
    for (const draft of readyToCreate(drafts!)) {
      const { data, error: apiError } = await apiClient.invoke('api-work', 'createActivity', {
        title: draft.title.trim(),
        description: draft.description.trim(),
        rewardAmount: Number(draft.reward),
        type: 'task',
        origin: 'meeting',
        executorIds: draft.executorIds,
        beneficiaryId: draft.type === 'demand' ? draft.beneficiaryId : null,
      });
      if (apiError) update(draft.key, { error: errorText(apiError) });
      else {
        created += 1;
        update(draft.key, { createdId: (data as { id: string }).id, error: undefined });
      }
    }
    setCreating(false);
    if (created > 0) onCreated();
  };

  const nameOf = (id: string) => members.find((m) => m.id === id)?.full_name ?? id;
  const count = drafts ? readyToCreate(drafts).length : 0;

  const renderDraft = (draft: ReviewDraft) => (
    <Paper key={draft.key} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      {draft.createdId ? (
        <Alert severity="success">
          {draft.title}{' · '}
          <a href={`/tasks/${draft.createdId}`} target="_blank" rel="noreferrer">{t('meetingTranscript.view', 'Ver atividade')}</a>
        </Alert>
      ) : (
        <Stack spacing={1.5}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <FormControlLabel
              control={<Checkbox checked={draft.selected} disabled={creating} onChange={(e) => update(draft.key, { selected: e.target.checked })} />}
              label={t('meetingTranscript.include', 'Criar este item')}
            />
            {!isComplete(draft) && <Chip size="small" color="warning" label={t('meetingTranscript.incomplete', 'Incompleto')} />}
            {draft.duplicate && <Chip size="small" color="info" label={t('meetingTranscript.duplicate', 'Já existe no mural')} />}
          </Stack>
          {draft.excerpt && (
            <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>“{draft.excerpt}”</Typography>
          )}
          <TextField size="small" label={t('meetingTranscript.fieldTitle', 'Título')} value={draft.title} disabled={creating} inputProps={{ maxLength: 200 }} onChange={(e) => update(draft.key, { title: e.target.value })} />
          <TextField size="small" multiline minRows={2} label={t('meetingTranscript.fieldDescription', 'Descrição')} value={draft.description} disabled={creating} inputProps={{ maxLength: 2000 }} onChange={(e) => update(draft.key, { description: e.target.value })} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField select size="small" fullWidth label={t('meetingTranscript.fieldType', 'Tipo')} value={draft.type} disabled={creating} onChange={(e) => update(draft.key, { type: e.target.value as ReviewDraft['type'] })}>
              <MenuItem value="task">{t('meetingTranscript.task', 'Tarefa (paga pela Tekuá)')}</MenuItem>
              <MenuItem value="demand">{t('meetingTranscript.demand', 'Demanda (paga por um membro)')}</MenuItem>
            </TextField>
            <TextField size="small" type="number" fullWidth label={t('meetingTranscript.fieldReward', 'Recompensa (Surreais)')} value={draft.reward} disabled={creating} onChange={(e) => update(draft.key, { reward: e.target.value })} />
          </Stack>
          {draft.type === 'demand' && (
            <TextField select size="small" label={t('meetingTranscript.fieldBeneficiary', 'Beneficiário')} value={draft.beneficiaryId} disabled={creating} onChange={(e) => update(draft.key, { beneficiaryId: e.target.value })}>
              {beneficiaries.map((m) => <MenuItem key={m.id} value={m.id}>{m.full_name ?? m.id}</MenuItem>)}
            </TextField>
          )}
          {draft.executorIds.length > 0 && (
            <Box>
              <Typography variant="caption" display="block">{t('meetingTranscript.executors', 'Executores sugeridos')}</Typography>
              {draft.executorIds.map((id) => (
                <Chip key={id} size="small" sx={{ mr: 0.5 }} label={nameOf(id)} disabled={creating} onDelete={() => update(draft.key, { executorIds: draft.executorIds.filter((e) => e !== id) })} />
              ))}
            </Box>
          )}
          {draft.unmatched.length > 0 && (
            <Typography variant="caption" color="text.secondary">
              {t('meetingTranscript.cited', 'Citados na reunião:')} {draft.unmatched.join(', ')}
            </Typography>
          )}
          {draft.error && <Alert severity="error">{draft.error}</Alert>}
        </Stack>
      )}
    </Paper>
  );

  return (
    <Dialog open onClose={creating ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>{t('meetingTranscript.title', 'Tarefas a partir de uma reunião')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {drafts === null ? (
            <>
              <TextField
                label={t('meetingTranscript.transcript', 'Transcrição')}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                disabled={analyzing}
                multiline
                minRows={8}
                maxRows={16}
                error={tooLong}
                helperText={`${transcript.length.toLocaleString('pt-BR')} / ${MAX_TRANSCRIPT.toLocaleString('pt-BR')}`}
              />
              <Box>
                <Button component="label" variant="outlined" disabled={analyzing}>
                  {t('meetingTranscript.upload', 'Enviar arquivo')}
                  <input hidden type="file" accept={ACCEPTED_FILES.join(',')} data-testid="transcript-file" onChange={readFile} />
                </Button>
              </Box>
              <Alert severity="warning">
                {t('meetingTranscript.privacy', 'O texto será processado por um serviço externo de IA (Google Gemini). Ele não é armazenado pela plataforma. Evite enviar dados sensíveis.')}
              </Alert>
              <FormControlLabel
                control={<Checkbox checked={aware} onChange={(e) => setAware(e.target.checked)} />}
                label={t('meetingTranscript.aware', 'Estou ciente e posso compartilhar esta transcrição')}
              />
            </>
          ) : drafts.length === 0 ? (
            <Alert severity="info">{t('meetingTranscript.none', 'Nenhuma tarefa ou demanda foi encontrada.')}</Alert>
          ) : (
            drafts.map(renderDraft)
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={creating}>{t('meetingTranscript.close', 'Fechar')}</Button>
        {drafts === null ? (
          <Button variant="contained" onClick={analyze} disabled={analyzing || !aware || tooLong || !transcript.trim()} startIcon={analyzing ? <CircularProgress size={16} /> : undefined}>
            {analyzing ? t('meetingTranscript.analyzing', 'Analisando…') : t('meetingTranscript.analyze', 'Analisar')}
          </Button>
        ) : (
          <>
            <Button onClick={() => setDrafts(null)} disabled={creating}>{t('meetingTranscript.back', 'Voltar ao texto')}</Button>
            <Button variant="contained" onClick={create} disabled={creating || count === 0}>
              {t('meetingTranscript.create', 'Criar selecionados')} ({count})
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default MeetingTranscriptDialog;
