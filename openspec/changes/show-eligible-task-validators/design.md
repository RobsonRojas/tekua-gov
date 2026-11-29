## Context

Atualmente, `ConfirmRequirementsList` exibe uma lista estática baseada em chaves (`notExecutor` e `notConfirmedYet`). Quando o requisito `notExecutor` não é atendido, o texto padrão é "Outra pessoa que não executou a tarefa precisa confirmar". No entanto, a tarefa possui metadados cruciais:
- `validation_method`: `requester_approval` ou `community_consensus`.
- `requester`: objeto com nome/avatar do solicitante/beneficiário (ou 'Tekuá' / comunidade).
- `executors` / `executor_ids`: quem executou a tarefa.

Veja `proposal.md` e a delta spec `specs/community-validation/spec.md`.

## Goals / Non-Goals

**Goals:**
- Contextualizar o requisito `notExecutor` para informar quem é a pessoa elegível que deve validar a tarefa registrada:
  - Se `requester_approval`: informar que a confirmação cabe ao solicitante/beneficiário, exibindo explicitamente o nome deste (e que administradores também podem aprovar).
  - Se `community_consensus`: esclarecer que a validação pode ser feita por qualquer outro membro da comunidade que não participou da execução.
- Permitir que `ConfirmRequirementsList` receba informações contextuais (ou passe a receber uma mensagem customizada / parâmetros de interpolação i18n como `requesterName`).
- Manter compatibilidade com testes existentes e a interface limpa e intuitiva.

**Non-Goals:**
- Não alterar as regras de segurança ou RPC do backend (`confirm_activity`). A checagem de autorização no banco já funciona conforme esperado.
- Não introduzir fluxos complexos de notificação ou automação além da apresentação visual e semântica clara.

## Decisions

1. **Passagem de parâmetros em `ConfirmRequirement` ou via props de `ConfirmRequirementsList`:**
   - Adicionar parâmetros opcionais em `ConfirmRequirement` (ex.: `params?: Record<string, any>`, `validationMethod?: string`, `requesterName?: string`) ou passar o contexto da atividade para `ConfirmRequirementsList` e `getConfirmRequirements`.
   - *Decisão:* Em `ConfirmRequirement`, suportar uma propriedade opcional `labelKey` ou `params: { requesterName?: string }`, ou estender `ConfirmRequirementKey` ou mensagem renderizada. Em `ConfirmRequirementsList`, usar `t('work.confirmRequirements.notExecutorRequester', { requester: requesterName })` quando for `requester_approval`, e `t('work.confirmRequirements.notExecutorCommunity')` quando for `community_consensus`.
   - *Alternativa considerada:* Criar outro componente separado. Rejeitada porque `ConfirmRequirementsList` já é o local padrão de checklist de validação abaixo do botão.

2. **Textos e i18n:**
   - Em português:
     - `notExecutorRequester`: `"Apenas o solicitante/beneficiário ({{requester}}) ou um administrador pode confirmar"`
     - `notExecutorCommunity`: `"Outro membro da comunidade que não executou a tarefa precisa confirmar"`
   - Em inglês:
     - `notExecutorRequester`: `"Only the requester ({{requester}}) or an admin can confirm"`
     - `notExecutorCommunity`: `"Another community member who didn't work on the task needs to confirm"`

## Risks / Trade-offs

- [Risk] Nome do solicitante pode estar ausente ou nulo se a tarefa não tiver `requester` carregado.
  → Mitigação: Fallback gracioso para 'Tekuá', 'Solicitante' ou texto genérico.
- [Risk] Regressão em testes existentes de `ConfirmRequirementsList` e `TaskDetail`.
  → Mitigação: Atualizar mocks nos testes e manter o fallback padrão caso parâmetros não sejam passados.
