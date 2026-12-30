-- Faz os gatilhos do banco chamarem o notify-engine.
-- Endereço e credencial vêm do Vault (segredos `notify_engine_url` e `notify_engine_secret`),
-- criados fora desta migração. Sem eles, nada é enviado e a transação segue normalmente.

CREATE SCHEMA IF NOT EXISTS notifications;

CREATE OR REPLACE FUNCTION notifications.dispatch_to_engine(p_event TEXT, p_payload JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_url TEXT;
  v_secret TEXT;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'notify_engine_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'notify_engine_secret';

  IF COALESCE(v_url, '') = '' OR COALESCE(v_secret, '') = '' THEN
    RAISE WARNING 'Notification skipped: notify_engine_url or notify_engine_secret is not set in Vault.';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body := jsonb_build_object('event', p_event, 'payload', p_payload),
    timeout_milliseconds := 30000
  );
EXCEPTION WHEN OTHERS THEN
  -- A entrega nunca pode desfazer a operação que a originou
  RAISE WARNING 'notify-engine dispatch failed: %', SQLERRM;
END;
$$;

-- Só os gatilhos (executados como o dono) podem disparar eventos
REVOKE ALL ON FUNCTION notifications.dispatch_to_engine(TEXT, JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION notifications.handle_task_notification_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_event TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Contribuições registradas já nascem concluídas: não são uma nova demanda
    IF NEW.status = 'open' THEN
      v_event := 'activity.created';
    END IF;
  ELSIF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM NEW.status THEN
    v_event := 'activity.completed';
  ELSIF OLD.status = 'open' AND NEW.status = 'in_progress' THEN
    v_event := 'activity.claimed';
  ELSIF OLD.status = 'in_progress' AND NEW.status = 'pending_validation' THEN
    v_event := 'activity.submitted';
  ELSIF OLD.worker_id IS NULL AND NEW.worker_id IS NOT NULL
        AND NEW.status NOT IN ('completed', 'rejected') THEN
    -- Executor definido por edição, sem mudança de status
    v_event := 'activity.claimed';
  END IF;

  IF v_event IS NOT NULL THEN
    PERFORM notifications.dispatch_to_engine(v_event, to_jsonb(NEW));
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_notify_surreal_receipt()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NEW.from_id IS NOT NULL THEN
    -- Cria os avisos no app; o motor envia só push e email
    SELECT public.notify_surreal_receipt(NEW.id) INTO v_result;

    PERFORM notifications.dispatch_to_engine(
      'notification.surreal_receipt',
      jsonb_build_object('from_id', NEW.from_id, 'to_id', NEW.to_id, 'data', jsonb_build_object(
        'transactionId', NEW.id,
        'amount', v_result->'amount',
        'senderName', v_result->'sender_name',
        'recipientName', v_result->'recipient_name',
        'description', NEW.description
      ))
    );
  END IF;

  RETURN NEW;
END;
$$;

-- O notify-engine já cria o aviso no app para demanda assumida e concluída
DROP TRIGGER IF EXISTS tr_notify_on_activity_update ON public.activities;
