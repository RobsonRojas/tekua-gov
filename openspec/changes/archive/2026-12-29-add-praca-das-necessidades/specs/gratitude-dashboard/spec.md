## MODIFIED Requirements

### Requirement: Privacidade por Registro
O autor de uma gratidão sobre uma dádiva da Área de Dádivas SHALL poder marcá-la como privada ou pública a qualquer momento. Gratidões privadas SHALL NOT aparecer no dashboard público. Gratidões públicas são o padrão. Esta escolha SHALL NOT se aplicar às gratidões da Praça das Necessidades, que são sempre públicas.

#### Scenario: Tornar gratidão privada
- **WHEN** o autor marca uma gratidão como privada
- **THEN** o sistema SHALL removê-la do dashboard público imediatamente

#### Scenario: Tornar gratidão pública novamente
- **WHEN** o autor marca uma gratidão privada como pública
- **THEN** o sistema SHALL exibi-la novamente no dashboard público

#### Scenario: Gratidão privada visível somente ao autor
- **WHEN** o autor consulta suas gratidões
- **THEN** o sistema SHALL exibir também as gratidões privadas, marcadas como privadas

#### Scenario: Outro membro tenta alterar a privacidade
- **WHEN** um membro tenta alterar a visibilidade de uma gratidão de outra pessoa
- **THEN** o sistema SHALL recusar a alteração

## ADDED Requirements

### Requirement: Gratidões da Praça no Dashboard
O dashboard público SHALL listar, junto às gratidões de dádivas e por ordem de data, as gratidões da Praça das Necessidades, identificando a origem.

#### Scenario: Visitante consulta
- **WHEN** há gratidões das duas origens
- **THEN** o sistema SHALL listá-las juntas, da mais recente para a mais antiga
