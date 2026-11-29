## Context

Quando uma atividade ou demanda é registrada e está aguardando validação (`pending_validation`), o executor e o requisitante visualizam os detalhes na página `TaskDetail`. Veja `proposal.md` para a motivação.

Atualmente, o fluxo de notificações do sistema é centralizado na Edge Function `notify-engine`, que aceita `{ event, payload }`, busca os perfis dos destinatários, insere registros na tabela `notifications`, envia Web Push (via VAPID) e envia e-mails (via Resend, quando configurado). 
A Edge Function `api-work` gerencia as operações sobre atividades (como `claimTask`, `completeTask`, `confirmActivity`).

## Goals / Non-Goals

**Goals:**
- Adicionar uma ação no frontend em `TaskDetail`: um botão "Pedir confirmação" visível quando `activity.status === 'pending_validation'` e o usuário for executor (`isWorker`) ou o solicitante (`isOwner`).
- Adicionar a ação `requestConfirmation` na Edge Function `api-work` que:
  1. Verifica se o usuário autenticado tem permissão para solicitar confirmação para a atividade (`isWorker` ou `isOwner`).
  2. Verifica se a atividade está em `pending_validation`.
  3. Identifica os validadores elegíveis:
     - Se `activity.validation_method === 'requester_approval'`: o `requester_id` e administradores do sistema.
     - Se `activity.validation_method === 'community_consensus'`: todos os membros da comunidade, exceto os que participaram da execução (`executor_ids` e `worker_id`) e exceto quem já confirmou (`confirmations.user_id`).
  4. Dispara a chamada ao `notify-engine` com o evento `activity.confirmation_requested` com os destinatários identificados.
- Tratar o evento `activity.confirmation_requested` em `notify-engine` com templates adequados (e-mail, push e notificação in-app).
- Fornecer feedback claro ao usuário (loading state, feedback de sucesso via toast/alert).

**Non-Goals:**
- Não alterar as regras de validação ou de permissão do backend para confirmação (`confirm_activity`).
- Não reescrever o sistema de mensageria ou provedor de e-mail.

## Decisions

1. **Localização do Botão na Interface:**
   - O botão "Pedir confirmação" será exibido na seção de ações da demanda em `TaskDetail`, ao lado ou abaixo das ações principais quando a tarefa estiver em `pending_validation`.
   - Terá ícone intuitivo (ex: `Send` ou `Bell` de Lucide) e estilo secundário/destacado (ex: `Button variant="outlined"` ou `variant="contained"` com cor temática) para não competir com a ação direta de confirmação caso o usuário também seja elegível para confirmar (ex: solicitante).

2. **Prevenção de Abuso / Rate Limiting Simples:**
   - O botão ficará em estado de loading durante o envio e, após o envio, pode exibir estado de "Confirmação Solicitada" ou desabilitar temporariamente na sessão para evitar múltiplos cliques seguidos.
   - Na Edge Function, checa-se que há validadores elegíveis antes de disparar as mensagens.

3. **Template de Mensagem:**
   - **Assunto de Email:** `Confirmação Solicitada: ${title}` / `Confirmation Requested: ${title}`
   - **Corpo do Email:** `Um trabalho foi concluído e aguarda sua confirmação: "${title}". Acesse para validar e liberar a recompensa.`
   - **Push Notification:** Título: `Confirmação de Tarefa`, Mensagem: `${title}`.
   - **Link:** `/tasks/${activity.id}`.

## Risks / Trade-offs

- [Risk] Falha temporária no envio de e-mails via Resend.
  → Mitigação: `notify-engine` já possui tratamento com `deliverEach` e fallback assíncrono para garantir que notificações in-app e push continuem sendo entregues mesmo se o envio de e-mail falhar.
- [Risk] Quantidade de membros alta em `community_consensus`.
  → Mitigação: O `notify-engine` já gerencia listas de membros (como em `activity.created` e `governance.agenda_created`).
