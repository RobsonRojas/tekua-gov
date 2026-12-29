import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Container, FormControlLabel, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/useAuth';
import ShareNeedButton from '../components/needs/ShareNeedButton';
import {
  acceptedDoors, doorLabel, formatBrl, needErrorText, statusName,
  type Door, type Need, type NeedOffer,
} from '../components/needs/needsConfig';

/** Detalhe do pedido: ofertas, escolha, desistência, cancelamento e confirmações. */
const NeedDetail: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, profile } = useAuth();
  const [need, setNeed] = useState<Need | null>(null);
  const [offers, setOffers] = useState<NeedOffer[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [door, setDoor] = useState<Door | ''>('');
  const [message, setMessage] = useState('');
  const [paid, setPaid] = useState(false);

  const load = useCallback(async () => {
    const { data, error: apiError } = await apiClient.invoke('api-needs', 'get', { needId: id });
    if (apiError) {
      setError(needErrorText(apiError, t));
      return;
    }
    const result = data as { need: Need; offers: NeedOffer[] };
    setNeed(result.need);
    setOffers(result.offers);
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: string, params: Record<string, unknown>) => {
    setBusy(true);
    setError('');
    const { error: apiError } = await apiClient.invoke('api-needs', action, params);
    if (apiError) setError(needErrorText(apiError, t));
    else {
      setMessage('');
      setPaid(false);
    }
    await load();
    setBusy(false);
  };

  if (!need) {
    return (
      <Container maxWidth="md" sx={{ py: 3 }}>
        <Button onClick={() => navigate('/praca')} sx={{ mb: 1 }}>{t('needs.back', 'Voltar à Praça')}</Button>
        {error && <Alert severity="error">{error}</Alert>}
      </Container>
    );
  }

  const isAuthor = need.author_id === user?.id;
  const isProvider = need.provider_id === user?.id;
  const isAdmin = profile?.role === 'admin' || !!profile?.roles?.includes('admin');
  const doors = acceptedDoors(need);
  const selectedDoor: Door | '' = door || (doors.length === 1 ? doors[0] : '');
  const myOffer = offers.find((o) => o.provider_id === user?.id && o.status === 'pending');
  const pendingOffers = offers.filter((o) => o.status === 'pending');
  const needsBrl = need.chosen_door === 'brl' || need.chosen_door === 'dual';
  const brlAmount = need.chosen_door === 'brl' ? need.brl_amount : need.dual_brl_amount;
  // Depois de transferidos os Surreais (Preço Duplo aguardando recebimento) não há cancelamento.
  const canCancel =
    (need.status === 'open' && (isAuthor || isAdmin)) ||
    (isAdmin && (need.status === 'in_progress' || (need.status === 'awaiting_receipt' && need.chosen_door === 'brl')));
  const giftWarning = t('needs.giftWarning', 'A conclusão por Dádiva gera um registro de gratidão público, que não pode ser apagado.');
  const someone = t('needs.someone', 'Um membro');

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Button onClick={() => navigate('/praca')} sx={{ mb: 1 }}>{t('needs.back', 'Voltar à Praça')}</Button>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
        <Stack direction="row" justifyContent="space-between" spacing={1}>
          <Typography variant="h5" component="h1" fontWeight={700}>{need.title}</Typography>
          <Chip size="small" label={statusName(need.status, t)} />
        </Stack>
        <Typography variant="caption" color="text.secondary">{need.author?.full_name ?? someone}</Typography>
        <Typography variant="body1" sx={{ my: 1.5, whiteSpace: 'pre-wrap' }}>{need.description}</Typography>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {doors.map((d) => (
            <Chip key={d} label={doorLabel(need, d, t)} color={need.chosen_door === d ? 'primary' : 'default'} variant="outlined" />
          ))}
        </Stack>
        {need.provider && (
          <Typography variant="body2" sx={{ mt: 1.5 }}>
            <strong>{t('needs.provider', 'Quem atende')}:</strong> {need.provider.full_name ?? someone}
          </Typography>
        )}
        <Box sx={{ mt: 1.5 }}>
          <ShareNeedButton needId={need.id} />
        </Box>
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {(need.brl_amount || need.dual_brl_amount) && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t('needs.brlNotice', 'A parte em Reais é acertada entre vocês (PIX ou dinheiro). A plataforma registra as confirmações, mas não verifica o pagamento.')}
        </Alert>
      )}

      {need.status === 'open' && !isAuthor && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
          {myOffer ? (
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
              <Typography variant="body2">
                {t('needs.myOffer', 'Sua oferta foi enviada:')} {doorLabel(need, myOffer.door, t)}
              </Typography>
              <Button color="inherit" disabled={busy} onClick={() => run('withdraw', { needId: need.id })}>
                {t('needs.removeOffer', 'Retirar oferta')}
              </Button>
            </Stack>
          ) : (
            <Stack spacing={1.5}>
              <Typography variant="subtitle1" fontWeight={700}>{t('needs.offerTitle', 'Oferecer atendimento')}</Typography>
              <TextField select size="small" label={t('needs.offerDoor', 'Por qual porta')} value={selectedDoor} onChange={(e) => setDoor(e.target.value as Door)}>
                {doors.map((d) => <MenuItem key={d} value={d}>{doorLabel(need, d, t)}</MenuItem>)}
              </TextField>
              {selectedDoor === 'gift' && <Alert severity="warning">{giftWarning}</Alert>}
              <TextField size="small" label={t('needs.message', 'Mensagem (opcional)')} value={message} onChange={(e) => setMessage(e.target.value)} inputProps={{ maxLength: 500 }} />
              <Box>
                <Button variant="contained" disabled={busy || !selectedDoor} onClick={() => run('offer', { needId: need.id, door: selectedDoor, message })}>
                  {t('needs.sendOffer', 'Enviar oferta')}
                </Button>
              </Box>
            </Stack>
          )}
        </Paper>
      )}

      {need.status === 'open' && isAuthor && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>{t('needs.offers', 'Ofertas recebidas')}</Typography>
          {pendingOffers.length === 0 && <Typography variant="body2" color="text.secondary">{t('needs.noOffers', 'Ninguém ofereceu ainda.')}</Typography>}
          <Stack spacing={1.5}>
            {pendingOffers.map((offer) => (
              <Stack key={offer.id} direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                <Box>
                  <Typography variant="body2"><strong>{offer.provider?.full_name ?? someone}</strong> · {doorLabel(need, offer.door, t)}</Typography>
                  {offer.message && <Typography variant="body2" color="text.secondary">{offer.message}</Typography>}
                </Box>
                <Button variant="outlined" disabled={busy} onClick={() => run('accept', { offerId: offer.id })}>
                  {t('needs.accept', 'Aceitar')}
                </Button>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}

      {need.status === 'in_progress' && (isAuthor || isAdmin) && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
          <Stack spacing={1.5}>
            <Typography variant="subtitle1" fontWeight={700}>{t('needs.confirmTitle', 'O atendimento foi feito?')}</Typography>
            {need.chosen_door === 'gift' && (
              <>
                <Alert severity="warning">{giftWarning}</Alert>
                <TextField size="small" label={t('needs.thanks', 'Agradecimento público (opcional)')} value={message} onChange={(e) => setMessage(e.target.value)} inputProps={{ maxLength: 500 }} />
              </>
            )}
            {needsBrl && (
              <FormControlLabel
                control={<Checkbox checked={paid} onChange={(e) => setPaid(e.target.checked)} />}
                label={`${t('needs.declarePaid', 'Declaro que paguei em Reais:')} ${formatBrl(brlAmount!)}`}
              />
            )}
            <Box>
              <Button variant="contained" disabled={busy || (needsBrl && !paid)} onClick={() => run('confirm', { needId: need.id, brlPaid: paid, message })}>
                {t('needs.confirm', 'Confirmar atendimento')}
              </Button>
            </Box>
          </Stack>
        </Paper>
      )}

      {need.status === 'awaiting_receipt' && (isProvider || isAdmin) && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('needs.receiptQuestion', 'Quem pediu declarou o pagamento em Reais:')} {formatBrl(brlAmount!)}
          </Typography>
          <Button variant="contained" disabled={busy} onClick={() => run('confirmReceipt', { needId: need.id })}>
            {t('needs.confirmReceipt', 'Confirmar recebimento')}
          </Button>
        </Paper>
      )}

      <Stack direction="row" spacing={1}>
        {need.status === 'in_progress' && isProvider && (
          <Button color="warning" disabled={busy} onClick={() => run('withdraw', { needId: need.id })}>
            {t('needs.withdraw', 'Desistir do atendimento')}
          </Button>
        )}
        {canCancel && (
          <Button color="error" disabled={busy} onClick={() => run('cancel', { needId: need.id })}>
            {t('needs.cancel', 'Cancelar pedido')}
          </Button>
        )}
      </Stack>
    </Container>
  );
};

export default NeedDetail;
