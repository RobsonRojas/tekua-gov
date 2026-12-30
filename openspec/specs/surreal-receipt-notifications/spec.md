# surreal-receipt-notifications Specification

## Purpose
Permite que todos os membros cadastrados recebam notifica��es no aplicativo e por email quando outro membro recebe surreais, incentivando reconhecimento social e engajamento comunit�rio.
## Requirements
### Requirement: Broadcast de recibo de Surreais sem e-mail
O sistema SHALL avisar os membros, no app e por push, quando um membro recebe Surreais em uma transferência, e MUST NOT enviar e-mail.

#### Scenario: Aviso no app
- **WHEN** uma transação com `from_id` preenchido (não é emissão) é criada
- **THEN** o sistema SHALL criar um aviso do tipo `surreal_receipt` para cada membro, exceto remetente e destinatário

#### Scenario: Dados estruturados
- **WHEN** um aviso `surreal_receipt` é criado
- **THEN** ele SHALL incluir `transactionId`, `amount`, `senderName`, `recipientName`, `description` e `createdAt`

#### Scenario: Entrega sem e-mail
- **WHEN** um aviso `surreal_receipt` é criado
- **THEN** o sistema SHALL enviar push aos dispositivos inscritos desses membros, sem enviar e-mail

### Requirement: Recibo compartilhado aberto pelo aviso
O sistema SHALL abrir a página de recibo compartilhado quando o aviso ou o push do recibo é acionado.

#### Scenario: Aviso no app
- **WHEN** um membro clica em um aviso `surreal_receipt`
- **THEN** o app SHALL navegar para `/share/surreal/:transactionId`

#### Scenario: Push
- **WHEN** um membro toca no push do recibo
- **THEN** o app SHALL abrir `/share/surreal/:transactionId`

