## Why

Quando uma demanda ou tarefa registrada é concluída e entra em estado de validação (`pending_validation`), o executor e solicitante dependem de outros membros para confirmar a conclusão e liberar a recompensa. Atualmente, os membros podem demorar a visualizar a demanda no mural de trabalhos ou na lista de validações pendentes. 

Para agilizar o processo e engajar os membros validadores, deve haver uma ação explícita de "Pedir confirmação" (Request Confirmation) na tela da demanda/tarefa, que dispara uma notificação (push / no aplicativo) e um e-mail para os membros da comunidade elegíveis a confirmar a demanda.

## What Changes

- **Interface da Demanda / Tarefa (`TaskDetail`):**
  - Adicionar um botão de ação "Pedir confirmação" visível quando a atividade estiver em `pending_validation` (disponível para o executor ou requisitante da tarefa).
  - Incluir feedback de envio com controle de estado e prevenção de spam (ex: desabilitar temporariamente ou feedback de sucesso).
- **Backend / Edge Functions (`api-work` e `notify-engine`):**
  - Adicionar a ação `requestConfirmation` em `api-work` recebendo `activityId`.
  - A ação valida a permissão do solicitante (deve ser o executor ou o requisitante da atividade e a atividade deve estar em `pending_validation`).
  - Determinar os destinatários elegíveis:
    - Se `requester_approval`: o solicitante/beneficiário (`requester_id`) e administradores do sistema.
    - Se `community_consensus`: todos os membros da comunidade ativos, excluindo os executores da tarefa (`executor_ids` e `worker_id`) e quem já confirmou.
  - Disparar evento para o `notify-engine` (ou função equivalente de mensageria) para envio de notificação push/in-app e e-mail com link direto para a demanda/tarefa.
- **Internacionalização (i18n):**
  - Textos em português e inglês para o botão "Pedir confirmação", avisos de sucesso/erro e modelos de e-mail e push notification.

## Capabilities

### Modified Capabilities
- `community-validation`: Adicionar especificação de solicitação ativa de confirmação ("Pedir confirmação") pelo executor ou requisitante, notificando validadores elegíveis por e-mail e notificação push/in-app.
- `event-notification-engine`: Suportar o evento de notificação `activity.confirmation_requested` com disparo multicanal (push, e-mail e notificação interna) para membros validadores elegíveis.

## Impact

- `src/pages/TaskDetail.tsx`: inclusão do botão e disparo da ação via `apiClient`.
- `supabase/functions/api-work/index.ts`: novo endpoint de ação `requestConfirmation`.
- `supabase/functions/notify-engine/index.ts`: novo evento `activity.confirmation_requested` com template de e-mail e notificação.
- `src/locales/pt/translation.json` e `src/locales/en/translation.json`: chaves i18n para botão, toasts e mensagens.
- Testes unitários no frontend e backend.
