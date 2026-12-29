## Why

As três economias da plataforma (Dádiva, Surreal e Real) vivem em módulos isolados, e quem tem uma necessidade pessoal precisa escolher o módulo antes de saber quem pode ajudar. A Praça das Necessidades reúne os pedidos em um só lugar e deixa o autor declarar de quais formas aceita liquidar cada um.

## What Changes

- Novo módulo "Praça das Necessidades": publicar pedidos, oferecer atendimento, escolher quem atende, confirmar e concluir.
- Quatro portas de liquidação, uma ou várias por pedido: Dádiva, Surreal, Real e Preço Duplo (insumos em Reais, mão de obra em Surreais).
- Surreais reservados na carteira do autor já na publicação.
- Parte em Real acertada fora da plataforma, com confirmação de quem pagou e de quem recebeu.
- Atendimento por Dádiva gera um registro de gratidão pública imutável.
- Fora do escopo: anúncios de oferta, cobrança ou repasse em Real, vários atendentes por pedido, negociação de valores, pontos de dádiva, expiração automática e integração com o work-wall.

## Capabilities

### New Capabilities
- `needs-square`: publicação, atendimento e liquidação de pedidos pelas portas declaradas.

### Modified Capabilities
- `surreal-reservation`: a reserva passa a valer também para pedidos da Praça.
- `gratitude-dashboard`: passa a listar as gratidões da Praça, que não podem ser ocultadas nem alteradas.

## Impact

- Banco: novas tabelas de pedidos, ofertas e gratidões; `surreal_reservations` passa a aceitar um pedido no lugar da atividade; novas funções SQL.
- Backend: nova Edge Function `api-needs`; `api-gifts` (dashboard de gratidões).
- Frontend: páginas da Praça, rota, menu, dashboard de gratidões e traduções pt e en.
- A change `add-stripe-brl-payments` não é pré-requisito.
