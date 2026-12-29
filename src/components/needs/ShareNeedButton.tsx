import React, { useState } from 'react';
import { Button, Snackbar, TextField } from '@mui/material';
import { Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Copia o link da tela do pedido. O link só mostra o pedido a quem estiver logado. */
const ShareNeedButton: React.FC<{ needId: string }> = ({ needId }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = `${window.location.origin}/praca/${needId}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  };

  return (
    <>
      <Button size="small" variant="outlined" startIcon={<Share2 size={16} />} onClick={copy}>
        {t('needs.share', 'Compartilhar')}
      </Button>
      {failed && (
        <TextField
          fullWidth
          size="small"
          sx={{ mt: 1 }}
          label={t('needs.copyManually', 'Não foi possível copiar. Copie o link abaixo:')}
          value={url}
          InputProps={{ readOnly: true }}
          onFocus={(e) => e.target.select()}
        />
      )}
      <Snackbar
        open={copied}
        autoHideDuration={3000}
        onClose={() => setCopied(false)}
        message={t('needs.linkCopied', 'Link copiado')}
      />
    </>
  );
};

export default ShareNeedButton;
