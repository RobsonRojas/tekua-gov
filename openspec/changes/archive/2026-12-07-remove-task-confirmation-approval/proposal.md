## Why

Atualmente, tarefas, demandas e registros de trabalho concluídos no Portal Tekuá passam por uma etapa intermediária de validação (`pending_validation`), exigindo aprovação do solicitante/administrador (`requester_approval`) ou confirmações da comunidade (`community_consensus`) antes de serem concluídos e remunerados em Surreais. Esse fluxo adiciona atrito operacional e atrasa o reconhecimento do trabalho realizado. Removendo a etapa de confirmação e aprovação, a conclusão declarada pelo executor ou o registro de trabalho passa a concluir a atividade e efetuar o pagamento imediatamente, fortalecendo a autonomia e a agilidade com base no princípio de confiança mútua.

## What Changes

- **BREAKING**: Remoção da etapa intermediária `pending_validation` do fluxo de tarefas, demandas e registros de trabalho (`contributions`).
- **Conclusão direta de tarefas e demandas (`type = 'task'`)**: Ao concluir uma tarefa em andamento (`in_progress`), o status passa diretamente para `completed` e o pagamento (`fn_payout_activity`) é executado imediatamente, consumindo a reserva de Surreais (quando houver beneficiário membro) ou emitindo da Tesouraria (quando for comunidade).
- **Registro direto de trabalho (`type = 'contribution'`)**: Ao registrar trabalho via `submitActivity` / `submit_activity`, a atividade é criada diretamente com status `completed` e o pagamento é executado imediatamente.
- **Remoção de fluxos e UI de confirmação/aprovação**:
  - Remoção da coluna "Para Validar" (`pending_validation`) do Mural de Trabalho (`WorkWall`), mantendo as colunas `open`, `in_progress` e `completed`.
  - Remoção de botões e fluxos de "Aprovar Trabalho", "Confirmar Tarefa", "Pedir confirmação" (`confirmActivity`, `requestConfirmation`), barras de progresso de confirmações (`confirmCount / threshold`) e lista de requisitos de confirmação (`ConfirmRequirementsList`).
  - Remoção de configurações e avisos sobre número mínimo de confirmações (`min_confirmations` / `min_contribution_confirmations`) nos formulários de criação, edição e painel administrativo.
- **Migração de banco de dados**: Atualização das RPCs (`submit_activity`, criação/conclusão de tarefas, pagamento imediato) e tratamento de registros eventualmente estacionados em `pending_validation`.

## Capabilities

### New Capabilities
<!-- Nenhuma nova capability separada; a alteração modifica diretamente os fluxos existentes de tarefas, demandas e validação. -->

### Modified Capabilities
- `task-execution`: Tarefas em execução passam diretamente de `in_progress` para `completed` ao serem concluídas (via detalhe da tarefa ou Mural de Trabalho), disparando o pagamento imediato sem etapa de `pending_validation`.
- `gift-economy-tasks`: O pagamento virtual (`Wallet`) passa a ocorrer imediatamente na conclusão da tarefa pelo executor ou no registro do trabalho, sem aguardar confirmação do requisitante ou administrador.
- `community-validation`: Remoção dos requisitos de confirmação por pares (`community_consensus`), aprovação do requisitante (`requester_approval`), RPC `confirm_activity` no fluxo ativo e lista de requisitos para confirmar tarefa.
- `demand-multi-executors`: Notificação e pagamento de múltiplos executores passam a ocorrer imediatamente na conclusão da demanda, sem etapa intermediária de confirmação.

## Impact

- **Banco de Dados / Migrations (`supabase/migrations/`)**: Nova migration atualizando `submit_activity`, criando/atualizando RPC de conclusão direta com `fn_payout_activity`, e tratando registros legados em `pending_validation`.
- **Edge Functions (`supabase/functions/api-work/`)**: Atualização de `taskCompletion.ts` e `index.ts` (`completeTask`, `submitProof`, `createActivity`, `submitActivity`), além da remoção/desativação de `confirmActivity`, `requestConfirmation` e `confirmationRecipients.ts`.
- **Frontend (`src/`)**: `WorkWall.tsx`, `TaskDetail.tsx`, `ActivityCard.tsx`, `CreateTask.tsx`, `CreateDemand.tsx`, `RegisterWork.tsx`, `SubmitTaskProof.tsx`, `AdminPanel.tsx`, `DemandActionHistory.tsx`, `ConfirmRequirementsList.tsx`, `confirmRequirements.ts`, traduções (`pt`/`en`) e testes unitários/E2E associados.
