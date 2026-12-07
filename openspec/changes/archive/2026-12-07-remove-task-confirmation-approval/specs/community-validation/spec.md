## REMOVED Requirements

### Requirement: Validação Social de Contribuições
**Reason**: A etapa de confirmação por consenso comunitário (`community_consensus`) e aprovação do requisitante (`requester_approval`) foi removida para eliminar atrito operacional e efetuar a conclusão e o pagamento imediatamente com base na declaração do executor.
**Migration**: Trabalhos registrados via `submitActivity` e tarefas concluídas via `completeTask` passam diretamente para `completed` com pagamento imediato. Registros existentes em `pending_validation` devem ser migrados/concluídos na migration correspondente.

### Requirement: Centralized Validation RPC
**Reason**: O fluxo de confirmação (`confirmActivity` / `confirm_activity`) deixa de existir no fluxo ativo de tarefas, demandas e contribuições.
**Migration**: A conclusão direta de tarefas (`complete_task` / `completeTask`) e o registro direto (`submit_activity`) passam a executar `fn_payout_activity` atomicamente no banco de dados.

### Requirement: Validação Baseada em Confiança Mútua
**Reason**: A confiança mútua passa a ser aplicada diretamente na declaração do executor/membro, sem necessidade de etapa intermediária de validação social ou aprovação do requisitante.
**Migration**: Opcionalidade de evidência e conclusão imediata são mantidas nos requisitos de `task-execution` e `gift-economy-tasks`.

### Requirement: Lista de requisitos para confirmar tarefa
**Reason**: Como não há mais botão nem etapa de confirmação de tarefas ou demandas, a lista de requisitos de confirmação (`ConfirmRequirementsList`) não tem mais finalidade.
**Migration**: Remover o componente de lista de requisitos de confirmação e os utilitários exclusivos dessa verificação na página de detalhes da tarefa.
