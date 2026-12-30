## REMOVED Requirements

### Requirement: Broadcast de notifica��o quando surreais s�o recebidos
**Reason**: O recibo de Surreais deixou de enviar e-mail, para conter o volume.
**Migration**: Substituído pelos requisitos adicionados abaixo (push e aviso no app).

### Requirement: Notifica��o aponta para p�gina de recibo compartilhado
**Reason**: O recibo de Surreais deixou de enviar e-mail, para conter o volume.
**Migration**: Substituído pelos requisitos adicionados abaixo (push e aviso no app).

## ADDED Requirements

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
