import React, { useState, useEffect, useCallback } from 'react';
import { getConfirmRequirements } from '../utils/confirmRequirements';
import ConfirmRequirementsList from '../components/work/ConfirmRequirementsList';
import { 
  Container, 
  Typography, 
  Box, 
  Paper, 
  Button, 
  Grid, 
  Chip, 
  Avatar, 
  Divider, 
  CircularProgress,
  IconButton,
  Stack,
  LinearProgress,
  Tooltip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Autocomplete
} from '@mui/material';
import { 
  ArrowLeft, 
  Share2, 
  Trophy, 
  CheckCircle2, 
  PlayCircle, 
  User,
  MapPin,
  Pencil,
  Send,
  Paperclip as PaperclipIcon
} from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/useAuth';
import { motion } from 'framer-motion';
import TaskInteractions from '../components/work/TaskInteractions';
import ProtocolSelect from '../components/work/ProtocolSelect';
import ProtocolViewDialog from '../components/work/ProtocolViewDialog';
import DemandActionHistory from '../components/work/DemandActionHistory';
import AttachmentList from '../components/common/AttachmentList';
import { QRCodeSVG } from 'qrcode.react';
import FileUploader from '../components/common/FileUploader';
import type { Attachment } from '../components/common/FileUploader';
import { EvidenceViewerModal } from '../components/common/EvidenceViewerModal';

const TaskDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  
  const [activity, setActivity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [requestingConfirmation, setRequestingConfirmation] = useState(false);
  const [confirmationRequested, setConfirmationRequested] = useState(false);

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editAmount, setEditAmount] = useState<number | string>('');
  const [editExecutorIds, setEditExecutorIds] = useState<string[]>([]);
  const [editMinConfirmations, setEditMinConfirmations] = useState<number>(1);
  const [editProtocolId, setEditProtocolId] = useState<string | null>(null);
  const [protocolViewId, setProtocolViewId] = useState<string | null>(null);
  const [editBeneficiaryId, setEditBeneficiaryId] = useState<string>('');
  const [editAttachments, setEditAttachments] = useState<Attachment[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState<'success' | 'error'>('success');
  const [viewerState, setViewerState] = useState<{ open: boolean; url: string | null }>({ open: false, url: null });

  const lang = i18n.language === 'pt' ? 'pt' : 'en';

  const isAdmin = profile?.roles?.includes('admin') || profile?.role === 'admin';
  const isOwner = user?.id === activity?.requester_id;
  const canEdit = isAdmin || isOwner;

  const fetchDetail = useCallback(async () => {
    if (!id || authLoading) return;
    setLoading(true);
    try {
      const { data, error } = await apiClient.invoke('api-work', 'fetchActivityDetail', { id });
      if (error) throw new Error(error);
      setActivity(data);
    } catch (err: any) {
      setError(err.message || 'Error loading task');
    } finally {
      setLoading(false);
    }
  }, [id, authLoading]);

  const fetchMembers = useCallback(async () => {
    setLoadingMembers(true);
    try {
      const { data, error } = await apiClient.invoke('api-members', 'fetchUsers');
      if (error) throw new Error(error);
      setMembers(data || []);
    } catch (err) {
      console.error('Error fetching members:', err);
    } finally {
      setLoadingMembers(false);
    }
  }, []);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (editDialogOpen && canEdit) {
      fetchMembers();
    }
  }, [editDialogOpen, canEdit, fetchMembers]);

  const handleOpenEdit = () => {
    if (!activity) return;
    setEditTitle(activity.title?.[lang] || activity.title?.pt || '');
    setEditDescription(activity.description?.[lang] || activity.description?.pt || '');
    setEditAmount(activity.reward_amount || '');
    setEditExecutorIds(activity.executor_ids || (activity.worker_id ? [activity.worker_id] : []));
    setEditMinConfirmations(activity.min_confirmations || 1);
    setEditProtocolId(activity.protocol?.id ?? activity.protocol_id ?? null);
    setEditBeneficiaryId(activity.beneficiary_id || 'village');
    const existingRefs = activity.attachments
      ? activity.attachments
          .filter((a: any) => !a.is_evidence)
          .map((a: any) => ({
            file_url: a.file_url,
            file_name: a.file_name,
            file_type: a.file_type,
            file_size: a.file_size
          }))
      : [];
    setEditAttachments(existingRefs);
    setEditDialogOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity) return;
    setEditLoading(true);
    try {
      const { error } = await apiClient.invoke('api-work', 'updateActivity', {
        activityId: activity.id,
        title: editTitle,
        description: editDescription,
        rewardAmount: Number(editAmount),
        executorIds: editExecutorIds,
        minConfirmations: Number(editMinConfirmations),
        protocolId: editProtocolId,
        attachments: editAttachments,
        beneficiaryId: editBeneficiaryId === 'village' ? null : (editBeneficiaryId || null)
      });

      if (error) throw new Error(error);

      setSnackbarMessage(t('work.editSuccess') || 'Tarefa atualizada com sucesso!');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      setEditDialogOpen(false);
      fetchDetail();
    } catch (err: any) {
      console.error('Error updating task:', err);
      setSnackbarMessage(err.message || t('common.error') || 'Erro ao atualizar tarefa.');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setEditLoading(false);
    }
  };

  const handleCompleteTask = async () => {
    if (!activity) return;
    setActionLoading(true);
    try {
      // The evidence is optional (mutual-trust principle): the task is completed
      // in a single step, without any attachment.
      const { error } = await apiClient.invoke('api-work', 'completeTask', { activityId: activity.id });
      if (error) throw new Error(error);
      setSnackbarMessage(t('work.completeTaskSuccess') || 'Tarefa concluída e enviada para validação!');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      await fetchDetail();
    } catch (err: any) {
      console.error('Error completing task:', err);
      setSnackbarMessage(err.message || t('common.error', 'Erro ao executar ação.'));
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAction = async () => {
    if (!activity) return;
    setActionLoading(true);
    try {
      if (activity.status === 'open' && activity.type === 'task') {
        const { error } = await apiClient.invoke('api-work', 'claimTask', { activityId: activity.id });
        if (error) throw new Error(error);
        setSnackbarMessage(t('work.claimSuccess') || 'Tarefa assumida com sucesso!');
      } else if (activity.status === 'pending_validation') {
        const { error } = await apiClient.invoke('api-work', 'confirmActivity', { activityId: activity.id });
        if (error) throw new Error(error);
        setSnackbarMessage(t('work.confirmSuccess') || 'Confirmação registrada com sucesso!');
      }
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      await fetchDetail();
    } catch (err: any) {
      console.error('Error performing action:', err);
      setSnackbarMessage(err.message || t('common.error', 'Erro ao executar ação.'));
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestConfirmation = async () => {
    if (!activity) return;
    setRequestingConfirmation(true);
    try {
      const { error } = await apiClient.invoke('api-work', 'requestConfirmation', { activityId: activity.id });
      if (error) throw new Error(error);
      setConfirmationRequested(true);
      setSnackbarMessage(t('work.requestConfirmationSuccess') || 'Pedido de confirmação enviado aos validadores!');
      setSnackbarSeverity('success');
    } catch (err: any) {
      console.error('Error requesting confirmation:', err);
      setSnackbarMessage(err.message || t('common.error', 'Erro ao executar ação.'));
      setSnackbarSeverity('error');
    } finally {
      setSnackbarOpen(true);
      setRequestingConfirmation(false);
    }
  };

  const handleShare = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setSnackbarMessage(t('work.linkCopied') || 'Link da tarefa copiado!');
    setSnackbarSeverity('success');
    setSnackbarOpen(true);
  };

  if (loading || authLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !activity) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Alert severity="error" sx={{ borderRadius: 2 }}>
          {error || 'Task not found'}
        </Alert>
        <Button startIcon={<ArrowLeft />} onClick={() => navigate('/work-wall')} sx={{ mt: 2 }}>
          {t('common.back') || 'Voltar'}
        </Button>
      </Container>
    );
  }

  const title = typeof activity.title === 'string' ? activity.title : (activity.title?.[lang] || activity.title?.pt || 'Untitled');
  const description = typeof activity.description === 'string' ? activity.description : (activity.description?.[lang] || activity.description?.pt || 'No description');
  const isWorker = user?.id === activity.worker_id || (activity.executor_ids && activity.executor_ids.includes(user?.id));
  // The legacy evidence rows created without content (empty URL) are not shown:
  // the evidence is optional, so its absence must not be displayed as a broken item.
  const legacyEvidence = (activity.evidence || []).filter((ev: any) => !!ev?.evidence_url);
  const confirmCount = activity.confirmations?.length || 0;
  const threshold = activity.min_confirmations || 3;
  const progress = (confirmCount / threshold) * 100;
  
  const canConfirm = activity.validation_method === 'community_consensus' || 
                    (activity.validation_method === 'requester_approval' && (isOwner || isAdmin));
  const isAdminForcing = isAdmin && !isOwner && activity.validation_method === 'requester_approval';
  const isSelfConfirmExempt = isOwner || (isAdmin && activity.validation_method === 'requester_approval');
  const confirmRequirements = getConfirmRequirements({
    isWorker: !!isWorker,
    isSelfConfirmExempt: !!isSelfConfirmExempt,
    userHasConfirmed: !!activity.user_has_confirmed,
    validationMethod: activity.validation_method,
    requesterName: activity.requester?.full_name || 'Tekuá',
  });
  const hasUnmetRequirements = confirmRequirements.some(r => !r.met);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'primary';
      case 'in_progress': return 'warning';
      case 'pending_validation': return 'info';
      case 'completed': return 'success';
      case 'rejected': return 'error';
      default: return 'default';
    }
  };

  const beneficiaryOptions = [
    { id: 'village', full_name: 'Vila Tekuá (Comunidade)' },
    ...members
  ];

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button 
            startIcon={<ArrowLeft />} 
            onClick={() => navigate('/work-wall')}
            sx={{ color: 'text.secondary' }}
          >
            {t('common.back') || 'Voltar ao Mural'}
          </Button>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            {canEdit && (
              <Button
                variant="outlined"
                color="primary"
                startIcon={<Pencil size={16} />}
                onClick={handleOpenEdit}
                sx={{ borderRadius: '12px' }}
              >
                {t('common.edit', 'Editar')}
              </Button>
            )}
            <IconButton onClick={handleShare} sx={{ bgcolor: 'rgba(255,255,255,0.05)' }}>
              <Share2 size={20} />
            </IconButton>
          </Box>
        </Box>

        <Paper 
          elevation={0} 
          sx={{ 
            p: { xs: 3, md: 5 }, 
            borderRadius: '32px', 
            bgcolor: 'background.paper',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            overflow: 'hidden',
            position: 'relative'
          }}
        >
          {/* Status and Reward Header */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', mb: 4, gap: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Chip 
                label={t(`work.${activity.status}`)} 
                color={getStatusColor(activity.status) as any}
                sx={{ borderRadius: '12px', fontWeight: 700, px: 1 }}
              />
              {activity.category && (
                <Chip 
                  label={activity.category.name?.[lang] || activity.category.name?.pt || ''} 
                  color="info"
                  variant="outlined"
                  sx={{ borderRadius: '12px', fontWeight: 700, px: 1 }}
                />
              )}
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <Trophy size={24} color="#f59e0b" />
              <Typography variant="h4" fontWeight={800} color="primary.main">
                {activity.reward_amount} $S
              </Typography>
            </Stack>
          </Box>

          <Typography variant="h3" component="h1" fontWeight={800} gutterBottom>
            {title}
          </Typography>

          <Typography variant="body1" color="text.secondary" sx={{ fontSize: '1.1rem', lineHeight: 1.7, mb: 5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', minWidth: 0 }}>
            {description}
          </Typography>

          {activity.protocol && (
            <Box sx={{ mb: 4 }}>
              <Typography variant="subtitle2" color="text.secondary">
                {t('protocols.linked', 'Protocolo/POP a seguir')}
              </Typography>
              <Button variant="text" onClick={() => setProtocolViewId(activity.protocol.id)} sx={{ textTransform: 'none', p: 0, textAlign: 'left', overflowWrap: 'anywhere' }}>
                {activity.protocol.title}
              </Button>
            </Box>
          )}
          <ProtocolViewDialog protocolId={protocolViewId} onClose={() => setProtocolViewId(null)} />

          {/* New Attachments Section (Specifications) */}
          {activity.attachments && activity.attachments.filter((a: any) => !a.is_evidence).length > 0 && (
            <AttachmentList 
              attachments={activity.attachments.filter((a: any) => !a.is_evidence)} 
              title={t('work.demandAttachments') || 'Documentos de Referência'}
            />
          )}

          <Grid container spacing={4}>
            {/* Participants */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                {t('work.participants') || 'Participantes'}
              </Typography>
              <Stack spacing={2} sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Avatar src={activity.requester?.avatar_url} sx={{ bgcolor: 'primary.main' }}>
                    <User size={20} />
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      {activity.type === 'task' ? t('work.requester') : t('work.beneficiary')}
                    </Typography>
                    <Typography variant="body1" fontWeight={600}>
                      {activity.requester?.full_name || 'Tekuá'}
                    </Typography>
                  </Box>
                </Box>

                {activity.executors && activity.executors.length > 0 && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {activity.executors.map((executor: any) => (
                      <Box key={executor.id} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar src={executor.avatar_url} sx={{ bgcolor: 'secondary.main' }}>
                          <User size={20} />
                        </Avatar>
                        <Box>
                          <Typography variant="subtitle2" color="text.secondary">
                            {t('work.executor') || 'Executor'}
                          </Typography>
                          <Typography variant="body1" fontWeight={600}>
                            {executor.full_name}
                          </Typography>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
              </Stack>
            </Grid>

            {/* Validation Progress */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                {t('work.validation') || 'Validação'}
              </Typography>
              <Box sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    {confirmCount} / {threshold} {t('work.confirmations')}
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {Math.min(100, progress).toFixed(0)}%
                  </Typography>
                </Box>
                <LinearProgress 
                  variant="determinate" 
                  value={Math.min(100, progress)} 
                  sx={{ height: 10, borderRadius: 5, bgcolor: 'rgba(255,255,255,0.05)' }}
                />
                
                {activity.status === 'pending_validation' && isOwner && (
                  <Button 
                    fullWidth
                    variant="contained"
                    color="primary"
                    startIcon={<CheckCircle2 />}
                    sx={{ mt: 3, borderRadius: '12px', py: 1.5, fontWeight: 700 }}
                    onClick={handleAction}
                    disabled={actionLoading || activity.user_has_confirmed}
                  >
                    {activity.user_has_confirmed ? (t('work.alreadyConfirmed', 'Já Confirmado')) : (t('work.approveWork', 'Aprovar Trabalho'))}
                  </Button>
                )}
              </Box>
            </Grid>
          </Grid>

          <Divider sx={{ my: 5, borderColor: 'rgba(255,255,255,0.05)' }} />

          {/* Evidence Section */}
          {(activity.evidence && legacyEvidence.length > 0 || activity.attachments?.some((a: any) => a.is_evidence)) && (
            <Box sx={{ mb: 5 }}>
              <Typography variant="h6" fontWeight={700} gutterBottom sx={{ mb: 3 }}>
                {t('work.evidenceSection', 'Evidências')}
              </Typography>
              
              {/* Render new attachments marked as evidence */}
              {activity.attachments && activity.attachments.filter((a: any) => a.is_evidence).length > 0 && (
                <AttachmentList 
                  attachments={activity.attachments.filter((a: any) => a.is_evidence)} 
                  onView={(url) => setViewerState({ open: true, url })}
                />
              )}

              <Grid container spacing={2}>
                {legacyEvidence.map((ev: any) => (
                  <Grid size={{ xs: 12, sm: 6 }} key={ev.id}>
                    <Paper 
                      sx={{ 
                        p: 2, 
                        borderRadius: '16px', 
                        bgcolor: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.05)'
                      }}
                    >
                      <Box 
                        component="img" 
                        src={ev.evidence_url} 
                        sx={{ width: '100%', borderRadius: '12px', mb: 2, cursor: 'pointer' }} 
                        onClick={() => setViewerState({ open: true, url: ev.evidence_url })}
                      />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary">
                          {ev.created_at ? new Date(ev.created_at).toLocaleString() : ''}
                        </Typography>
                        {ev.location && (
                          <Tooltip title={JSON.stringify(ev.location)}>
                            <IconButton size="small">
                              <MapPin size={14} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Box>
          )}

          {/* Action History Section */}
          <DemandActionHistory activity={activity} />

          {/* Task Invitation */}
          {isOwner && activity.invite_token && activity.status === 'open' && (
            <Box sx={{ mb: 5 }}>
              <Typography variant="h6" fontWeight={700} gutterBottom sx={{ mb: 3 }}>
                {t('work.inviteExternal', 'Convite Externo')}
              </Typography>
              <Paper 
                sx={{ 
                  p: 3, 
                  borderRadius: '16px', 
                  bgcolor: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.05)',
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: 'center',
                  gap: 3
                }}
              >
                <Box sx={{ bgcolor: 'white', p: 2, borderRadius: 2 }}>
                  <QRCodeSVG 
                    value={`${window.location.origin}/invite/task/${activity.invite_token}`} 
                    size={120} 
                  />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0, maxWidth: '100%' }}>
                  <Typography variant="body2" color="text.secondary" gutterBottom sx={{ overflowWrap: 'anywhere' }}>
                    {t('work.inviteExternalHint', 'Compartilhe este QR Code ou o link abaixo para permitir que pessoas externas se cadastrem na Tekuá e assumam esta tarefa.')}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, mt: 2, alignItems: 'flex-start', minWidth: 0 }}>
                    <Typography 
                      variant="body2" 
                      sx={{ 
                        p: 1.5, 
                        bgcolor: 'rgba(0,0,0,0.2)', 
                        borderRadius: 1, 
                        flex: 1,
                        minWidth: 0,
                        fontFamily: 'monospace',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-all'
                      }}
                    >
                      {`${window.location.origin}/invite/task/${activity.invite_token}`}
                    </Typography>
                    <Button 
                      variant="outlined" 
                      sx={{ flexShrink: 0 }}
                      onClick={() => navigator.clipboard.writeText(`${window.location.origin}/invite/task/${activity.invite_token}`)}
                    >
                      Copiar
                    </Button>
                  </Box>
                </Box>
              </Paper>
            </Box>
          )}

          {/* Actions Footer */}
          <Box sx={{ mt: 2 }}>
            {activity.status === 'open' && activity.type === 'task' && (
              <Button 
                fullWidth 
                variant="contained" 
                size="large"
                startIcon={<PlayCircle />}
                onClick={handleAction}
                disabled={actionLoading}
                sx={{ borderRadius: '16px', py: 2, fontSize: '1.1rem', fontWeight: 700 }}
              >
                {t('work.accept') || 'Assumir Tarefa'}
              </Button>
            )}

            {activity.status === 'in_progress' && isWorker && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Button 
                  fullWidth 
                  variant="contained" 
                  size="large"
                  color="warning"
                  startIcon={<CheckCircle2 />}
                  onClick={handleCompleteTask}
                  disabled={actionLoading}
                  sx={{ borderRadius: '16px', py: 2, fontSize: '1.1rem', fontWeight: 700 }}
                >
                  {t('work.completeTask') || 'Concluir Tarefa'}
                </Button>
                <Button 
                  fullWidth 
                  variant="outlined" 
                  size="large"
                  startIcon={<PaperclipIcon />}
                  onClick={() => navigate(`/tasks/${activity.id}/submit`)}
                  disabled={actionLoading}
                  sx={{ borderRadius: '16px', py: 1.5, fontWeight: 700 }}
                >
                  {t('work.attachEvidence') || 'Anexar evidência (opcional)'}
                </Button>
                <Alert severity="info" sx={{ borderRadius: '12px' }}>
                  {t('work.trustNotice')}
                </Alert>
              </Box>
            )}

            {activity.status !== 'in_progress' && activity.status !== 'open' && (isWorker || isOwner || isAdmin) && (
              <Button 
                fullWidth 
                variant="outlined" 
                size="large"
                startIcon={<PaperclipIcon />}
                onClick={() => navigate(`/tasks/${activity.id}/submit`)}
                sx={{ borderRadius: '16px', py: 1.5, fontWeight: 700 }}
              >
                {t('work.attachEvidence') || 'Anexar evidência (opcional)'}
              </Button>
            )}

            {activity.status === 'pending_validation' && canConfirm && (
              <Button 
                fullWidth 
                variant="contained" 
                size="large"
                color={isAdminForcing ? "error" : "primary"}
                startIcon={<CheckCircle2 />}
                onClick={handleAction}
                disabled={actionLoading || hasUnmetRequirements}
                sx={{ borderRadius: '16px', py: 2, fontSize: '1.1rem', fontWeight: 700 }}
              >
                {activity.user_has_confirmed 
                  ? (t('work.alreadyConfirmed') || 'Já Confirmado') 
                  : (isAdminForcing ? 'Forçar Confirmação (Admin)' : (t('work.confirm') || 'Confirmar Tarefa'))}
              </Button>
            )}

            {activity.status === 'pending_validation' && (isWorker || isOwner) && (
              <Button
                fullWidth
                variant="outlined"
                size="large"
                startIcon={requestingConfirmation ? <CircularProgress size={20} /> : <Send size={20} />}
                onClick={handleRequestConfirmation}
                disabled={requestingConfirmation || confirmationRequested}
                sx={{ borderRadius: '16px', py: 1.5, fontWeight: 700 }}
              >
                {t('work.requestConfirmation') || 'Pedir confirmação'}
              </Button>
            )}

            {activity.status === 'pending_validation' && (canConfirm || isWorker) && hasUnmetRequirements && (
              <ConfirmRequirementsList requirements={confirmRequirements} />
            )}
          </Box>
        </Paper>

        <TaskInteractions activityId={activity.id} />
      </motion.div>

      {editDialogOpen && (
        <Dialog 
          open={editDialogOpen} 
          onClose={() => !editLoading && setEditDialogOpen(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              borderRadius: '24px',
              bgcolor: 'background.paper',
              border: '1px solid rgba(255,255,255,0.05)',
              p: 2
            }
          }}
        >
          <DialogTitle sx={{ fontWeight: 700, px: 3, pt: 3 }}>
            {t('work.editTaskTitle') || 'Editar Tarefa'}
          </DialogTitle>
          <DialogContent sx={{ px: 3 }}>
            <form onSubmit={handleEditSubmit}>
              <Stack spacing={3} sx={{ mt: 1 }}>
                <TextField
                  fullWidth
                  label={t('work.title') || 'Título da Demanda'}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  variant="outlined"
                />
                <TextField
                  fullWidth
                  label={t('work.demandDescription') || 'Descrição'}
                  multiline
                  rows={4}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  required
                  variant="outlined"
                />
                <TextField
                  fullWidth
                  label={t('work.reward') || 'Valor da Recompensa (Surreal)'}
                  type="number"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                  InputProps={{ inputProps: { min: 1 } }}
                />
                <Alert severity="info">
                  O valor definido será depositado na carteira de cada um dos executores. Este valor não é dividido entre os executores; cada um recebe o valor integral.
                </Alert>
                <ProtocolSelect value={editProtocolId} onChange={setEditProtocolId} current={activity.protocol || null} />
                {activity.validation_method === 'community_consensus' && (
                  <TextField
                    fullWidth
                    label={t('work.minConfirmations') || 'Número de Confirmações'}
                    type="number"
                    value={editMinConfirmations}
                    onChange={(e) => setEditMinConfirmations(Number(e.target.value))}
                    required
                    InputProps={{ inputProps: { min: 1 } }}
                  />
                )}
                <Autocomplete
                  options={beneficiaryOptions}
                  getOptionLabel={(option) => option.full_name || option.email || ''}
                  value={beneficiaryOptions.find(m => m.id === editBeneficiaryId) || null}
                  onChange={(_, newValue) => setEditBeneficiaryId(newValue?.id || '')}
                  disabled={loadingMembers}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      variant="outlined"
                      label={t('work.beneficiary', 'Beneficiário (Opcional)')}
                      helperText={t('work.beneficiaryHelper', 'Buscar beneficiário...')}
                    />
                  )}
                />
                {isAdmin && (
                  <Autocomplete
                    multiple
                    options={members}
                    getOptionLabel={(option) => option.full_name || option.email}
                    value={members.filter(m => editExecutorIds.includes(m.id))}
                    onChange={(_, newValue) => setEditExecutorIds(newValue.map(n => n.id))}
                    disabled={loadingMembers}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        variant="outlined"
                        label={t('work.executors', 'Atribuir a Membros (Opcional)')}
                        helperText={t('work.executorHelper') || 'Deixe em branco para permitir que qualquer um assuma'}
                      />
                    )}
                    renderTags={(value, getTagProps) =>
                      value.map((option, index) => (
                        <Chip label={option.full_name || option.email} {...getTagProps({ index })} size="small" color="primary" />
                      ))
                    }
                  />
                )}
                <Box>
                  <Divider sx={{ my: 1 }} />
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                    {t('work.demandAttachments') || 'Documentos de Referência'}
                  </Typography>
                  <FileUploader 
                    onUploadComplete={setEditAttachments} 
                    maxFiles={5}
                    bucket="task-evidence"
                    existingAttachments={editAttachments}
                  />
                </Box>
              </Stack>
            </form>
          </DialogContent>
          <DialogActions sx={{ p: 3 }}>
            <Button 
              onClick={() => setEditDialogOpen(false)} 
              disabled={editLoading}
              variant="outlined"
              sx={{ borderRadius: '12px' }}
            >
              {t('common.cancel') || 'Cancelar'}
            </Button>
            <Button 
              onClick={handleEditSubmit} 
              variant="contained" 
              color="primary"
              disabled={editLoading}
              startIcon={editLoading ? <CircularProgress size={20} /> : undefined}
              sx={{ borderRadius: '12px', px: 3 }}
            >
              {t('common.save') || 'Salvar'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={4000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={() => setSnackbarOpen(false)} 
          severity={snackbarSeverity} 
          sx={{ width: '100%', borderRadius: '12px' }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>

      <EvidenceViewerModal 
        open={viewerState.open}
        evidenceUrl={viewerState.url}
        onClose={() => setViewerState({ open: false, url: null })}
      />
    </Container>
  );
};

export default TaskDetail;
