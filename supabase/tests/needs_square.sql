-- Scenarios for 20261229000000_needs_square.sql. Run on a THROWAWAY database with all
-- migrations applied: psql -v ON_ERROR_STOP=1 -f supabase/tests/needs_square.sql
-- Everything runs in one transaction and is rolled back.
BEGIN;

CREATE FUNCTION pg_temp.expect_error(p_sql text, p_like text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    v_error := SQLERRM;
  END;
  IF v_error IS NULL OR v_error NOT LIKE '%' || p_like || '%' THEN
    RAISE 'expected error %, got % from: %', p_like, COALESCE(v_error, 'no error'), p_sql;
  END IF;
END $$;

CREATE FUNCTION pg_temp.wallet(p uuid) RETURNS text LANGUAGE sql AS
$$ SELECT balance::int || '/' || reserved_balance::int FROM public.wallets WHERE profile_id = p $$;

CREATE FUNCTION pg_temp.eq(got text, want text, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF got IS DISTINCT FROM want THEN RAISE 'FAIL %: got %, want %', label, got, want; END IF;
END $$;

\set author '''00000000-0000-0000-0000-00000000000a'''
\set helper '''00000000-0000-0000-0000-00000000000b'''

INSERT INTO auth.users (id, email) VALUES (:author, 'a@test.local'), (:helper, 'b@test.local');
INSERT INTO public.profiles (id, full_name) VALUES (:author, 'Autor'), (:helper, 'Ajuda')
  ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;
INSERT INTO public.wallets (profile_id) VALUES (:author), (:helper) ON CONFLICT DO NOTHING;
SELECT public.fn_record_ledger_entry(NULL, id, 100, 'mint', gen_random_uuid()) FROM public.wallets WHERE profile_id = :author;

-- Insufficient balance: nothing is published
SELECT pg_temp.expect_error($$SELECT public.publish_need('00000000-0000-0000-0000-00000000000a','x','y',false,500,NULL,NULL,NULL)$$, 'INSUFFICIENT_AVAILABLE_BALANCE: available=100');
SELECT pg_temp.eq(count(*)::text, '0', 'no need on insufficient balance') FROM public.needs;
SELECT pg_temp.expect_error($$SELECT public.publish_need('00000000-0000-0000-0000-00000000000a','x','y',false,NULL,NULL,NULL,NULL)$$, 'needs_has_door');

-- Dual price: reserves the largest Surreal value, returns the rest
SELECT id AS need FROM public.publish_need(:author,'Telhado','Consertar',false,50,NULL,80,30) \gset
SELECT pg_temp.eq(pg_temp.wallet(:author), '100/50', 'reserve largest');
SELECT pg_temp.expect_error(format($$SELECT public.offer_need(%L,%L,'surreal')$$, :'need', :author), 'NEED_OWN_OFFER');
SELECT pg_temp.expect_error(format($$SELECT public.offer_need(%L,%L,'gift')$$, :'need', :helper), 'NEED_DOOR_NOT_ACCEPTED');
SELECT id AS offer FROM public.offer_need(:'need', :helper, 'dual') \gset
SELECT pg_temp.expect_error(format($$SELECT public.accept_need_offer(%L,%L)$$, :'offer', :helper), 'NEED_FORBIDDEN');
SELECT status FROM public.accept_need_offer(:'offer', :author) \gset
SELECT pg_temp.expect_error(format($$SELECT public.cancel_need(%L,%L)$$, :'need', :author), 'NEED_FORBIDDEN');
-- Withdraw reopens and keeps the reservation
SELECT status FROM public.withdraw_need(:'need', :helper) \gset
SELECT pg_temp.eq(:'status', 'open', 'reopened');
SELECT pg_temp.eq(pg_temp.wallet(:author), '100/50', 'reservation kept');
SELECT id AS offer FROM public.offer_need(:'need', :helper, 'dual') \gset
SELECT status FROM public.accept_need_offer(:'offer', :author) \gset
SELECT pg_temp.expect_error(format($$SELECT public.confirm_need(%L,%L,false)$$, :'need', :author), 'NEED_PAYMENT_NOT_DECLARED');
SELECT status FROM public.confirm_need(:'need', :author, true) \gset
SELECT pg_temp.eq(:'status', 'awaiting_receipt', 'dual waits receipt');
SELECT pg_temp.eq(pg_temp.wallet(:author), '70/0', 'author after dual');
SELECT pg_temp.eq(pg_temp.wallet(:helper), '30/0', 'helper after dual');
SELECT pg_temp.expect_error(format($$SELECT public.confirm_need(%L,%L,true)$$, :'need', :author), 'NEED_INVALID_STATUS');
SELECT pg_temp.expect_error(format($$SELECT public.cancel_need(%L,%L)$$, :'need', :author), 'NEED_INVALID_STATUS');
SELECT status FROM public.confirm_need_receipt(:'need', :helper) \gset
SELECT pg_temp.eq(:'status', 'completed', 'dual completed');

-- Surreal: single transfer
SELECT id AS need FROM public.publish_need(:author,'Carona','Ir à cidade',false,20,NULL,NULL,NULL) \gset
SELECT id AS offer FROM public.offer_need(:'need', :helper, 'surreal') \gset
SELECT status FROM public.accept_need_offer(:'offer', :author) \gset
SELECT status FROM public.confirm_need(:'need', :author) \gset
SELECT pg_temp.expect_error(format($$SELECT public.confirm_need(%L,%L)$$, :'need', :author), 'NEED_INVALID_STATUS');
SELECT pg_temp.eq(pg_temp.wallet(:author), '50/0', 'author after surreal');
SELECT pg_temp.eq(pg_temp.wallet(:helper), '50/0', 'helper after surreal');

-- Gift: no money moves, reservation released, immutable gratitude
SELECT id AS need FROM public.publish_need(:author,'Companhia','Uma conversa',true,10,NULL,NULL,NULL) \gset
SELECT id AS offer FROM public.offer_need(:'need', :helper, 'gift') \gset
SELECT status FROM public.accept_need_offer(:'offer', :author) \gset
SELECT status FROM public.confirm_need(:'need', :author, false, 'Obrigado!') \gset
SELECT pg_temp.eq(pg_temp.wallet(:author), '50/0', 'gift moves nothing');
SELECT pg_temp.eq(count(*)::text, '1', 'one gratitude') FROM public.need_gratitude;
SELECT pg_temp.expect_error($$UPDATE public.need_gratitude SET message = 'x'$$, 'NEED_GRATITUDE_IMMUTABLE');
SELECT pg_temp.expect_error($$DELETE FROM public.need_gratitude$$, 'NEED_GRATITUDE_IMMUTABLE');

-- Cancel an open need releases the reservation
SELECT id AS need FROM public.publish_need(:author,'Muda','De planta',false,10,NULL,NULL,NULL) \gset
SELECT status FROM public.cancel_need(:'need', :author) \gset
SELECT pg_temp.eq(pg_temp.wallet(:author), '50/0', 'cancel releases');

-- Work-wall demand still reserves and pays through the same table
SELECT id AS activity FROM public.create_activity_with_reservation(
  '{"pt":"d"}','{"pt":"d"}',15,'task',:author,true,false,1,false,false,ARRAY[:helper]::uuid[],NULL,NULL,NULL) \gset
SELECT pg_temp.eq(pg_temp.wallet(:author), '50/15', 'demand reserves');
UPDATE public.activities SET status = 'pending_validation' WHERE id = :'activity';
SELECT set_config('test.uid', :author, true);
SELECT pg_temp.eq(public.confirm_activity(:'activity')->>'success', 'true', 'demand confirmed');
SELECT pg_temp.eq(pg_temp.wallet(:author), '35/0', 'demand pays');

-- Account deletion still works with Praça history
SELECT id AS need FROM public.publish_need(:author,'Aberto','x',false,5,NULL,NULL,NULL) \gset
SELECT id AS offer FROM public.offer_need(:'need', :helper, 'surreal') \gset
SELECT status FROM public.accept_need_offer(:'offer', :author) \gset
DELETE FROM public.profiles WHERE id = :helper;
SELECT pg_temp.eq(status || ':' || COALESCE(chosen_door, '-'), 'open:-', 'provider removed reopens') FROM public.needs WHERE id = :'need';
SELECT pg_temp.eq(count(*)::text, '1', 'gratitude survives') FROM public.need_gratitude WHERE provider_id IS NULL;

-- Clients cannot call the functions directly; only the service role can
SELECT pg_temp.eq(has_function_privilege(r, 'public.confirm_need(uuid,uuid,boolean,text)', 'EXECUTE')::text, want, r)
FROM (VALUES ('anon', 'false'), ('authenticated', 'false'), ('service_role', 'true')) AS t(r, want);

SELECT 'ALL NEEDS SCENARIOS PASSED' AS result;
ROLLBACK;
