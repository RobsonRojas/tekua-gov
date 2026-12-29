## 1. Banco de dados

- [x] 1.1 Migração com `needs`, `need_offers`, `need_gratitude`, restrições, RLS de leitura e gatilho de imutabilidade
- [x] 1.2 Generalizar `surreal_reservations` com `need_id`
- [x] 1.3 Funções para publicar com reserva, aceitar oferta, desistir e cancelar
- [x] 1.4 Funções de confirmação e recebimento, com liquidação por porta e sem repetição
- [x] 1.5 Testar em banco local: saldo insuficiente, sobra da reserva, confirmação dupla, imutabilidade e fluxo de demanda do mural

## 2. Backend

- [x] 2.1 Criar `supabase/functions/api-needs` com listagem, publicação, ofertas e transições, com permissões e limite de requisições
- [x] 2.2 Enviar notificações de oferta, aceite, desistência, confirmação e conclusão
- [x] 2.3 Incluir as gratidões da Praça em `fetchGratitudeDashboard` (`api-gifts`)
- [x] 2.4 Testes das validações e permissões

## 3. Interface

- [x] 3.1 Página da Praça com listagem, filtros e "meus pedidos"
- [x] 3.2 Formulário de publicação com as quatro portas e aviso de saldo reservado
- [x] 3.3 Detalhe do pedido com ofertas, escolha, desistência, cancelamento e confirmações
- [x] 3.4 Origem da gratidão no dashboard público
- [x] 3.5 Rota, item de menu e traduções pt e en

## 4. Verificação

- [x] 4.1 Testes dos componentes para as quatro portas
- [x] 4.2 Executar testes, lint dos arquivos alterados e build
- [ ] 4.3 Percorrer no navegador cada porta com dois usuários e conferir os saldos
- [x] 4.4 Depois de publicar o backend, restaurar o item "Praça" no menu (`src/hooks/useNavigation.tsx`, rótulo `layout.needs`, ícone `HandHeart`)
