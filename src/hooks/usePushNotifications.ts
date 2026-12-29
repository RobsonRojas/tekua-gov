import { useState, useEffect } from 'react';
import { savePushSubscription } from '../lib/push';
import { useAuth } from '../context/useAuth';

export function usePushNotifications() {
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const subscribeUser = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setError('Push messaging is not supported in your browser.');
      return false;
    }

    if (!user) {
      setError('User not authenticated.');
      return false;
    }

    setIsSubscribing(true);
    setError(null);

    try {
      // Ask for permission
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        throw new Error('Permission not granted for Notification');
      }

      await savePushSubscription();

      setIsSubscribing(false);
      return true;
    } catch (err: any) {
      console.error('Failed to subscribe user:', err);
      setError(err.message || 'Failed to subscribe to push notifications.');
      setIsSubscribing(false);
      return false;
    }
  };

  return { permission, subscribeUser, isSubscribing, error };
}
