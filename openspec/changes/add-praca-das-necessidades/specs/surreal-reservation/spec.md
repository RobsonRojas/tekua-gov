## ADDED Requirements

### Requirement: Reserva para pedidos da Praça
Ao publicar um pedido que aceita Surreal ou Preço Duplo, o sistema SHALL reservar na carteira do autor o maior valor em Surreais entre as portas declaradas, de forma atômica com a publicação. A reserva MUST ser mantida até a conclusão ou o cancelamento do pedido.

#### Scenario: Saldo insuficiente
- **WHEN** o saldo disponível do autor é menor que o valor a reservar
- **THEN** o pedido SHALL NOT ser publicado e o sistema SHALL informar o saldo disponível

#### Scenario: Duas portas com Surreais
- **WHEN** o pedido aceita Surreal por 50 e Preço Duplo com 30 de mão de obra
- **THEN** o sistema SHALL reservar 50

#### Scenario: Conclusão por valor menor
- **WHEN** esse pedido é concluído por Preço Duplo
- **THEN** 30 SHALL ser transferidos ao atendente e 20 voltar ao saldo disponível do autor

#### Scenario: Conclusão sem Surreais
- **WHEN** um pedido com reserva é concluído por Dádiva ou Real
- **THEN** a reserva SHALL ser liberada integralmente
