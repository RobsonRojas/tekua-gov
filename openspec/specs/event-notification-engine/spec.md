# event-notification-engine Specification

## Purpose
TBD - created by archiving change task-demand-creation-notify-members. Update Purpose after archive.
## Requirements
### Requirement: Centralized Event Mapping
O sistema SHALL possuir um mecanismo centralizado para mapear eventos ocorridos no banco de dados para notificações específicas.

#### Scenario: Mapping Task Created Event
- **WHEN** um evento de inserção ocorre na tabela de demandas (`demands`).
- **THEN** o motor de notificações SHALL identificar todos os membros ativos e enfileirar notificações push e email para cada um.

#### Scenario: Mapping Task Claimed Event
- **WHEN** o campo `worker_id` de uma tarefa é atualizado (tarefa assumida).
- **THEN** o motor de notificações SHALL disparar um alerta para o criador da demanda (`creator_id`).

#### Scenario: Mapping Task Submission Event
- **WHEN** o status de uma tarefa muda para `pending_validation`.
- **THEN** o motor de notificações SHALL disparar alertas para o solicitante e para o grupo de validadores.

### Requirement: Despacho de Eventos Assíncrono e Resiliente
O sistema SHALL disparar notificações baseadas em eventos de banco de dados de forma assíncrona e resiliente a falhas de infraestrutura.

#### Scenario: Falha de Configuração de Notificação
- **WHEN** ocorre um evento de governança (ex: criação de demanda) mas as chaves de API de notificação não estão configuradas no banco de dados.
- **THEN** o sistema SHALL permitir que a transação de governança seja concluída com sucesso e registrar um aviso no log do banco de dados, priorizando a disponibilidade da funcionalidade principal sobre a entrega da notificação.

### Requirement: Remetente Oficial
O sistema SHALL usar `gov@tekua.com.br` como o endereço de email de remetente para todas as notificações disparadas pelo motor de notificações.

#### Scenario: Envio de Notificação por Email
- **WHEN** o motor de notificações despacha um email via provedor externo (ex: Resend)
- **THEN** o cabeçalho `from` SHALL estar configurado como `gov@tekua.com.br`, mantendo o nome "Tekuá Governança" como identificador visual.

### Requirement: Notificação de Pedido de Confirmação de Demanda
O motor de notificações (`notify-engine`) SHALL processar o evento `activity.confirmation_requested` para notificar validadores elegíveis via e-mail e push/in-app notification sobre uma demanda aguardando sua validação.

#### Scenario: Disparo de evento de pedido de confirmação
- **WHEN** o motor de notificações recebe o evento `activity.confirmation_requested` com o identificador da atividade e a lista de destinatários elegíveis
- **THEN** o sistema SHALL enviar e-mail para cada destinatário com o título da atividade e um link direto para a página de confirmação da demanda
- **AND** o sistema SHALL registrar a notificação no banco de dados para a central de notificações do usuário
- **AND** o sistema SHALL despachar notificação push via Web Push para os dispositivos inscritos dos destinatários.

### Requirement: Autenticação do Motor de Notificações
O motor de notificações SHALL processar somente chamadas com credencial de servidor válida. Chamadas sem credencial, com chave anônima ou com token de usuário MUST ser recusadas sem enviar nada.

#### Scenario: Chamada anônima
- **WHEN** o motor recebe uma requisição sem credencial ou com a chave anônima
- **THEN** responde 401 e não cria aviso, e-mail nem push

#### Scenario: Chamada interna
- **WHEN** um serviço do sistema ou um gatilho do banco envia a credencial de servidor
- **THEN** o evento é processado

### Requirement: Entrega de Eventos Originados no Banco
Eventos de atividades e de recibo de Surreais SHALL chegar ao motor de notificações, e cada destinatário SHALL receber um único aviso no app por evento.

#### Scenario: Demanda assumida
- **WHEN** uma demanda é assumida
- **THEN** o solicitante recebe um push e exatamente um aviso no app

#### Scenario: Conclusão direta
- **WHEN** uma demanda em andamento é concluída
- **THEN** os executores recebem o aviso de conclusão

#### Scenario: Contribuição registrada
- **WHEN** alguém registra um trabalho já concluído
- **THEN** ele não é anunciado aos membros como nova demanda

#### Scenario: Configuração ausente
- **WHEN** o endereço ou a credencial do motor não estão configurados no banco
- **THEN** a transação é concluída e um alerta é registrado

