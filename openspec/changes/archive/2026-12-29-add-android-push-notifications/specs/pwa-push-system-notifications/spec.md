## ADDED Requirements

### Requirement: Persistência da Inscrição Push
O sistema SHALL persistir a inscrição push do dispositivo vinculada ao usuário autenticado e SHALL usá-la no envio. Registrar novamente a mesma inscrição MUST NOT gerar erro nem duplicata.

#### Scenario: Primeira ativação
- **WHEN** o usuário concede a permissão de notificações
- **THEN** a inscrição é salva e um envio posterior chega ao dispositivo

#### Scenario: Registro repetido
- **WHEN** o mesmo usuário registra a mesma inscrição outra vez
- **THEN** a operação tem sucesso e continua existindo um único registro

#### Scenario: Falha ao salvar
- **WHEN** a inscrição não pode ser salva
- **THEN** o usuário vê a mensagem de erro e pode tentar novamente

### Requirement: Renovação Automática da Inscrição
O sistema SHALL registrar a inscrição, sem novo pedido de permissão, quando um usuário autenticado abre o app em um dispositivo com permissão já concedida.

#### Scenario: Permissão concedida sem inscrição salva
- **WHEN** o usuário abre o app com a permissão concedida e sem inscrição no servidor
- **THEN** a inscrição é criada ou recuperada e salva

### Requirement: Remoção da Inscrição no Logout
O sistema SHALL desvincular o dispositivo do usuário quando ele sai da conta.

#### Scenario: Aparelho compartilhado
- **WHEN** o usuário A sai e o usuário B entra no mesmo aparelho
- **THEN** notificações destinadas a A não são mais entregues nesse aparelho

### Requirement: Ícone de Status no Android
A notificação SHALL usar um ícone monocromático com fundo transparente, disponível publicamente, como `badge`.

#### Scenario: Notificação na barra de status
- **WHEN** uma notificação chega em um Android
- **THEN** a barra de status mostra o símbolo da Tekuá, e não um quadrado ou o ícone genérico do navegador
