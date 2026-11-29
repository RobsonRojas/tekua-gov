## ADDED Requirements

### Requirement: Notificação de Pedido de Confirmação de Demanda
O motor de notificações (`notify-engine`) SHALL processar o evento `activity.confirmation_requested` para notificar validadores elegíveis via e-mail e push/in-app notification sobre uma demanda aguardando sua validação.

#### Scenario: Disparo de evento de pedido de confirmação
- **WHEN** o motor de notificações recebe o evento `activity.confirmation_requested` com o identificador da atividade e a lista de destinatários elegíveis
- **THEN** o sistema SHALL enviar e-mail para cada destinatário com o título da atividade e um link direto para a página de confirmação da demanda
- **AND** o sistema SHALL registrar a notificação no banco de dados para a central de notificações do usuário
- **AND** o sistema SHALL despachar notificação push via Web Push para os dispositivos inscritos dos destinatários.
