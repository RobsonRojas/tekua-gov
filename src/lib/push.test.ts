import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { apiClient } from './api';
import { removePushSubscription } from './push';
import { usePushSubscriptionSync } from '../hooks/usePushSubscriptionSync';
import { useAuth } from '../context/useAuth';

vi.mock('./api', () => ({
  apiClient: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
}));
vi.mock('../context/useAuth', () => ({ useAuth: vi.fn() }));

const subscription = {
  endpoint: 'https://push.example.com/abc',
  unsubscribe: vi.fn().mockResolvedValue(true),
  toJSON: () => ({ endpoint: 'https://push.example.com/abc', keys: { auth: 'a', p256dh: 'p' } }),
};

describe('inscrição push', () => {
  const originalServiceWorker = navigator.serviceWorker;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'u1' }, profile: { id: 'u1' } } as unknown as ReturnType<typeof useAuth>);
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('PushManager', {});
    vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'BEl62iUY');
    const registration = { pushManager: { getSubscription: vi.fn().mockResolvedValue(subscription) } };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve(registration), getRegistration: () => Promise.resolve(registration) },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    Object.defineProperty(navigator, 'serviceWorker', { value: originalServiceWorker, configurable: true });
  });

  it('renova a inscrição quando a permissão já foi concedida', async () => {
    renderHook(() => usePushSubscriptionSync());

    await vi.waitFor(() =>
      expect(apiClient.invoke).toHaveBeenCalledWith('api-notifications', 'subscribePush', {
        endpoint: subscription.endpoint,
        authKey: 'a',
        p256dhKey: 'p',
      })
    );
  });

  it('espera o perfil carregar antes de renovar', () => {
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'u1' }, profile: null } as unknown as ReturnType<typeof useAuth>);
    renderHook(() => usePushSubscriptionSync());

    expect(apiClient.invoke).not.toHaveBeenCalled();
  });

  it('não renova sem permissão concedida', () => {
    vi.stubGlobal('Notification', { permission: 'default' });
    renderHook(() => usePushSubscriptionSync());

    expect(apiClient.invoke).not.toHaveBeenCalled();
  });

  it('remove a inscrição no servidor e no navegador', async () => {
    await removePushSubscription();

    expect(apiClient.invoke).toHaveBeenCalledWith('api-notifications', 'unsubscribePush', {
      endpoint: subscription.endpoint,
    });
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
});
