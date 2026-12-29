import { useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import { isPushSupported, savePushSubscription } from '../lib/push';

/** Renova a inscrição ao abrir o app autenticado, quando a permissão já foi concedida. */
export function usePushSubscriptionSync() {
  // O perfil só carrega após uma chamada autenticada. Disparar pelo `user` logo após o login
  // faz o pedido sair sem o token, porque a sessão ainda está bloqueada pelo Supabase.
  const { profile } = useAuth();
  const userId = profile?.id;

  useEffect(() => {
    if (!userId || !isPushSupported() || Notification.permission !== 'granted') return;

    savePushSubscription().catch((err) => console.error('Failed to sync push subscription:', err));
  }, [userId]);
}
