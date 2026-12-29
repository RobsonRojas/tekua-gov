import React from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { MEETING_COLOR } from './originColors';

interface Props {
  columns: Array<{ id: string; title: string; color: string }>;
}

/** Legenda das cores do mural: colunas por situação e marcações dos cartões. */
const WorkWallLegend: React.FC<Props> = ({ columns }) => {
  const { t } = useTranslation();
  const items = [
    ...columns,
    { id: 'meeting', title: t('work.legend.meeting', 'Criada a partir de reunião'), color: MEETING_COLOR },
    { id: 'urgent', title: t('work.urgency', 'Urgente'), color: '#ef4444' },
    { id: 'important', title: t('work.importance', 'Importante'), color: '#f59e0b' },
  ];

  return (
    <Stack
      component="ul"
      aria-label={t('work.legend.title', 'Legenda de cores')}
      direction="row"
      flexWrap="wrap"
      columnGap={2}
      rowGap={0.5}
      sx={{ listStyle: 'none', p: 0, m: 0, mb: 1.5 }}
    >
      {items.map((item) => (
        <Stack component="li" key={item.id} direction="row" alignItems="center" spacing={0.75}>
          <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: item.color }} />
          <Typography variant="caption" color="text.secondary">{item.title}</Typography>
        </Stack>
      ))}
    </Stack>
  );
};

export default WorkWallLegend;
