import React, { useState } from 'react';
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Stack, TextField, Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../context/useAuth';
import { useBeneficiaryBalance } from '../../hooks/useBeneficiaryBalance';
import { doorName, formatSurreal, needErrorText, type Door } from './needsConfig';

interface Props {
  onClose: () => void;
  onPublished: (needId: string) => void;
}

const positive = (value: string) => Number(value) > 0;

/** Formulário de publicação. Montado somente enquanto aberto, para começar sempre vazio. */
const PublishNeedDialog: React.FC<Props> = ({ onClose, onPublished }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [doors, setDoors] = useState<Record<Door, boolean>>({ gift: false, surreal: false, brl: false, dual: false });
  const [amounts, setAmounts] = useState({ surreal: '', brl: '', dualBrl: '', dualSurreal: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const { available } = useBeneficiaryBalance(user?.id);

  // O maior valor em Surreais entre as portas fica reservado na publicação.
  const reservation = Math.max(
    doors.surreal ? Number(amounts.surreal) || 0 : 0,
    doors.dual ? Number(amounts.dualSurreal) || 0 : 0,
  );
  const insufficient = available !== null && reservation > available;

  const complete =
    title.trim() !== '' &&
    description.trim() !== '' &&
    Object.values(doors).some(Boolean) &&
    (!doors.surreal || positive(amounts.surreal)) &&
    (!doors.brl || positive(amounts.brl)) &&
    (!doors.dual || (positive(amounts.dualBrl) && positive(amounts.dualSurreal)));

  const submit = async () => {
    setSending(true);
    setError('');
    const { data, error: apiError } = await apiClient.invoke('api-needs', 'publish', {
      title,
      description,
      acceptsGift: doors.gift,
      surrealAmount: doors.surreal ? Number(amounts.surreal) : null,
      brlAmount: doors.brl ? Number(amounts.brl) : null,
      dualBrlAmount: doors.dual ? Number(amounts.dualBrl) : null,
      dualSurrealAmount: doors.dual ? Number(amounts.dualSurreal) : null,
    });
    setSending(false);
    if (apiError) setError(needErrorText(apiError, t));
    else onPublished((data as { id: string }).id);
  };

  const amountField = (key: keyof typeof amounts, label: string) => (
    <TextField
      size="small"
      type="number"
      label={label}
      value={amounts[key]}
      onChange={(e) => setAmounts({ ...amounts, [key]: e.target.value })}
      inputProps={{ min: 0, step: '0.01' }}
      fullWidth
    />
  );

  const doorCheck = (door: Door, hint: string) => (
    <FormControlLabel
      control={<Checkbox checked={doors[door]} onChange={(e) => setDoors({ ...doors, [door]: e.target.checked })} />}
      label={<><strong>{doorName(door, t)}</strong> <Typography variant="caption" color="text.secondary">{hint}</Typography></>}
    />
  );

  return (
    <Dialog open onClose={sending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('needs.publishTitle', 'Publicar uma necessidade')}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <TextField label={t('needs.fieldTitle', 'Título')} value={title} onChange={(e) => setTitle(e.target.value)} inputProps={{ maxLength: 200 }} fullWidth />
          <TextField label={t('needs.fieldDescription', 'Descrição')} value={description} onChange={(e) => setDescription(e.target.value)} multiline minRows={3} inputProps={{ maxLength: 2000 }} fullWidth />
          <Typography variant="subtitle2">{t('needs.doorsLabel', 'Portas de liquidação que você aceita')}</Typography>
          {doorCheck('gift', t('needs.hint.gift', 'sem pagamento; gera gratidão pública'))}
          {doorCheck('surreal', t('needs.hint.surreal', 'pago com o saldo da sua carteira'))}
          {doors.surreal && amountField('surreal', t('needs.amountSurreal', 'Valor em Surreais'))}
          {doorCheck('brl', t('needs.hint.brl', 'acertado entre vocês, fora da plataforma'))}
          {doors.brl && amountField('brl', t('needs.amountBrl', 'Valor em Reais'))}
          {doorCheck('dual', t('needs.hint.dual', 'insumos em Reais e mão de obra em Surreais'))}
          {doors.dual && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              {amountField('dualBrl', t('needs.amountDualBrl', 'Insumos (Reais)'))}
              {amountField('dualSurreal', t('needs.amountDualSurreal', 'Mão de obra (Surreais)'))}
            </Stack>
          )}
          {reservation > 0 && (
            <Alert severity={insufficient ? 'warning' : 'info'}>
              {t('needs.reserveNotice', 'Ao publicar, este valor fica reservado na sua carteira:')} {formatSurreal(reservation)}
              {available !== null && ` · ${t('needs.available', 'Disponível:')} ${formatSurreal(available)}`}
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={sending}>{t('needs.close', 'Fechar')}</Button>
        <Button variant="contained" onClick={submit} disabled={!complete || insufficient || sending}>
          {t('needs.publish', 'Publicar')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PublishNeedDialog;
