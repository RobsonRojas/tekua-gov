## Context

A reserva de Surreais (`20261102000000_surreal_reservations.sql`) mantém `wallets.reserved_balance` e a tabela `surreal_reservations`, hoje presa a `activity_id NOT NULL UNIQUE`. O pagamento a partir de uma reserva está em `fn_payout_activity`. O dashboard de gratidões é servido por `api-gifts` a partir de `gift_usages`.

## Goals / Non-Goals

**Goals:**
- Liquidação atômica e sem pagamento duplo.
- Reaproveitar a carteira e a reserva sem alterar o comportamento do mural.

**Non-Goals:**
- Ver proposal.md.

## Decisions

- **Tabelas próprias** `needs`, `need_offers` e `need_gratitude`. Alternativa: usar `activities`; rejeitada porque o módulo é separado do mural.
- **Portas como colunas** em `needs` (`accepts_gift`, `surreal_amount`, `brl_amount`, `dual_brl_amount`, `dual_surreal_amount`), com `CHECK` exigindo ao menos uma e o par completo no Preço Duplo. A porta escolhida fica em `chosen_door`.
- **Estados** `open` → `in_progress` → (`awaiting_receipt`) → `completed`, ou `cancelled`. `awaiting_receipt` só existe com parte em Reais.
- **Generalizar `surreal_reservations`**: `activity_id` passa a ser opcional, entra `need_id` único, e um `CHECK` exige exatamente um dos dois. Alternativa: segunda tabela de reservas, que dividiria a auditoria do mesmo `reserved_balance`.
- **Transições em funções SQL** `SECURITY DEFINER`, restritas ao service role, que bloqueiam o pedido e a carteira (`FOR UPDATE`) e conferem o estado. Os lançamentos no livro-razão seguem o mesmo padrão de `fn_payout_activity`.
- **Edge Function `api-needs`** valida usuário e permissão e chama as funções. Sem escrita direta do cliente: RLS só de leitura para autenticados.
- **Ofertas** visíveis apenas ao autor do pedido e a quem ofereceu.
- **Imutabilidade** garantida por gatilho que recusa `UPDATE` e `DELETE` em `need_gratitude`. Os nomes vêm de `profiles`, então a anonimização continua funcionando. O gatilho permite somente que uma referência vire nula (exclusão de conta); o título é copiado para o registro. Se a conta de quem atende for excluída, o pedido reabre, ou é concluído quando o autor já confirmou.
- **Dashboard**: `fetchGratitudeDashboard` une as duas origens no servidor.
- **Sem edição de pedido**: cancela-se e publica-se outro, o que evita reajustar a reserva.
- **Notificações** pelo mecanismo já existente.

## Risks / Trade-offs

- [Pedido aberto prende saldo indefinidamente] → autor cancela quando quiser; expiração pode vir depois.
- [Pagamento em Real não é verificado] → a interface informa que é um acerto entre as partes e registra as duas confirmações; divergências vão ao administrador.
- [Autor não confirma um serviço feito] → administrador conclui ou cancela.
- [Mensagem de gratidão ofensiva não pode ser apagada] → limite de tamanho e aviso antes de enviar; remoção excepcional só por manutenção no banco.
- [Alterar `surreal_reservations` afeta o mural] → funções atuais filtram por `activity_id` e não mudam; testar o fluxo de demanda após a migração.

## Migration Plan

Migração aditiva, depois `api-needs` e `api-gifts`, depois o frontend. Reverter é ocultar o menu; reservas de pedidos abertos devem ser liberadas cancelando-os.
