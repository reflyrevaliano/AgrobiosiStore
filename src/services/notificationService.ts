import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type {
  PushRegistrationResult,
  ScheduledNotificationItem,
} from '@/types/notification';

export const AGRO_NOTIFICATION_CHANNEL_ID = 'agrobiostore-alerts';

export async function ensureNotificationChannelAndPermission(): Promise<{
  granted: boolean;
  reason?: string;
}> {
  if (Platform.OS === 'web') {
    return {
      granted: false,
      reason: 'Notifikasi perangkat hanya berjalan di Android/iOS melalui Expo Go.',
    };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(AGRO_NOTIFICATION_CHANNEL_ID, {
      name: 'Notifikasi AgrobioStore',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1F6B43',
      sound: 'default',
    });

    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pemberitahuan Umum',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1F6B43',
      sound: 'default',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return {
      granted: false,
      reason: 'Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan perangkat.',
    };
  }

  return { granted: true };
}

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return {
      token: null,
      errorReason: 'Push token jarak jauh hanya tersedia pada perangkat fisik Android/iOS.',
    };
  }

  // STEP 1: Validasi perangkat fisik (emulator tidak memiliki hardware push token).
  if (!Device.isDevice) {
    return {
      token: null,
      errorReason: 'Harus menggunakan perangkat fisik Android/iOS. Emulator tidak dapat menghasilkan ExponentPushToken.',
    };
  }

  // STEP 2 & 3: Konfigurasi saluran Android & permintaan izin.
  const permission = await ensureNotificationChannelAndPermission();
  if (!permission.granted) {
    return {
      token: null,
      errorReason: permission.reason ?? 'Izin notifikasi belum diberikan.',
    };
  }

  // STEP 4: Ambil ExponentPushToken unik menggunakan projectId EAS.
  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );

    return { token: pushTokenData.data };
  } catch (error: unknown) {
    const rawMessage = error instanceof Error ? error.message : 'Gagal mengambil push token.';
    if (rawMessage.includes('projectId')) {
      return {
        token: null,
        errorReason: 'Project ID EAS belum terhubung pada app.json. Jalankan `npx.cmd eas-cli init` di folder DEMO06 lalu muat ulang Expo.',
      };
    }
    return { token: null, errorReason: rawMessage };
  }
}

export async function triggerInstantAgroNotification(
  title: string,
  body: string,
  data: Record<string, unknown> = {}
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: null,
  });
}

export async function scheduleDelayedAgroNotification(
  title: string,
  body: string,
  seconds: number,
  data: Record<string, unknown> = {}
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
      channelId: Platform.OS === 'android' ? AGRO_NOTIFICATION_CHANNEL_ID : undefined,
    },
  });
}

export async function scheduleDailyGardenReminder(
  hour: number,
  minute: number,
  title = 'Pengingat Perawatan Kebun 🌿',
  body = 'Waktunya cek kelembapan tanah, stok pupuk, dan prakiraan cuaca di AgrobioStore!'
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: { screen: '/weather', reminderType: 'daily-care' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: Platform.OS === 'android' ? AGRO_NOTIFICATION_CHANNEL_ID : undefined,
    },
  });
}

export async function cancelSpecificScheduledNotification(
  notificationId: string
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function listActiveScheduledNotifications(): Promise<ScheduledNotificationItem[]> {
  if (Platform.OS === 'web') return [];
  const items = await Notifications.getAllScheduledNotificationsAsync();
  return items.map(item => ({
    id: item.identifier,
    title: item.content.title ?? '(Tanpa Judul)',
    body: item.content.body ?? '',
  }));
}
