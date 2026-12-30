## Why

Os membros não recebem nenhuma notificação push no Android: há 0 inscrições em produção. O PWA já tem service worker e pedido de permissão, mas o backend não consegue salvar a inscrição, não encontra a chave pública VAPID e não é chamado pelos gatilhos do banco.

## What Changes

- Salvar e ler a inscrição com as colunas e a chave única que existem em produção.
- Configurar o secret `VAPID_PUBLIC_KEY` nas funções.
- **BREAKING**: `notify-engine` passa a recusar chamadas sem credencial de servidor; os chamadores internos são ajustados.
- Reinscrever o dispositivo quando a permissão já foi concedida e remover a inscrição no logout.
- Ícone monocromático para a barra de status do Android.
- Retirar do manifest os screenshots inexistentes.
- Fazer os gatilhos do banco chamarem o `notify-engine`, sem duplicar avisos no app.
- O recibo de Surreais deixa de enviar e-mail: só push e aviso no app.

## Non-goals

- App nativo, FCM direto ou publicação na Play Store.
- Preferências de notificação por usuário ou por canal.
- Alterar quais eventos geram notificação, ou seus textos.
- Agendar os crons de recompensas e de dádivas.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `pwa-push-system-notifications`: persistência, renovação e remoção da inscrição; ícone da notificação.
- `surreal-receipt-notifications`: recibo sem e-mail.
- `event-notification-engine`: autenticação do motor e entrega dos eventos originados no banco, sem duplicação.

## Impact

- Funções: `api-notifications`, `notify-engine`, `cron-rewards-notify`, `api-governance`, `cron-gift-gratitude-reminder`.
- Frontend: `usePushNotifications`, logout, `custom-sw.js`, `vite.config.ts`.
- Banco: uma migração (gatilhos e configuração via Vault).
- Operação: secrets no Supabase e publicação das funções. Ligar os gatilhos faz eventos passarem a enviar e-mail e push aos membros (recibo de Surreais, só push).
