import { apiClient } from './api';

const LOGOUT_TIMEOUT_MS = 3000;

const urlBase64ToUint8Array = (base64String: string) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from(rawData, (char) => char.charCodeAt(0));
};

export const isPushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Cria (ou recupera) a inscrição do dispositivo e salva para o usuário atual. */
export async function savePushSubscription(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    throw new Error('VAPID public key is not configured.');
  }

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }));

  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.auth || !keys?.p256dh) {
    throw new Error('Invalid subscription format.');
  }

  const { error } = await apiClient.invoke('api-notifications', 'subscribePush', {
    endpoint,
    authKey: keys.auth,
    p256dhKey: keys.p256dh,
  });
  if (error) {
    throw new Error(error);
  }
}

/** Desvincula o dispositivo no logout. Nunca impede nem atrasa indefinidamente a saída. */
export async function removePushSubscription(): Promise<void> {
  if (!isPushSupported()) return;

  const remove = async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;

    await apiClient.invoke('api-notifications', 'unsubscribePush', { endpoint: subscription.endpoint });
    // Mesmo que o servidor falhe, o endpoint deixa de funcionar e é limpo no próximo envio
    await subscription.unsubscribe();
  };

  try {
    await Promise.race([remove(), new Promise((resolve) => setTimeout(resolve, LOGOUT_TIMEOUT_MS))]);
  } catch (err) {
    console.error('Failed to remove push subscription:', err);
  }
}
