## 1. Remover a pesquisa por coluna

- [x] 1.1 Em `src/components/work/KanbanColumn.tsx`, remover o `TextField` de pesquisa, o estado `search` e o filtro, renderizando `activities` diretamente
- [x] 1.2 No mesmo arquivo, remover imports e variáveis sem uso (`TextField`, `InputAdornment`, `SearchIcon`, `lang`, `i18n`)
- [x] 1.3 Remover `work.searchColumnPlaceholder` de `src/locales/pt/translation.json` e `src/locales/en/translation.json`

## 2. Verificação

- [x] 2.1 Executar os testes do mural (`WorkWall`) e o build
- [ ] 2.2 Conferir no navegador que as colunas não têm campo de pesquisa e que a pesquisa geral continua filtrando
