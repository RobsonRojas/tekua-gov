import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Container, MenuItem, Paper, Stack, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { apiClient } from '../lib/api';
import PublishNeedDialog from '../components/needs/PublishNeedDialog';
import ShareNeedButton from '../components/needs/ShareNeedButton';
import {
  acceptedDoors, doorLabel, doorName, needErrorText, statusName,
  type Door, type Need, type NeedStatus,
} from '../components/needs/needsConfig';

const DOORS: Door[] = ['gift', 'surreal', 'brl', 'dual'];
const STATUSES: NeedStatus[] = ['open', 'in_progress', 'awaiting_receipt', 'completed', 'cancelled'];

/** Praça das Necessidades: pedidos internos, com as portas de liquidação aceitas por quem pede. */
const Needs: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [mine, setMine] = useState(false);
  const [door, setDoor] = useState<Door | ''>('');
  const [status, setStatus] = useState<NeedStatus | ''>('open');
  const [needs, setNeeds] = useState<Need[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async (isStale: () => boolean) => {
    setLoading(true);
    const { data, error: apiError } = await apiClient.invoke('api-needs', 'list', { mine, door, status });
    if (isStale()) return;
    setError(apiError ?? '');
    setNeeds(apiError ? [] : ((data as Need[]) || []));
    setLoading(false);
  }, [mine, door, status]);

  useEffect(() => {
    let stale = false;
    load(() => stale);
    return () => {
      stale = true;
    };
  }, [load]);

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h4" component="h1" fontWeight={700}>{t('needs.title', 'Praça das Necessidades')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('needs.intro', 'Peça ajuda e diga como aceita retribuir: Dádiva, Surreal, Real ou Preço Duplo.')}
          </Typography>
        </Box>
        <Button variant="contained" onClick={() => setPublishing(true)} sx={{ alignSelf: 'flex-start', whiteSpace: 'nowrap' }}>
          {t('needs.new', 'Publicar necessidade')}
        </Button>
      </Stack>

      <Tabs
        value={mine ? 1 : 0}
        onChange={(_, value) => { setMine(value === 1); setStatus(value === 1 ? '' : 'open'); }}
        sx={{ mb: 2 }}
      >
        <Tab label={t('needs.all', 'Todos')} />
        <Tab label={t('needs.mine', 'Meus pedidos e atendimentos')} />
      </Tabs>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField select size="small" fullWidth label={t('needs.filterDoor', 'Porta')} value={door} onChange={(e) => setDoor(e.target.value as Door | '')}>
          <MenuItem value="">{t('needs.any', 'Todas')}</MenuItem>
          {DOORS.map((d) => <MenuItem key={d} value={d}>{doorName(d, t)}</MenuItem>)}
        </TextField>
        <TextField select size="small" fullWidth label={t('needs.filterStatus', 'Situação')} value={status} onChange={(e) => setStatus(e.target.value as NeedStatus | '')}>
          <MenuItem value="">{t('needs.any', 'Todas')}</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{statusName(s, t)}</MenuItem>)}
        </TextField>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{needErrorText(error, t)}</Alert>}
      {!loading && !error && needs.length === 0 && (
        <Alert severity="info">{t('needs.empty', 'Nenhum pedido encontrado.')}</Alert>
      )}

      <Stack spacing={2}>
        {needs.map((need) => (
          <Paper key={need.id} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Stack direction="row" justifyContent="space-between" spacing={1}>
              <Typography variant="h6" component="h2">{need.title}</Typography>
              <Chip size="small" label={statusName(need.status, t)} />
            </Stack>
            <Typography variant="caption" color="text.secondary">{need.author?.full_name ?? t('needs.someone', 'Um membro')}</Typography>
            <Typography variant="body2" sx={{ my: 1, whiteSpace: 'pre-wrap' }}>{need.description}</Typography>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
              {acceptedDoors(need).map((d) => <Chip key={d} variant="outlined" size="small" label={doorLabel(need, d, t)} />)}
            </Stack>
            <Stack direction="row" flexWrap="wrap" alignItems="flex-start" gap={1}>
              <Button size="small" variant="contained" startIcon={<Eye size={16} />} onClick={() => navigate(`/praca/${need.id}`)}>
                {t('needs.open', 'Visualizar')}
              </Button>
              <ShareNeedButton needId={need.id} />
            </Stack>
          </Paper>
        ))}
      </Stack>

      {publishing && (
        <PublishNeedDialog
          onClose={() => setPublishing(false)}
          onPublished={(id) => { setPublishing(false); navigate(`/praca/${id}`); }}
        />
      )}
    </Container>
  );
};

export default Needs;
