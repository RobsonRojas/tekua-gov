## 1. Inscrição

- [x] 1.1 Ajustar `subscribePush` em `api-notifications` para `auth_key`/`p256dh_key` e `onConflict: 'user_id,endpoint'` com `ignoreDuplicates`
- [x] 1.2 Ajustar a leitura das chaves no `notify-engine`
- [x] 1.3 Adicionar ação `unsubscribePush` e chamá-la no logout, com teste
- [x] 1.4 Renovar a inscrição ao abrir o app autenticado com permissão concedida, com teste
- [x] 1.5 Atualizar `usePushNotifications.test.ts` para o fluxo atual

## 2. Segurança do notify-engine

- [x] 2.1 Fazer `api-governance` e `cron-gift-gratitude-reminder` chamarem com a service role
- [x] 2.2 Recusar com 401 chamadas sem service role nem `NOTIFY_ENGINE_SECRET`, com teste

## 3. PWA

- [x] 3.1 Criar `badge` monocromático em `public/` e usá-lo em `custom-sw.js`
- [x] 3.2 Remover os `screenshots` inexistentes de `vite.config.ts`
- [x] 3.3 Rodar testes, lint e build

## 4. Publicação e teste (cada passo em produção com confirmação)

- [x] 4.1 Criar os secrets `VAPID_PUBLIC_KEY` e `NOTIFY_ENGINE_SECRET`
- [x] 4.2 Publicar as funções (chamadores antes do `notify-engine`) e o frontend
- [x] 4.3 Ativar notificações em um Android, enviar um evento de teste a um único usuário e conferir entrega, ícone e clique

## 5. Gatilhos do banco

- [x] 5.1 Conferir que o `notify-engine` cobre as transições atendidas por `tr_notify_on_activity_update`
- [x] 5.2 Escrever a migração: função de envio lendo o Vault, gatilhos de atividades e recibo usando-a, remoção do gatilho duplicado
- [x] 5.3 Publicar o `notify-engine` (links corrigidos), gerar novo `NOTIFY_ENGINE_SECRET`, gravá-lo com a URL no Vault e aplicar a migração com `supabase db query --remote -f`
- [ ] 5.4 Validar demanda assumida: um push e um único aviso no app
