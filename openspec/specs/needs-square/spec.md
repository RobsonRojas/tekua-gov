# needs-square Specification

## Purpose
Oferecer um lugar único onde membros publicam necessidades pessoais e outros membros as atendem, com a forma de liquidação (Dádiva, Surreal, Real ou Preço Duplo) declarada de forma transparente.
## Requirements
### Requirement: Publicação de pedido com portas de liquidação
O sistema SHALL permitir que um membro autenticado publique um pedido com título, descrição e ao menos uma porta aceita. A porta Surreal MUST ter um valor positivo em Surreais; a porta Real, um valor positivo em Reais; o Preço Duplo, um valor positivo em Reais para insumos e outro em Surreais para mão de obra. A porta Dádiva não tem valor.

#### Scenario: Pedido com várias portas
- **WHEN** o membro publica um pedido aceitando Dádiva e Preço Duplo
- **THEN** o pedido SHALL aparecer como aberto exibindo as duas portas e, no Preço Duplo, os dois valores separados

#### Scenario: Nenhuma porta
- **WHEN** o membro tenta publicar sem escolher porta, ou sem o valor exigido por uma porta
- **THEN** o sistema SHALL recusar a publicação e indicar o que falta

### Requirement: Listagem interna
O sistema SHALL listar os pedidos somente para membros autenticados, com filtro por porta e por situação, e uma visão dos pedidos que o membro publicou ou atende.

#### Scenario: Filtrar por porta
- **WHEN** o membro filtra por Dádiva
- **THEN** o sistema SHALL mostrar apenas pedidos que aceitam Dádiva

#### Scenario: Visitante
- **WHEN** uma pessoa sem sessão tenta acessar a Praça
- **THEN** o sistema SHALL exigir login e não expor nenhum pedido

### Requirement: Oferta de atendimento e escolha
Um membro que não é o autor SHALL poder oferecer atendimento a um pedido aberto, escolhendo uma das portas aceitas. O autor SHALL escolher no máximo uma oferta, que passa o pedido para "em atendimento" com a porta dessa oferta.

#### Scenario: Aceitar oferta
- **WHEN** o autor aceita uma oferta
- **THEN** o pedido SHALL ficar em atendimento, com atendente e porta definidos, sem aceitar novas ofertas
- **AND** o atendente SHALL ser notificado

#### Scenario: Porta não aceita ou pedido próprio
- **WHEN** alguém oferece por uma porta não declarada, ou o autor tenta atender o próprio pedido
- **THEN** o sistema SHALL recusar

#### Scenario: Aviso de gratidão pública
- **WHEN** um membro oferece atendimento por Dádiva
- **THEN** o sistema SHALL avisar, antes do envio, que a conclusão gera um registro público que não pode ser apagado

### Requirement: Conclusão e liquidação
Somente o autor (ou um administrador) SHALL confirmar o atendimento, uma única vez, e a liquidação MUST seguir a porta escolhida.

#### Scenario: Dádiva
- **WHEN** o autor confirma um atendimento por Dádiva
- **THEN** o pedido SHALL ser concluído, nenhum saldo SHALL ser movimentado e um registro de gratidão pública SHALL ser criado

#### Scenario: Surreal
- **WHEN** o autor confirma um atendimento por Surreal
- **THEN** o valor SHALL ser transferido da carteira do autor para a do atendente e o pedido SHALL ser concluído

#### Scenario: Real
- **WHEN** o autor confirma um atendimento por Real e declara o pagamento
- **THEN** o pedido SHALL aguardar o atendente confirmar o recebimento, e só então ser concluído, sem movimentar saldo na plataforma

#### Scenario: Preço Duplo
- **WHEN** o autor confirma um atendimento por Preço Duplo
- **THEN** a parte em Surreais SHALL ser transferida e o pedido SHALL ser concluído somente após o atendente confirmar o recebimento da parte em Reais

#### Scenario: Confirmação repetida
- **WHEN** a confirmação é enviada novamente
- **THEN** o sistema SHALL NOT transferir nem registrar gratidão outra vez

### Requirement: Gratidão imutável
O registro de gratidão da Praça SHALL ser público, com quem pediu, quem atendeu, o título do pedido, a data e uma mensagem opcional do autor. Ninguém, pela aplicação, SHALL poder alterá-lo, ocultá-lo ou apagá-lo. A anonimização de conta por exigência legal continua valendo para os nomes.

#### Scenario: Tentativa de alteração
- **WHEN** um usuário tenta editar ou apagar o registro
- **THEN** o sistema SHALL recusar

### Requirement: Desistência e cancelamento
O autor SHALL poder cancelar um pedido aberto. O atendente SHALL poder desistir enquanto o autor não tiver confirmado, reabrindo o pedido. Com o pedido em atendimento, somente um administrador SHALL poder cancelá-lo. Um administrador SHALL poder concluir ou cancelar um pedido parado. Depois de transferidos os Surreais, o pedido MUST NOT ser cancelado nem reaberto.

#### Scenario: Cancelar pedido aberto
- **WHEN** o autor cancela um pedido aberto
- **THEN** a reserva SHALL ser liberada e o pedido sair da listagem de abertos

#### Scenario: Autor tenta cancelar em atendimento
- **WHEN** o autor tenta cancelar um pedido em atendimento
- **THEN** o sistema SHALL recusar

#### Scenario: Desistência
- **WHEN** o atendente desiste
- **THEN** o pedido SHALL voltar a aberto, mantendo a reserva, e o autor SHALL ser notificado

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

