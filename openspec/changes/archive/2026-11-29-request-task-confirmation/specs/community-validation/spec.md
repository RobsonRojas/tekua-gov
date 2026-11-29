## ADDED Requirements

### Requirement: Solicitação Ativa de Confirmação de Demanda
O sistema SHALL disponibilizar uma ação de "Pedir confirmação" na página de detalhes de uma demanda ou tarefa (`TaskDetail`) que se encontre no estado `pending_validation`.
Essa ação SHALL estar disponível para os executores (`worker_id` e membros em `executor_ids`) ou para o solicitante (`requester_id`) da atividade.
Ao acionar a ação, o sistema SHALL acionar o serviço de notificações para enviar um e-mail e uma notificação (push e in-app) para todos os validadores elegíveis a confirmar a demanda.

#### Scenario: Executor solicita confirmação em tarefa com consenso comunitário
- **WHEN** uma tarefa em `pending_validation` com `validation_method = community_consensus` é visualizada por um de seus executores
- **AND** o executor aciona o botão "Pedir confirmação"
- **THEN** o sistema SHALL disparar notificações e e-mails para os membros da comunidade elegíveis (excluindo os executores da tarefa e usuários que já confirmaram)
- **AND** o sistema SHALL exibir feedback visual de que o pedido de confirmação foi enviado com sucesso.

#### Scenario: Executor solicita confirmação em tarefa com aprovação do solicitante
- **WHEN** uma tarefa em `pending_validation` com `validation_method = requester_approval` é visualizada por um de seus executores
- **AND** o executor aciona o botão "Pedir confirmação"
- **THEN** o sistema SHALL disparar notificação e e-mail direcionados ao solicitante/beneficiário (`requester_id`) e administradores da plataforma
- **AND** o sistema SHALL exibir feedback visual de sucesso.

#### Scenario: Usuário não autorizado tenta pedir confirmação
- **WHEN** um usuário que não é executor nem requisitante da atividade tenta acionar a ação de pedir confirmação
- **THEN** o sistema SHALL rejeitar a solicitação com erro de autorização apropriado.

#### Scenario: Tarefa não está aguardando validação
- **WHEN** uma tarefa com status diferente de `pending_validation` recebe uma solicitação de pedir confirmação
- **THEN** o botão de pedir confirmação NÃO SHALL estar visível na interface
- **AND** qualquer tentativa de acionar a ação via API SHALL ser rejeitada.
