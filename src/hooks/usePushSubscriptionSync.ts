import { useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import { isPushSupported, savePushSubscription } from '../lib/push';

/** Renova a inscrição ao abrir o app autenticado, quando a permissão já foi concedida. */
export function usePushSubscriptionSync() {
  const { user } = useAuth();
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !isPushSupported() || Notification.permission !== 'granted') return;

    savePushSubscription().catch((err) => console.error('Failed to sync push subscription:', err));
  }, [userId]);
}
