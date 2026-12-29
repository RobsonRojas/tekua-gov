## Context

`/praca/:id` (`NeedDetail`) já é protegida por `ProtectedRoute`, o login já devolve ao endereço de origem, e a leitura de `needs` e `need_offers` já restringe o que cada um vê.

## Goals / Non-Goals

**Goals:** um único botão de compartilhar, usado no card e na tela.
**Non-Goals:** nova rota, mudança de permissão ou token de compartilhamento.

## Decisions

- **Link é a própria rota do pedido** (`<origem>/praca/<id>`). Uma rota só de leitura ou um token, rejeitados: a tela atual já mostra a cada membro apenas o que ele pode ver e fazer.
- **Componente `ShareNeedButton`** com `navigator.clipboard`, como nas demais telas do sistema. `navigator.share` foi descartado para o comportamento ser igual em todos os aparelhos.
- **Falha na cópia** mostra o link em um campo somente leitura.

## Risks / Trade-offs

- [O link circula fora da comunidade] → sem sessão nada é exibido.
