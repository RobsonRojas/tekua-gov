## ADDED Requirements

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
