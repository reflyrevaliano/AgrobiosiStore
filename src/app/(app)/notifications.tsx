import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { COLORS, styles } from '@/constants/styles';
import { useNotificationCenter } from '@/context/NotificationContext';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';
import {
  cancelSpecificScheduledNotification,
  ensureNotificationChannelAndPermission,
  listActiveScheduledNotifications,
  registerForPushNotificationsAsync,
  scheduleDailyGardenReminder,
  scheduleDelayedAgroNotification,
  triggerInstantAgroNotification,
} from '@/services/notificationService';
import type { ScheduledNotificationItem } from '@/types/notification';

const DAILY_PRESETS = [
  { label: '07:00 Pagi', hour: 7, minute: 0 },
  { label: '12:00 Siang', hour: 12, minute: 0 },
  { label: '17:00 Sore', hour: 17, minute: 0 },
] as const;

const SAMPLE_PUSH_PAYLOAD = '{"screen": "/weather", "topic": "Prakiraan Cuaca Lahan", "promo": "PANEN20"}';

export default function NotificationCenterScreen() {
  const { expoPushToken, setExpoPushToken, eventLogs } = useNotificationCenter();
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(0);
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const [scheduledQueue, setScheduledQueue] = useState<ScheduledNotificationItem[]>([]);

  const refreshQueue = useCallback(async () => {
    const items = await listActiveScheduledNotifications();
    setScheduledQueue(items);
  }, []);

  useEffect(() => {
    void refreshQueue();
  }, [refreshQueue]);

  const handleRegisterPushToken = async () => {
    setTokenError('');
    setTokenLoading(true);
    await triggerLightHaptic();

    try {
      const result = await registerForPushNotificationsAsync();
      if (result.token) {
        setExpoPushToken(result.token);
        await triggerSuccessHaptic();
        Alert.alert('Token Push Berhasil Diperoleh', 'Perangkat Anda siap menerima push jarak jauh dari Expo Push Service.');
      } else {
        await triggerWarningHaptic();
        setTokenError(result.errorReason ?? 'Gagal memperoleh ExponentPushToken.');
      }
    } finally {
      setTokenLoading(false);
    }
  };

  const copyPushToken = async () => {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    await triggerSuccessHaptic();
    Alert.alert('Tersalin', 'ExponentPushToken disalin ke clipboard. Tempel di https://expo.dev/notifications.');
  };

  const copySamplePayload = async () => {
    await Clipboard.setStringAsync(SAMPLE_PUSH_PAYLOAD);
    await triggerLightHaptic();
    Alert.alert('Payload Disalin', 'Contoh JSON Data disalin ke clipboard.');
  };

  const ensureReadyForLocal = async (): Promise<boolean> => {
    const status = await ensureNotificationChannelAndPermission();
    if (!status.granted) {
      await triggerWarningHaptic();
      Alert.alert('Izin Diperlukan', status.reason ?? 'Izinkan notifikasi terlebih dahulu.');
      return false;
    }
    return true;
  };

  const handleInstantLocal = async () => {
    if (!(await ensureReadyForLocal())) return;
    await triggerInstantAgroNotification(
      'Promo Benih Unggul AgrobioStore 🌾',
      'Stok Benih Padi Unggul dan Nutrisi Hidroponik siap dikirim ke lahan Anda hari ini!',
      { screen: '/products/benih-padi', promoCode: 'AGRO10' }
    );
    await triggerSuccessHaptic();
  };

  const handleDelayedDeepLinkTest = async () => {
    if (!(await ensureReadyForLocal())) return;
    const id = await scheduleDelayedAgroNotification(
      'Peringatan Cuaca Lahan (5 Detik) 🌦️',
      'Ketuk notifikasi ini untuk langsung membuka halaman Info Cuaca Pertanian (/weather).',
      5,
      { screen: '/weather', source: 'local-5s-test' }
    );
    setLastScheduledId(id);
    await refreshQueue();
    await triggerSuccessHaptic();
    Alert.alert(
      'Dijadwalkan (5 Detik)',
      'Tutup/minimize atau biarkan aplikasi terbuka, lalu ketuk banner notifikasi untuk menguji deep linking ke /weather.'
    );
  };

  const handleFallbackTest = async () => {
    if (!(await ensureReadyForLocal())) return;
    const id = await scheduleDelayedAgroNotification(
      'Ringkasan AgrobioStore (Fallback /) 🌿',
      'Notifikasi ini tidak membawa field `screen`. Ketuk untuk kembali ke layar Beranda.',
      3,
      { orderId: 'AGRO-FALLBACK' }
    );
    setLastScheduledId(id);
    await refreshQueue();
    await triggerLightHaptic();
    Alert.alert('Dijadwalkan (3 Detik)', 'Ketuk notifikasi ini dalam 3 detik untuk menguji fallback ke Beranda (/).');
  };

  const handleDailyCareAlarm = async () => {
    if (!(await ensureReadyForLocal())) return;
    const preset = DAILY_PRESETS[selectedPresetIdx];
    const id = await scheduleDailyGardenReminder(preset.hour, preset.minute);
    setLastScheduledId(id);
    await refreshQueue();
    await triggerSuccessHaptic();
    Alert.alert(
      'Alarm Harian Dijadwalkan',
      `Pengingat perawatan kebun harian aktif untuk pukul ${preset.label}.\nID: ${id}`
    );
  };

  const handleCancelById = async (id: string) => {
    await cancelSpecificScheduledNotification(id);
    if (lastScheduledId === id) setLastScheduledId(null);
    await refreshQueue();
    await triggerLightHaptic();
    Alert.alert('Dibatalkan', `Notifikasi dengan ID ${id.slice(0, 12)}... berhasil dibatalkan tanpa menghapus antrean lain.`);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Pusat Notifikasi</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>MODUL 6 · PUSH</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Kelola pendaftaran ExponentPushToken jarak jauh, notifikasi lokal &amp; alarm harian, pembatalan ID spesifik, serta uji perutean layar.
      </Text>

      {/* BAGIAN 1: REMOTE PUSH TOKEN & EXPO PUSH TOOL */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>🔑 Token Push Perangkat</Text>
          <Text style={localStyles.tagText}>FCM / APNs</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Ambil ExponentPushToken perangkat fisik Anda untuk menguji pengiriman notifikasi jarak jauh dari expo.dev/notifications.
        </Text>

        <View style={styles.monoBox}>
          <Text style={localStyles.monoLabel}>EXPONENT PUSH TOKEN</Text>
          <Text style={styles.monoText} selectable>
            {expoPushToken || 'Belum ada token. Tekan tombol Daftar Token di bawah.'}
          </Text>
        </View>

        {tokenError ? (
          <View style={localStyles.errorBox}>
            <Text style={localStyles.errorText}>{tokenError}</Text>
          </View>
        ) : null}

        <View style={localStyles.btnRow}>
          <Pressable
            onPress={() => void handleRegisterPushToken()}
            disabled={tokenLoading}
            style={[styles.primaryButton, localStyles.flexBtn, { opacity: tokenLoading ? 0.65 : 1 }]}
          >
            {tokenLoading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryButtonText}>Daftar &amp; Ambil Token</Text>
            )}
          </Pressable>
          {expoPushToken ? (
            <Pressable onPress={() => void copyPushToken()} style={[styles.secondaryButton, localStyles.copyBtn]}>
              <Text style={styles.secondaryButtonText}>Salin Token</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 12 }}>Contoh Data (JSON) untuk expo.dev/notifications</Text>
          <Pressable onPress={() => void copySamplePayload()}>
            <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 11 }}>Salin JSON</Text>
          </Pressable>
        </View>
        <View style={styles.monoBox}>
          <Text style={styles.monoText} selectable>{SAMPLE_PUSH_PAYLOAD}</Text>
        </View>
      </View>

      {/* BAGIAN 2: NOTIFIKASI LOKAL & ALARM HARIAN */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>🔔 Notifikasi Lokal &amp; Terjadwal</Text>
          <Text style={localStyles.tagText}>OFFLINE</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Uji pemicu instan, timer tertunda dengan payload deep link, uji fallback ke beranda, dan alarm perawatan kebun harian (DAILY).
        </Text>

        <Pressable onPress={() => void handleInstantLocal()} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>⚡ Notifikasi Instan (→ Produk Benih)</Text>
        </Pressable>

        <Pressable onPress={() => void handleDelayedDeepLinkTest()} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>⏱️ Pengingat 5 Detik (→ /weather)</Text>
        </Pressable>

        <Pressable onPress={() => void handleFallbackTest()} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>🏠 Uji Tanpa `screen` 3 Detik (Fallback → /)</Text>
        </Pressable>

        <View style={styles.divider} />
        <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 13, marginBottom: 8 }}>
          Alarm Harian Perawatan Tanaman (DAILY Trigger)
        </Text>
        <View style={localStyles.presetRow}>
          {DAILY_PRESETS.map((preset, index) => {
            const active = selectedPresetIdx === index;
            return (
              <Pressable
                key={preset.label}
                onPress={() => {
                  void triggerLightHaptic();
                  setSelectedPresetIdx(index);
                }}
                style={[styles.categoryPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => void handleDailyCareAlarm()} style={[styles.primaryButton, { marginTop: 10 }]}>
          <Text style={styles.primaryButtonText}>⏰ Jadwalkan Alarm Harian ({DAILY_PRESETS[selectedPresetIdx].label})</Text>
        </Pressable>
      </View>

      {/* BAGIAN 3: ANTREAN & PEMBATALAN ID SPESIFIK */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>🗂️ Antrean Terjadwal ({scheduledQueue.length})</Text>
          <Pressable onPress={() => void refreshQueue()}>
            <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 12 }}>Refresh</Text>
          </Pressable>
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Setiap jadwal memiliki ID unik. Anda dapat membatalkan satu notifikasi spesifik tanpa menghapus jadwal lainnya.
        </Text>

        {lastScheduledId ? (
          <Pressable
            onPress={() => void handleCancelById(lastScheduledId)}
            style={{ backgroundColor: COLORS.redLight, borderRadius: 12, paddingVertical: 11, alignItems: 'center', marginTop: 10 }}
          >
            <Text style={{ color: COLORS.red, fontWeight: '800', fontSize: 12 }}>
              Batalkan Jadwal Terakhir ({lastScheduledId.slice(0, 12)}...)
            </Text>
          </Pressable>
        ) : null}

        {scheduledQueue.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>Belum ada notifikasi terjadwal yang sedang mengantre.</Text>
        ) : (
          scheduledQueue.map(item => (
            <View key={item.id} style={localStyles.queueItem}>
              <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 13 }}>{item.title}</Text>
              {item.body ? <Text style={[styles.muted, { fontSize: 12, marginTop: 2 }]}>{item.body}</Text> : null}
              <Text style={[styles.monoText, { marginTop: 6, color: COLORS.muted }]}>ID: {item.id}</Text>
              <Pressable
                onPress={() => void handleCancelById(item.id)}
                style={{ alignSelf: 'flex-start', backgroundColor: COLORS.redLight, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10, marginTop: 8 }}
              >
                <Text style={{ color: COLORS.red, fontWeight: '800', fontSize: 11 }}>Batalkan ID Ini</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* BAGIAN 4: LOG EVENT SIKLUS HIDUP NOTIFIKASI */}
      <View style={styles.panel}>
        <Text style={localStyles.cardTitle}>📥 Log Notifikasi &amp; Routing ({eventLogs.length})</Text>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Mencatat notifikasi yang masuk saat aplikasi aktif (foreground), diketuk dari tray (tap), atau membuka aplikasi dari mati (cold-start).
        </Text>

        {eventLogs.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>Belum ada event notifikasi masuk pada sesi ini.</Text>
        ) : (
          eventLogs.map((log, idx) => (
            <View key={`${log.id}-${log.source}-${idx}`} style={localStyles.queueItem}>
              <View style={styles.row}>
                <Text style={{ color: COLORS.greenDark, fontWeight: '800', fontSize: 11, textTransform: 'uppercase' }}>
                  {log.source} · {log.timestamp}
                </Text>
                <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 11 }}>
                  → {log.targetScreen}
                </Text>
              </View>
              <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 13, marginTop: 4 }}>{log.title}</Text>
              {log.body ? <Text style={[styles.muted, { fontSize: 12, marginTop: 2 }]}>{log.body}</Text> : null}
              <Text style={[styles.monoText, { marginTop: 6 }]}>data: {JSON.stringify(log.data)}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  tagText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  monoLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  errorBox: {
    backgroundColor: COLORS.redLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 12,
    lineHeight: 18,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  flexBtn: {
    flex: 1,
  },
  copyBtn: {
    marginTop: 12,
    paddingHorizontal: 14,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  queueItem: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    backgroundColor: COLORS.surface,
  },
});
