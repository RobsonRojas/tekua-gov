-- Migration: Praça das Necessidades (change add-praca-das-necessidades)
-- Date: 2026-12-29
--
-- Personal needs published by members, settled through the "doors" the author accepts:
-- gift (public gratitude only), Surreal (wallet transfer), Real (settled outside the
-- platform, both parties confirm) or dual price (BRL supplies + Surreal labour).
-- Surreais are reserved in the author's wallet when the need is published.
-- All writes happen through the functions below, callable only by the service role.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.needs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 2000),
  accepts_gift BOOLEAN NOT NULL DEFAULT false,
  surreal_amount NUMERIC(15, 2) CHECK (surreal_amount > 0),
  brl_amount NUMERIC(15, 2) CHECK (brl_amount > 0),
  dual_brl_amount NUMERIC(15, 2) CHECK (dual_brl_amount > 0),
  dual_surreal_amount NUMERIC(15, 2) CHECK (dual_surreal_amount > 0),
  chosen_door TEXT CHECK (chosen_door IN ('gift', 'surreal', 'brl', 'dual')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'awaiting_receipt', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT needs_has_door CHECK (
    accepts_gift OR surreal_amount IS NOT NULL OR brl_amount IS NOT NULL OR dual_brl_amount IS NOT NULL
  ),
  CONSTRAINT needs_dual_pair CHECK ((dual_brl_amount IS NULL) = (dual_surreal_amount IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_needs_status ON public.needs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_needs_author ON public.needs(author_id);
CREATE INDEX IF NOT EXISTS idx_needs_provider ON public.needs(provider_id);

CREATE TABLE IF NOT EXISTS public.need_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  need_id UUID NOT NULL REFERENCES public.needs(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  door TEXT NOT NULL CHECK (door IN ('gift', 'surreal', 'brl', 'dual')),
  message TEXT CHECK (char_length(message) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'withdrawn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (need_id, provider_id)
);

-- Names come from profiles (so LGPD anonymisation keeps working); the title is a snapshot.
CREATE TABLE IF NOT EXISTS public.need_gratitude (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  need_id UUID UNIQUE REFERENCES public.needs(id) ON DELETE SET NULL,
  requester_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  provider_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT CHECK (char_length(message) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.needs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.need_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.need_gratitude ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read needs" ON public.needs;
CREATE POLICY "Members read needs" ON public.needs
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Parties read offers" ON public.need_offers;
CREATE POLICY "Parties read offers" ON public.need_offers
  FOR SELECT TO authenticated
  USING (
    provider_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.needs n WHERE n.id = need_offers.need_id AND n.author_id = auth.uid())
  );

DROP POLICY IF EXISTS "Public reads need gratitude" ON public.need_gratitude;
CREATE POLICY "Public reads need gratitude" ON public.need_gratitude
  FOR SELECT TO anon, authenticated USING (true);

-- ---------------------------------------------------------------------------
-- 2. Gratitude is immutable. The only change allowed is a reference becoming NULL,
--    which is what account deletion (ON DELETE SET NULL) does.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_need_gratitude_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.id = OLD.id
     AND NEW.title = OLD.title
     AND NEW.message IS NOT DISTINCT FROM OLD.message
     AND NEW.created_at = OLD.created_at
     AND (NEW.need_id IS NULL OR NEW.need_id = OLD.need_id)
     AND (NEW.requester_id IS NULL OR NEW.requester_id = OLD.requester_id)
     AND (NEW.provider_id IS NULL OR NEW.provider_id = OLD.provider_id) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'NEED_GRATITUDE_IMMUTABLE: gratitude records cannot be changed or deleted';
END;
$$;

DROP TRIGGER IF EXISTS tr_need_gratitude_immutable ON public.need_gratitude;
CREATE TRIGGER tr_need_gratitude_immutable
BEFORE UPDATE OR DELETE ON public.need_gratitude
FOR EACH ROW EXECUTE FUNCTION public.fn_need_gratitude_immutable();

-- ---------------------------------------------------------------------------
-- 3. Generalise reservations: an activity OR a need
-- ---------------------------------------------------------------------------
ALTER TABLE public.surreal_reservations ALTER COLUMN activity_id DROP NOT NULL;
ALTER TABLE public.surreal_reservations
  ADD COLUMN IF NOT EXISTS need_id UUID UNIQUE REFERENCES public.needs(id) ON DELETE CASCADE;
ALTER TABLE public.surreal_reservations DROP CONSTRAINT IF EXISTS surreal_reservations_one_subject;
ALTER TABLE public.surreal_reservations
  ADD CONSTRAINT surreal_reservations_one_subject CHECK (num_nonnulls(activity_id, need_id) = 1);

-- Ends the held reservation of a need, unlocking the whole amount. No-op without one.
CREATE OR REPLACE FUNCTION public.fn_close_need_reservation(p_need_id UUID, p_status TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet_id UUID;
  v_res RECORD;
BEGIN
  SELECT wallet_id INTO v_wallet_id FROM public.surreal_reservations
  WHERE need_id = p_need_id AND status = 'held';
  IF v_wallet_id IS NULL THEN
    RETURN;
  END IF;

  PERFORM 1 FROM public.wallets WHERE id = v_wallet_id FOR UPDATE;

  SELECT * INTO v_res FROM public.surreal_reservations
  WHERE need_id = p_need_id AND status = 'held' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.wallets SET reserved_balance = reserved_balance - v_res.amount WHERE id = v_wallet_id;
  UPDATE public.surreal_reservations
  SET status = p_status, resolved_at = now(), updated_at = now()
  WHERE id = v_res.id;
END;
$$;

-- A hard-deleted need (e.g. its author deleted the account) frees its reservation.
CREATE OR REPLACE FUNCTION public.fn_release_reservation_on_need_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.fn_close_need_reservation(OLD.id, 'released');
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS tr_release_reservation_on_need_delete ON public.needs;
CREATE TRIGGER tr_release_reservation_on_need_delete
BEFORE DELETE ON public.needs
FOR EACH ROW EXECUTE FUNCTION public.fn_release_reservation_on_need_delete();

-- If the provider's account disappears, the need reopens; if Surreais were already
-- transferred (or the author declared payment) it is closed instead.
CREATE OR REPLACE FUNCTION public.fn_need_provider_removed()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.provider_id IS NULL AND OLD.provider_id IS NOT NULL THEN
    IF OLD.status = 'in_progress' AND NEW.status = 'in_progress' THEN
      NEW.status := 'open';
      NEW.chosen_door := NULL;
    ELSIF OLD.status = 'awaiting_receipt' AND NEW.status = 'awaiting_receipt' THEN
      NEW.status := 'completed';
      NEW.completed_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_need_provider_removed ON public.needs;
CREATE TRIGGER tr_need_provider_removed
BEFORE UPDATE OF provider_id ON public.needs
FOR EACH ROW EXECUTE FUNCTION public.fn_need_provider_removed();

-- ---------------------------------------------------------------------------
-- 4. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_is_admin(p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role = 'admin' OR 'admin' = ANY(COALESCE(roles, '{}')) FROM public.profiles WHERE id = p_profile_id),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.fn_lock_need(p_need_id UUID)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
BEGIN
  SELECT * INTO v_need FROM public.needs WHERE id = p_need_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NEED_NOT_FOUND';
  END IF;
  RETURN v_need;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_need_accepts(p_need public.needs, p_door TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(CASE p_door
    WHEN 'gift' THEN p_need.accepts_gift
    WHEN 'surreal' THEN p_need.surreal_amount IS NOT NULL
    WHEN 'brl' THEN p_need.brl_amount IS NOT NULL
    WHEN 'dual' THEN p_need.dual_surreal_amount IS NOT NULL
  END, false);
$$;

-- ---------------------------------------------------------------------------
-- 5. Transitions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.publish_need(
  p_author_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_accepts_gift BOOLEAN,
  p_surreal_amount NUMERIC,
  p_brl_amount NUMERIC,
  p_dual_brl_amount NUMERIC,
  p_dual_surreal_amount NUMERIC
)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
  v_amount NUMERIC;
  v_wallet_id UUID;
  v_available NUMERIC;
BEGIN
  INSERT INTO public.needs (
    author_id, title, description, accepts_gift,
    surreal_amount, brl_amount, dual_brl_amount, dual_surreal_amount
  )
  VALUES (
    p_author_id, btrim(p_title), btrim(p_description), COALESCE(p_accepts_gift, false),
    p_surreal_amount, p_brl_amount, p_dual_brl_amount, p_dual_surreal_amount
  )
  RETURNING * INTO v_need;

  -- Only one door will be used, so the largest Surreal value covers any choice.
  v_amount := GREATEST(COALESCE(v_need.surreal_amount, 0), COALESCE(v_need.dual_surreal_amount, 0));
  IF v_amount > 0 THEN
    SELECT id, balance - reserved_balance INTO v_wallet_id, v_available
    FROM public.wallets WHERE profile_id = p_author_id FOR UPDATE;

    IF v_wallet_id IS NULL OR v_available < v_amount THEN
      RAISE EXCEPTION 'INSUFFICIENT_AVAILABLE_BALANCE: available=%, required=%', COALESCE(v_available, 0), v_amount;
    END IF;

    INSERT INTO public.surreal_reservations (need_id, wallet_id, amount)
    VALUES (v_need.id, v_wallet_id, v_amount);
    UPDATE public.wallets SET reserved_balance = reserved_balance + v_amount WHERE id = v_wallet_id;
  END IF;

  RETURN v_need;
END;
$$;

CREATE OR REPLACE FUNCTION public.offer_need(
  p_need_id UUID,
  p_provider_id UUID,
  p_door TEXT,
  p_message TEXT DEFAULT NULL
)
RETURNS public.need_offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
  v_offer public.need_offers;
BEGIN
  v_need := public.fn_lock_need(p_need_id);

  IF v_need.status <> 'open' THEN
    RAISE EXCEPTION 'NEED_INVALID_STATUS';
  END IF;
  IF v_need.author_id = p_provider_id THEN
    RAISE EXCEPTION 'NEED_OWN_OFFER';
  END IF;
  IF NOT public.fn_need_accepts(v_need, p_door) THEN
    RAISE EXCEPTION 'NEED_DOOR_NOT_ACCEPTED';
  END IF;

  INSERT INTO public.need_offers (need_id, provider_id, door, message)
  VALUES (p_need_id, p_provider_id, p_door, NULLIF(btrim(p_message), ''))
  ON CONFLICT (need_id, provider_id)
  DO UPDATE SET door = EXCLUDED.door, message = EXCLUDED.message, status = 'pending', created_at = now()
  RETURNING * INTO v_offer;

  RETURN v_offer;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_need_offer(p_offer_id UUID, p_caller UUID)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
  v_offer public.need_offers;
BEGIN
  SELECT * INTO v_offer FROM public.need_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NEED_OFFER_NOT_FOUND';
  END IF;

  v_need := public.fn_lock_need(v_offer.need_id);
  IF v_need.author_id <> p_caller THEN
    RAISE EXCEPTION 'NEED_FORBIDDEN';
  END IF;

  -- Re-read under the need lock: the offer may have been withdrawn meanwhile.
  SELECT * INTO v_offer FROM public.need_offers WHERE id = p_offer_id;
  IF v_need.status <> 'open' OR v_offer.status <> 'pending' THEN
    RAISE EXCEPTION 'NEED_INVALID_STATUS';
  END IF;

  UPDATE public.need_offers SET status = 'accepted' WHERE id = p_offer_id;
  UPDATE public.needs
  SET status = 'in_progress', provider_id = v_offer.provider_id, chosen_door = v_offer.door, updated_at = now()
  WHERE id = v_need.id
  RETURNING * INTO v_need;

  RETURN v_need;
END;
$$;

-- The provider gives up; the need reopens and keeps its reservation.
CREATE OR REPLACE FUNCTION public.withdraw_need(p_need_id UUID, p_caller UUID)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
BEGIN
  v_need := public.fn_lock_need(p_need_id);

  IF v_need.status = 'open' THEN
    UPDATE public.need_offers SET status = 'withdrawn'
    WHERE need_id = p_need_id AND provider_id = p_caller AND status = 'pending';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NEED_FORBIDDEN';
    END IF;
    RETURN v_need;
  END IF;

  IF v_need.provider_id IS DISTINCT FROM p_caller THEN
    RAISE EXCEPTION 'NEED_FORBIDDEN';
  END IF;
  IF v_need.status <> 'in_progress' THEN
    RAISE EXCEPTION 'NEED_INVALID_STATUS';
  END IF;

  UPDATE public.need_offers SET status = 'withdrawn' WHERE need_id = p_need_id AND provider_id = p_caller;
  UPDATE public.needs
  SET status = 'open', provider_id = NULL, chosen_door = NULL, updated_at = now()
  WHERE id = p_need_id
  RETURNING * INTO v_need;

  RETURN v_need;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_need(p_need_id UUID, p_caller UUID)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
  v_is_admin BOOLEAN := public.fn_is_admin(p_caller);
BEGIN
  v_need := public.fn_lock_need(p_need_id);

  IF v_need.author_id <> p_caller AND NOT v_is_admin THEN
    RAISE EXCEPTION 'NEED_FORBIDDEN';
  END IF;
  IF v_need.status IN ('completed', 'cancelled')
     OR (v_need.status = 'awaiting_receipt' AND v_need.chosen_door = 'dual') THEN
    RAISE EXCEPTION 'NEED_INVALID_STATUS';
  END IF;
  IF v_need.status <> 'open' AND NOT v_is_admin THEN
    RAISE EXCEPTION 'NEED_FORBIDDEN';
  END IF;

  PERFORM public.fn_close_need_reservation(p_need_id, 'released');
  UPDATE public.needs SET status = 'cancelled', updated_at = now()
  WHERE id = p_need_id
  RETURNING * INTO v_need;

  RETURN v_need;
END;
$$;

-- The author (or an admin) confirms the service was done; settles by the chosen door.
CREATE OR REPLACE FUNCTION public.confirm_need(
  p_need_id UUID,
  p_caller UUID,
  p_brl_paid BOOLEAN DEFAULT false,
  p_message TEXT DEFAULT NULL
)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
  v_amount NUMERIC := 0;
  v_from_wallet_id UUID;
  v_to_wallet_id UUID;
  v_status TEXT := 'completed';
BEGIN
  v_need := public.fn_lock_need(p_need_id);

  IF v_need.author_id <> p_caller AND NOT public.fn_is_admin(p_caller) THEN
    RAISE EXCEPTION 'NEED_FORBIDDEN';
  END IF;
  IF v_need.status <> 'in_progress' THEN
    RAISE EXCEPTION 'NEED_INVALID_STATUS';
  END IF;

  IF v_need.chosen_door IN ('brl', 'dual') THEN
    IF NOT COALESCE(p_brl_paid, false) THEN
      RAISE EXCEPTION 'NEED_PAYMENT_NOT_DECLARED';
    END IF;
    v_status := 'awaiting_receipt';
  END IF;

  v_amount := CASE v_need.chosen_door
    WHEN 'surreal' THEN v_need.surreal_amount
    WHEN 'dual' THEN v_need.dual_surreal_amount
    ELSE 0
  END;

  -- Unlock first so the balance >= reserved invariant holds while debiting.
  PERFORM public.fn_close_need_reservation(p_need_id, CASE WHEN v_amount > 0 THEN 'consumed' ELSE 'released' END);

  IF v_amount > 0 THEN
    SELECT id INTO v_from_wallet_id FROM public.wallets
    WHERE profile_id = v_need.author_id AND balance - reserved_balance >= v_amount FOR UPDATE;
    IF v_from_wallet_id IS NULL THEN
      RAISE EXCEPTION 'INSUFFICIENT_AVAILABLE_BALANCE: required=%', v_amount;
    END IF;
    SELECT id INTO v_to_wallet_id FROM public.wallets WHERE profile_id = v_need.provider_id FOR UPDATE;
    IF v_to_wallet_id IS NULL THEN
      RAISE EXCEPTION 'Destination wallet not found';
    END IF;

    INSERT INTO public.transactions (from_id, to_id, amount, description)
    VALUES (v_need.author_id, v_need.provider_id, v_amount, 'Praça das Necessidades: ' || v_need.title);
    PERFORM public.fn_record_ledger_entry(v_from_wallet_id, v_to_wallet_id, v_amount, 'need', p_need_id);
  END IF;

  IF v_need.chosen_door = 'gift' THEN
    INSERT INTO public.need_gratitude (need_id, requester_id, provider_id, title, message)
    VALUES (p_need_id, v_need.author_id, v_need.provider_id, v_need.title, NULLIF(btrim(p_message), ''));
  END IF;

  UPDATE public.needs
  SET status = v_status,
      completed_at = CASE WHEN v_status = 'completed' THEN now() END,
      updated_at = now()
  WHERE id = p_need_id
  RETURNING * INTO v_need;

  RETURN v_need;
END;
$$;

-- The provider (or an admin) confirms the Real payment was received.
CREATE OR REPLACE FUNCTION public.confirm_need_receipt(p_need_id UUID, p_caller UUID)
RETURNS public.needs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_need public.needs;
BEGIN
  v_need := public.fn_lock_need(p_need_id);

  IF v_need.provider_id IS DISTINCT FROM p_caller AND NOT public.fn_is_admin(p_caller) THEN
    RAISE EXCEPTION 'NEED_FORBIDDEN';
  END IF;
  IF v_need.status <> 'awaiting_receipt' THEN
    RAISE EXCEPTION 'NEED_INVALID_STATUS';
  END IF;

  UPDATE public.needs SET status = 'completed', completed_at = now(), updated_at = now()
  WHERE id = p_need_id
  RETURNING * INTO v_need;

  RETURN v_need;
END;
$$;

-- Internal RPCs: only the service role (api-needs) and other definer functions call them.
DO $$
DECLARE
  v_signature TEXT;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'fn_close_need_reservation(uuid, text)',
    'fn_is_admin(uuid)',
    'fn_lock_need(uuid)',
    'publish_need(uuid, text, text, boolean, numeric, numeric, numeric, numeric)',
    'offer_need(uuid, uuid, text, text)',
    'accept_need_offer(uuid, uuid)',
    'withdraw_need(uuid, uuid)',
    'cancel_need(uuid, uuid)',
    'confirm_need(uuid, uuid, boolean, text)',
    'confirm_need_receipt(uuid, uuid)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', v_signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', v_signature);
  END LOOP;
END $$;
