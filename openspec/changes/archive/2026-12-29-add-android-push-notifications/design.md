## Context

Estado de produção, consultado em 2026-12-29 (ver proposal.md - Why):

- `push_subscriptions`: colunas `auth_key`, `p256dh_key`; `UNIQUE (user_id, endpoint)`. A migração `20261003150428` (colunas `auth`, `p256dh`) não foi aplicada, e o código de `api-notifications` e `notify-engine` segue ela.
- `app.settings.supabase_url` e `service_role_key` vazios.
- O secret existe como `VITE_VAPID_PUBLIC_KEY`; as funções leem `VAPID_PUBLIC_KEY`.
- `notify-engine` roda com `verify_jwt = false` e não verifica o chamador.
- `supabase db push` não pode ser usado: o histórico de migrações de produção é incompleto.

## Goals / Non-Goals

**Goals:** fazer o push chegar ao Android usando o esquema atual, sem abrir envio a terceiros.

**Non-Goals:** reconciliar o histórico de migrações; trocar a biblioteca de push sem necessidade comprovada.

## Decisions

1. **Ajustar o código ao esquema, não o esquema ao código.** Usar `auth_key`/`p256dh_key` e `onConflict: 'user_id,endpoint'` com `ignoreDuplicates`, o que dispensa política de UPDATE. Alternativa: renomear colunas por migração, mais arriscada e sem ganho.
2. **Autenticação no próprio `notify-engine`.** Aceita `SUPABASE_SERVICE_ROLE_KEY` (funções internas) ou um `NOTIFY_ENGINE_SECRET` dedicado (gatilhos). Assim a service role não precisa ser gravada no banco. Alternativa: `verify_jwt = true`, que ainda aceita a chave anônima.
3. **Configuração dos gatilhos no Vault.** Uma migração cria uma função única que lê `notify_engine_url` e `notify_engine_secret` e faz o `net.http_post`; os dois gatilhos passam a usá-la. Alternativa: `ALTER DATABASE SET app.settings.*`, normalmente sem permissão no Supabase hospedado.
4. **Remover `tr_notify_on_activity_update`.** O `notify-engine` já cria o aviso no app para demanda assumida e concluída. Para não perder nem criar avisos errados, o mapeamento de eventos passa a ser:
   - inserção `open` → `activity.created`; inserção `completed` (contribuição registrada) não envia nada, pois anunciaria uma demanda já feita;
   - qualquer passagem para `completed` → `activity.completed` (a conclusão atual vai direto de `in_progress`);
   - `open` → `in_progress`, ou executor definido por edição → `activity.claimed`.
   O gatilho removido também avisava "Trabalho Confirmado" quando uma demanda em validação era rejeitada; isso deixa de existir. Os links `/work`, rota inexistente, passam a `/tasks/<id>`.
5. **Renovação no nível do app autenticado**, não no banner, que só existe na Home.
6. **Remover os `screenshots` do manifest.** São opcionais; capturas reais podem voltar depois.

## Risks / Trade-offs

- [`web-push` via esm.sh pode falhar no Deno] → confirmado na publicação: `notify-engine` e `cron-rewards-notify` não iniciavam (`BOOT_ERROR`); ambos passam a usar `npm:web-push@3.6.7`. O envio real ainda precisa ser testado.
- [Chave privada pode não formar par com a pública] → mesmo teste; se não formar, gerar novo par e atualizar Vercel e Supabase.
- [Ligar gatilhos envia e-mail e push a todos em demanda sem executor, e push em cada recibo de Surreais] → o recibo fica sem e-mail para conter o volume; ligar por último, avisando os membros.
- [Fluxos sem aviso após remover o gatilho antigo] → conferir as transições de status antes de removê-lo.

## Migration Plan

1. Criar os secrets `VAPID_PUBLIC_KEY` e `NOTIFY_ENGINE_SECRET`.
2. Publicar primeiro os chamadores, depois o `notify-engine`, para não haver recusa intermediária. As funções em produção rodam sem verificação de JWT: publicar com `--no-verify-jwt` para não religá-la (o `notify-engine` já está fixado no `config.toml`).
3. Publicar o frontend e testar em um Android.
4. Criar os segredos no Vault e aplicar a migração com `supabase db query --remote -f <arquivo>`.

Rollback: apagar `notify_engine_url` do Vault interrompe os envios pelo banco sem afetar transações; funções e frontend voltam pela versão anterior. O gatilho removido é recriado pela migração `20260410000006`.
