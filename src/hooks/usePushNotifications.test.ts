import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { usePushNotifications } from './usePushNotifications';
import { apiClient } from '../lib/api';
import { useAuth } from '../context/useAuth';

// O setup global simula este hook; aqui testamos o real
vi.unmock('../hooks/usePushNotifications');

vi.mock('../lib/api', () => ({
  apiClient: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
}));

vi.mock('../context/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('usePushNotifications Hook', () => {
  const originalNotification = window.Notification;
  const originalNavigator = window.navigator;

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'test-user-123' },
    } as any);

    // Mock Notification API
    global.Notification = {
      permission: 'default',
      requestPermission: vi.fn().mockResolvedValue('granted'),
    } as any;

    // Mock PushManager
    global.PushManager = {} as any;

    // Mock Service Worker API
    Object.defineProperty(global.navigator, 'serviceWorker', {
      value: {
        ready: Promise.resolve({
          pushManager: {
            getSubscription: vi.fn().mockResolvedValue(null),
            subscribe: vi.fn().mockResolvedValue({
              toJSON: () => ({
                endpoint: 'https://push.example.com/endpoint123',
                keys: {
                  auth: 'auth-key-mock',
                  p256dh: 'p256dh-key-mock',
                },
              }),
            }),
          },
        }),
      },
      configurable: true,
    });

    // Provide a fake base64 string for VAPID
    import.meta.env.VITE_VAPID_PUBLIC_KEY = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';
  });

  afterEach(() => {
    global.Notification = originalNotification;
    delete (global as any).PushManager;
    Object.defineProperty(global.navigator, 'serviceWorker', {
      value: originalNavigator.serviceWorker,
      configurable: true,
    });
  });

  it('initializes with default permission', () => {
    const { result } = renderHook(() => usePushNotifications());
    expect(result.current.permission).toBe('default');
  });

  it('subscribes successfully and saves through the API', async () => {
    const { result } = renderHook(() => usePushNotifications());

    let success;
    await act(async () => {
      success = await result.current.subscribeUser();
    });

    expect(success).toBe(true);
    expect(global.Notification.requestPermission).toHaveBeenCalled();
    expect(apiClient.invoke).toHaveBeenCalledWith('api-notifications', 'subscribePush', {
      endpoint: 'https://push.example.com/endpoint123',
      authKey: 'auth-key-mock',
      p256dhKey: 'p256dh-key-mock',
    });
  });

  it('reports the error when saving fails', async () => {
    vi.mocked(apiClient.invoke).mockResolvedValueOnce({ data: null, error: 'db error' });
    const { result } = renderHook(() => usePushNotifications());

    let success;
    await act(async () => {
      success = await result.current.subscribeUser();
    });

    expect(success).toBe(false);
    expect(result.current.error).toBe('db error');
  });

  it('returns false if permission is denied', async () => {
    global.Notification.requestPermission = vi.fn().mockResolvedValue('denied');
    
    const { result } = renderHook(() => usePushNotifications());

    let success;
    await act(async () => {
      success = await result.current.subscribeUser();
    });

    expect(success).toBe(false);
    expect(result.current.error).toBe('Permission not granted for Notification');
    expect(apiClient.invoke).not.toHaveBeenCalled();
  });
});
