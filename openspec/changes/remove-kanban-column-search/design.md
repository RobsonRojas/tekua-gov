## Context

`KanbanColumn.tsx` mantém um estado local `search` e deriva `visibleActivities` filtrando `activities` pelo título. A pesquisa geral é aplicada antes, em `WorkWall.tsx`, e as colunas já recebem a lista filtrada.

## Goals / Non-Goals

**Goals:**
- Retirar o campo de pesquisa de todas as colunas.

**Non-Goals:**
- Alterar a pesquisa geral, os filtros ou o layout do cabeçalho das colunas.

## Decisions

- Apagar o campo, o estado e o filtro, e renderizar `activities` diretamente. Alternativa descartada: apenas ocultar o campo, o que deixaria código morto.

## Risks / Trade-offs

- [Não será mais possível filtrar uma única coluna] → a pesquisa geral filtra todas ao mesmo tempo e mantém as colunas visíveis.
