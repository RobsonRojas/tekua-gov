## Why

Um pedido da Praça só chega a quem passa pela listagem, e não há como enviar a alguém o link de um pedido específico. No card, o acesso à tela do pedido é um botão de texto discreto.

## What Changes

- Botão "Compartilhar" no card e na tela do pedido, que copia o link do pedido.
- O link abre para qualquer membro logado; sem sessão, pede login e volta ao pedido.
- Botão "Visualizar" em destaque no card, abrindo a tela própria do pedido, que já existe (`/praca/:id`). Substitui o atual "Ver pedido".
- Fora do escopo: visualização sem login e pré-visualização do link em aplicativos de mensagem.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `needs-square`: acrescenta a visualização do pedido em tela própria e o compartilhamento por link.

## Impact

- `src/pages/Needs.tsx`, `src/pages/NeedDetail.tsx`, um componente em `src/components/needs/` e traduções pt e en.
- Sem mudanças em banco, funções ou permissões.
