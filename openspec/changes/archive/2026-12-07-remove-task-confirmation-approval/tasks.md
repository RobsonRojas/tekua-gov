## 1. Banco de Dados (Migrations e RPCs)

- [x] 1.1 Criar migration em `supabase/migrations/` com a RPC `public.complete_activity(p_activity_id UUID)` que valida executor/admin e `status = 'in_progress'`, atualiza para `completed` e executa `fn_payout_activity(p_activity_id)` atomicamente.
- [x] 1.2 Atualizar `public.submit_activity` na migration para inserir o registro diretamente com `status = 'completed'` e executar `fn_payout_activity(v_new_id)` imediatamente após a eventual reserva de Surreais e inserção de evidência.
- [x] 1.3 Adicionar bloco idempotente na migration para finalizar atividades eventualmente em `pending_validation` (atualizar para `completed` e executar `fn_payout_activity`).

## 2. Backend (Edge Function `api-work`)

- [x] 2.1 Atualizar `supabase/functions/api-work/taskCompletion.ts` e `index.ts` para que `completeTask` / `submitProof` concluam diretamente para `completed` (invocando `complete_activity` após registro opcional de evidência).
- [x] 2.2 Remover os handlers `confirmActivity` e `requestConfirmation` (e referências não utilizadas a `confirmationRecipients.ts`) de `supabase/functions/api-work/index.ts`.
- [x] 2.3 Garantir que `createActivity` e `updateActivity` em `supabase/functions/api-work/index.ts` não dependam de `min_confirmations` da UI (mantendo compatibilidade com a RPC).

## 3. Frontend (Mural, Detalhes, Cards e Formulários)

- [x] 3.1 Remover a coluna `pending_validation` ("Para Validar") de `src/pages/WorkWall.tsx` e ajustar o drag-and-drop para concluir diretamente de `in_progress` para `completed` via `completeTask`.
- [x] 3.2 Remover botões de confirmação/aprovação ("Aprovar Trabalho", "Confirmar Tarefa", "Pedir confirmação"), barra de progresso de confirmações, `ConfirmRequirementsList` e campo `min_confirmations` do modal de edição em `src/pages/TaskDetail.tsx` (e remover `ConfirmRequirementsList.tsx` / `confirmRequirements.ts` se não houver outro uso).
- [x] 3.3 Remover ações e indicadores de confirmação/validação pendente em `src/components/ActivityCard.tsx` e `src/components/ContributionCard.tsx` (caso aplicável).
- [x] 3.4 Remover configuração de `min_contribution_confirmations` de `src/pages/AdminPanel.tsx` e atualizar textos/avisos de validação/aprovação em `src/pages/RegisterWork.tsx`, `src/pages/CreateTask.tsx`, `src/pages/CreateDemand.tsx` e nos arquivos `src/locales/pt/translation.json` e `src/locales/en/translation.json`.

## 4. Testes e Validação de Build

- [x] 4.1 Atualizar testes unitários existentes (`TaskDetail*.test.tsx`, `WorkWall*.test.tsx`, `SubmitTaskProof.test.tsx`, `apiWorkCompletion.test.ts`, `ConfirmationNotices.test.tsx`, `ConfirmRequirementsList.test.tsx`, etc.) para refletir a conclusão e pagamento diretos sem etapa de confirmação/aprovação.
- [x] 4.2 Executar a suíte de testes (`npm test` / `vitest`) e verificar que todos os testes passam.
- [x] 4.3 Executar validação de build e tipos (`npm run typecheck` e `npm run build`) garantindo que o projeto compila sem erros.
