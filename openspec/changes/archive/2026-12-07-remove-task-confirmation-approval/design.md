## Context

Ver `proposal.md` para motivação e escopo. Atualmente o sistema utiliza o status `pending_validation` e a tabela `activity_confirmations` (além da RPC `confirm_activity` e das ações `confirmActivity` / `requestConfirmation` na Edge Function `api-work`) como etapa obrigatória antes da transição para `completed` e da chamada a `fn_payout_activity(p_activity_id)`. Além disso, o mecanismo de reserva de Surreais (`surreal_reservations`, introduzido em `20261102000000_surreal_reservations.sql`) reserva o saldo do beneficiário membro na criação da demanda (`create_activity_with_reservation`) ou no registro de trabalho (`submit_activity`) e o consome dentro de `fn_payout_activity`.

## Goals / Non-Goals

**Goals:**
- Eliminar o estado `pending_validation` do fluxo de trabalho ativo de tarefas (`type = 'task'`) e contribuições (`type = 'contribution'`).
- Garantir que a conclusão de uma tarefa (`completeTask` / `submitProof`) e o registro de trabalho (`submitActivity` / `submit_activity`) sejam atômicos: atualização de status para `completed` + execução imediata de `fn_payout_activity`.
- Remover da interface do usuário todas as colunas, botões, barras de progresso, listas de requisitos e configurações relacionadas a confirmações, aprovações de trabalho e pedidos de confirmação.
- Preservar integralmente o sistema de reservas de Surreais (`surreal_reservations`), garantindo que o saldo reservado seja consumido imediatamente no momento da conclusão/registro.

**Non-Goals:**
- Remover o histórico de auditoria ou registros passados de `activity_confirmations` já existentes no banco (apenas deixarão de ser criados no fluxo ativo; o histórico de ações pode continuar exibindo confirmações legadas se existirem, ou omitir apenas ações futuras).
- Alterar o fluxo de auditoria de pagamentos em `AdminTreasury` / `PayoutAudit` (`auditPayout`), caso seja independente de `pending_validation` — a menos que dependa de `pending_validation`.
- Remover o enum `pending_validation` do tipo `activity_status` no PostgreSQL (alterar `DROP VALUE` em enum no Postgres é destrutivo/complexo; basta não utilizá-lo mais e migrar linhas pendentes).

## Decisions

### 1. Conclusão atômica de tarefas via RPC `complete_activity` (ou atualização em `taskCompletion.ts` + RPC)
- **Decisão**: Criar uma RPC `public.complete_activity(p_activity_id UUID)` (ou atualizar o fluxo em `api-work` para chamar uma RPC `SECURITY DEFINER` após o registro de evidências opcionais) que, com `FOR UPDATE` na linha de `activities`:
  1. Verifica que o usuário autenticado é executor (`worker_id` ou em `executor_ids`) ou administrador;
  2. Verifica que `status = 'in_progress'`;
  3. Atualiza `status = 'completed'`, `updated_at = NOW()`;
  4. Executa `PERFORM public.fn_payout_activity(p_activity_id);` na mesma transação.
- **Alternativa considerada**: Fazer `UPDATE activities SET status = 'completed'` direto via PostgREST em `taskCompletion.ts` e depois chamar outra RPC para pagamento. **Rejeitada** porque separaria a mudança de status do pagamento em duas transações, criando risco de inconsistência caso o pagamento falhe após o status já estar `completed`.

### 2. Registro direto de trabalho em `submit_activity`
- **Decisão**: Atualizar a RPC `public.submit_activity` para inserir a atividade diretamente com `status = 'completed'::activity_status` (em vez de `'pending_validation'`) e, na mesma transação (após `reserve_surreais`, se `p_requester_id IS NOT NULL`, e inserção de evidência opcional), executar `PERFORM public.fn_payout_activity(v_new_id);`.
- **Alternativa considerada**: Manter `submit_activity` inserindo `pending_validation` e chamar `confirm_activity` logo em seguida na Edge Function. **Rejeitada** por ser um workaround frágil, não atômico e que manteria dependência da RPC de confirmação.

### 3. Tratamento de `confirmActivity` e `requestConfirmation` na Edge Function `api-work`
- **Decisão**: Remover os handlers `confirmActivity` e `requestConfirmation` (e o módulo `confirmationRecipients.ts` se não houver outro uso) da Edge Function `api-work`, bem como remover o acionamento de `confirm_activity` no frontend. No banco, manter ou deprecar `confirm_activity` sem uso ativo (ou revogar/remover se não houver referências).
- **Racional**: Evita código morto e garante que nenhum cliente antigo consiga disparar fluxos de confirmação removidos.

### 4. Kanban de 3 colunas no `WorkWall`
- **Decisão**: Remover a coluna `pending_validation` ("Para Validar") de `WorkWall.tsx`, mantendo `open` ("Abertas"), `in_progress` ("Em Execução") e `completed` ("Concluídas"). O drag-and-drop de `in_progress` diretamente para `completed` passa a invocar `completeTask` (concluindo e pagando em um único passo).

### 5. Limpeza de formulários e configurações de governança
- **Decisão**:
  - Remover `min_confirmations` dos formulários de edição (`TaskDetail.tsx`), criação (`CreateTask.tsx`, `CreateDemand.tsx`) e configuração no `AdminPanel.tsx` (`min_contribution_confirmations`). No backend (`createActivity` / `updateActivity`), manter `p_min_confirmations` com valor padrão `1` (ou opcional) na chamada à RPC para não quebrar assinaturas existentes sem necessidade.
  - Remover `ConfirmRequirementsList` e `confirmRequirements.ts` da exibição de detalhes da tarefa.
  - Atualizar os textos de aviso em `RegisterWork.tsx` e `TaskDetail.tsx` (i18n `pt` e `en`) para refletir que o trabalho é concluído e pago imediatamente, sem etapa de validação/aprovação.

## Risks / Trade-offs

- **Atividades atualmente em `pending_validation` no banco de produção** → **Mitigação**: Na nova migration SQL, incluir um bloco `DO $$ ... END $$` idempotente que localize todas as `activities` com `status = 'pending_validation'`, atualize para `'completed'` e execute `fn_payout_activity(id)` para cada uma, garantindo que nenhuma tarefa ou reserva de Surreal fique travada após o deploy.
- **Execução de pagamento sem revisão prévia** → **Mitigação**: Alinhado à decisão de negócio (confiança mútua). Administradores continuam podendo editar/excluir atividades ou ajustar carteiras caso necessário, e evidências opcionais continuam podendo ser anexadas antes ou depois da conclusão.
- **Quebra de testes unitários existentes** → **Mitigação**: Atualizar todos os testes em `src/` e `supabase/functions/api-work/` que assumem transição para `pending_validation` ou presença da coluna/botões de confirmação, e validar o build (`npm run build`, `npm run typecheck`, `npm test`).

## Migration Plan

1. Aplicar migration SQL atualizando `submit_activity`, criando/atualizando `complete_activity` com `fn_payout_activity` e finalizando eventuais registros em `pending_validation`.
2. Atualizar e implantar a Edge Function `api-work` (`taskCompletion.ts`, `index.ts`).
3. Atualizar o frontend (`WorkWall`, `TaskDetail`, `ActivityCard`, formulários, `AdminPanel`, traduções e testes) e validar build e suíte de testes.
