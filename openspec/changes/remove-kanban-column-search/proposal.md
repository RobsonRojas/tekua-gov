## Why

Cada coluna do mural de trabalho tem seu próprio campo de pesquisa, que só filtra por título. Ele duplica a pesquisa geral da área de filtros (que já busca em todas as colunas, inclusive pelo título) e ocupa espaço vertical que poderia mostrar cartões.

## What Changes

- **BREAKING** (interface): remover o campo de pesquisa existente no topo de cada coluna do mural.
- Remover a chave de tradução `work.searchColumnPlaceholder`, que deixa de ser usada.
- A pesquisa geral na área de filtros permanece sem alterações.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `gift-economy-tasks`: remover o requisito de pesquisa por coluna.
- `i18n-interface`: remover o requisito do placeholder de busca das colunas.

## Impact

- `src/components/work/KanbanColumn.tsx`: campo, estado local e filtro por coluna.
- `src/locales/pt/translation.json` e `src/locales/en/translation.json`.
- Sem mudanças em API, banco de dados ou dependências.
