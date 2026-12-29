## ADDED Requirements

### Requirement: Visualização do pedido em tela própria
Cada card da Praça SHALL oferecer um botão que abre o pedido em uma tela própria, com endereço exclusivo, mostrando título, descrição, autor, situação e portas aceitas com seus valores.

#### Scenario: Abrir a partir do card
- **WHEN** o membro aciona "Visualizar" em um card
- **THEN** o sistema SHALL abrir a tela daquele pedido

#### Scenario: Pedido inexistente
- **WHEN** o endereço aponta para um pedido que não existe
- **THEN** a tela SHALL informar que o pedido não foi encontrado e oferecer a volta à Praça

### Requirement: Compartilhamento do pedido por link
O card e a tela do pedido SHALL oferecer um botão que copia o link da tela do pedido, em qualquer situação do pedido. O link SHALL ser visível a qualquer membro logado e MUST NOT expor o pedido a quem não tem sessão.

#### Scenario: Copiar o link
- **WHEN** o membro aciona "Compartilhar"
- **THEN** o sistema SHALL copiar o link do pedido e confirmar que foi copiado

#### Scenario: Cópia não permitida
- **WHEN** o navegador não permite copiar
- **THEN** o sistema SHALL exibir o link para cópia manual

#### Scenario: Membro logado abre o link
- **WHEN** um membro logado que não é parte do pedido abre o link
- **THEN** o sistema SHALL mostrar o pedido sem exibir as ofertas de outras pessoas

#### Scenario: Link aberto sem sessão
- **WHEN** alguém sem sessão abre o link
- **THEN** o sistema SHALL pedir login, sem mostrar dados do pedido
- **AND** após o login SHALL abrir o mesmo pedido
