import { COLORS, styles } from '@/constants/styles';
import { useNotificationCenter } from '@/context/NotificationContext';
import {
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/services/deviceFeedbackService';
import {
  cancelAllScheduledNotifications,
  cancelSpecificScheduledNotification,
  ensureNotificationChannelAndPermission,
  listActiveScheduledNotifications,
  registerForPushNotificationsAsync,
  scheduleDailyGardenReminder,
  scheduleDelayedAgroNotification,
  triggerInstantAgroNotification,
} from '@/services/notificationService';
import type { ScheduledNotificationItem } from '@/types/notification';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const DAILY_PRESETS = [
  { label: '08:40 Pagi', hour: 8, minute: 40 },
  { label: '12:00 Siang', hour: 12, minute: 0 },
  { label: '16:30 Sore', hour: 16, minute: 30 },
] as const;

const SAMPLE_NOTIFICATION_DATA =
  '{"screen": "/weather", "topic": "Prakiraan Cuaca Lahan", "promo": "PANEN20"}';

export default function NotificationCenterScreen() {
  const { expoPushToken, setExpoPushToken, eventLogs, clearEventLogs } = useNotificationCenter();
  const [tokenLoading, setTokenLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [actionFeedback, setActionFeedback] = useState('');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(0);
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const [scheduledList, setScheduledList] = useState<ScheduledNotificationItem[]>([]);
  // Simpan sementara ID yang baru dibatalkan agar keterlambatan antrean OS tidak menampilkannya ulang.
  const recentlyCancelledRef = useRef<Map<string, number>>(new Map());

  const filterCancelled = useCallback((items: ScheduledNotificationItem[]) => {
    const now = Date.now();
    for (const [id, expiresAt] of recentlyCancelledRef.current.entries()) {
      if (expiresAt <= now) {
        recentlyCancelledRef.current.delete(id);
      }
    }
    return items.filter(item => !recentlyCancelledRef.current.has(item.id));
  }, []);

  const refreshScheduleList = useCallback(async (showFeedback = false) => {
    try {
      const items = await listActiveScheduledNotifications();
      const activeItems = filterCancelled(items);
      setScheduledList(activeItems);
      setLastScheduledId(prev =>
        prev && activeItems.some(item => item.id === prev) ? prev : null
      );
      if (showFeedback) {
        await triggerLightHaptic();
        setActionFeedback(`Daftar jadwal diperbarui (${activeItems.length} notifikasi aktif).`);
      }
    } catch (err: unknown) {
      if (showFeedback) {
        const message = err instanceof Error ? err.message : 'Gagal memuat jadwal notifikasi.';
        setActionFeedback(message);
        if (Platform.OS === 'web') window.alert(message);
        else Alert.alert('Gagal Memuat Jadwal', message);
      }
    }
  }, [filterCancelled]);

  useEffect(() => {
    void refreshScheduleList(false);
  }, [refreshScheduleList]);

  const handleRegisterPushToken = async () => {
    if (tokenLoading) return;
    await triggerLightHaptic();
    setTokenLoading(true);
    setTokenError('');
    try {
      const result = await registerForPushNotificationsAsync();
      if (result.token) {
        setExpoPushToken(result.token);
        await triggerSuccessHaptic();
        Alert.alert('Token Push Siap', 'Token perangkat berhasil dibuat dan siap disalin.');
      } else {
        const reason = result.errorReason ?? 'Gagal mendaftarkan perangkat.';
        setTokenError(reason);
        await triggerWarningHaptic();
        Alert.alert('Token Push Tidak Tersedia', reason);
      }
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : 'Gagal mengambil token push.';
      setTokenError(reason);
      await triggerWarningHaptic();
      Alert.alert('Gagal Mengambil Token', reason);
    } finally {
      setTokenLoading(false);
    }
  };

  const copyPushToken = async () => {
    if (!expoPushToken) {
      await triggerWarningHaptic();
      Alert.alert('Token Belum Tersedia', 'Tekan tombol "Daftar & Ambil Token" terlebih dahulu.');
      return;
    }
    try {
      await Clipboard.setStringAsync(expoPushToken);
      await triggerSuccessHaptic();
      Alert.alert('Token Disalin', 'Token perangkat berhasil disalin ke papan klip.');
    } catch {
      Alert.alert('Gagal Menyalin', 'Tidak dapat menyalin token ke papan klip.');
    }
  };

  const copySampleData = async () => {
    try {
      await Clipboard.setStringAsync(SAMPLE_NOTIFICATION_DATA);
      await triggerLightHaptic();
      Alert.alert('Contoh Data Disalin', 'Format JSON contoh sudah disalin ke papan klip.');
    } catch {
      Alert.alert('Gagal Menyalin', 'Tidak dapat menyalin data contoh.');
    }
  };

  const ensureReadyForLocal = async (): Promise<boolean> => {
    const perm = await ensureNotificationChannelAndPermission();
    if (!perm.granted) {
      await triggerWarningHaptic();
      const reason = perm.reason ?? 'Aktifkan izin notifikasi pada pengaturan perangkat.';
      setActionFeedback(reason);
      Alert.alert('Izin Notifikasi Diperlukan', reason);
      return false;
    }
    return true;
  };

  const handleInstantLocal = async () => {
    if (actionBusy) return;
    await triggerLightHaptic();
    setActionBusy(true);
    try {
      if (!(await ensureReadyForLocal())) return;
      await triggerInstantAgroNotification(
        'Promo Benih Unggul 🌿',
        'Potongan harga benih padi unggul tersedia hari ini. Ketuk untuk membuka detail produk.',
        { screen: '/products/benih-padi', promo: 'PANEN20' }
      );
      await triggerSuccessHaptic();
      setActionFeedback('Notifikasi instan telah dikirim. Ketuk notifikasi di atas layar untuk membuka produk.');
      Alert.alert('Notifikasi Dikirim', 'Ketuk banner notifikasi untuk langsung menuju halaman Produk Benih.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menampilkan notifikasi instan.';
      await triggerWarningHaptic();
      setActionFeedback(msg);
      Alert.alert('Notifikasi Gagal', msg);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelayedWeatherReminder = async () => {
    if (actionBusy) return;
    await triggerLightHaptic();
    setActionBusy(true);
    try {
      if (!(await ensureReadyForLocal())) return;
      const id = await scheduleDelayedAgroNotification(
        'Pembaruan Cuaca Lahan 🌦️',
        'Cek kondisi suhu dan kelembapan lahan sebelum pemupukan. Ketuk untuk membuka Info Cuaca.',
        5,
        { screen: '/weather', topic: 'Prakiraan Cuaca' }
      );
      setLastScheduledId(id);
      await refreshScheduleList(false);
      await triggerSuccessHaptic();
      setActionFeedback('Pengingat 5 detik ke halaman Info Cuaca berhasil dijadwalkan.');
      Alert.alert(
        'Dijadwalkan (5 Detik)',
        'Tunggu 5 detik, lalu ketuk notifikasi yang muncul untuk langsung membuka halaman Info Cuaca.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menjadwalkan pengingat.';
      await triggerWarningHaptic();
      setActionFeedback(msg);
      Alert.alert('Penjadwalan Gagal', msg);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDefaultRouteTest = async () => {
    if (actionBusy) return;
    await triggerLightHaptic();
    setActionBusy(true);
    try {
      if (!(await ensureReadyForLocal())) return;
      const id = await scheduleDelayedAgroNotification(
        'Ringkasan AgrobioStore 🌿',
        'Pengingat harian kebun siap dilihat. Ketuk notifikasi ini untuk kembali ke Beranda.',
        3,
        { orderId: 'AGRO-UMUM' }
      );
      setLastScheduledId(id);
      await refreshScheduleList(false);
      await triggerSuccessHaptic();
      setActionFeedback('Pengingat 3 detik menuju Beranda berhasil dijadwalkan.');
      Alert.alert(
        'Dijadwalkan (3 Detik)',
        'Ketuk notifikasi ini setelah 3 detik untuk langsung membuka halaman Beranda.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menjadwalkan pengingat.';
      await triggerWarningHaptic();
      setActionFeedback(msg);
      Alert.alert('Penjadwalan Gagal', msg);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDailyCareAlarm = async () => {
    if (actionBusy) return;
    await triggerLightHaptic();
    setActionBusy(true);
    try {
      if (!(await ensureReadyForLocal())) return;
      const preset = DAILY_PRESETS[selectedPresetIdx];
      const id = await scheduleDailyGardenReminder(
        preset.hour,
        preset.minute,
        `Waktunya Cek Lahan (${preset.label}) 🌱`,
        'Periksa kelembapan tanah, jadwal penyiraman, dan daftar agenda di AgrobioStore.'
      );
      setLastScheduledId(id);
      await refreshScheduleList(false);
      await triggerSuccessHaptic();
      setActionFeedback(`Alarm perawatan harian pukul ${preset.label} aktif.`);
      Alert.alert(
        'Pengingat Harian Aktif',
        `Alarm perawatan kebun dijadwalkan setiap hari pukul ${preset.label}.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menjadwalkan alarm harian.';
      await triggerWarningHaptic();
      setActionFeedback(msg);
      Alert.alert('Penjadwalan Gagal', msg);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelById = async (id: string) => {
    if (actionBusy) return;
    await triggerLightHaptic();
    setActionBusy(true);

    // Hapus langsung dari tampilan agar respons instan, lalu verifikasi ulang ke antrean OS.
    const previousList = scheduledList;
    recentlyCancelledRef.current.set(id, Date.now() + 15000);
    setScheduledList(curr => curr.filter(item => item.id !== id));
    if (lastScheduledId === id) {
      setLastScheduledId(null);
    }

    try {
      await cancelSpecificScheduledNotification(id);
      await new Promise(resolve => setTimeout(resolve, 300));
      const osItems = await listActiveScheduledNotifications();
      if (osItems.some(item => item.id === id)) {
        // Coba ulang sekali lagi hanya untuk ID tersebut jika OS terlambat memproses penghapusan.
        await cancelSpecificScheduledNotification(id);
      }
      await refreshScheduleList(false);
      await triggerSuccessHaptic();
      const feedback = `Jadwal ${id.slice(0, 10)}... berhasil dibatalkan dan dihapus dari daftar aktif.`;
      setActionFeedback(feedback);
      if (Platform.OS === 'web') window.alert(feedback);
      else Alert.alert('Jadwal Dibatalkan', 'Notifikasi yang dipilih telah dibatalkan.');
    } catch (err: unknown) {
      recentlyCancelledRef.current.delete(id);
      setScheduledList(previousList);
      const msg = err instanceof Error ? err.message : 'Gagal membatalkan jadwal notifikasi.';
      await triggerWarningHaptic();
      setActionFeedback(msg);
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Pembatalan Gagal', msg);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelAll = () => {
    if (actionBusy || scheduledList.length === 0) return;
    const performCancelAll = async () => {
      setActionBusy(true);
      const previousList = scheduledList;
      const expiry = Date.now() + 15000;
      previousList.forEach(item => recentlyCancelledRef.current.set(item.id, expiry));
      setScheduledList([]);
      setLastScheduledId(null);
      try {
        await cancelAllScheduledNotifications();
        await new Promise(resolve => setTimeout(resolve, 300));
        await refreshScheduleList(false);
        await triggerSuccessHaptic();
        setActionFeedback('Semua jadwal notifikasi aktif berhasil dibersihkan.');
      } catch (err: unknown) {
        previousList.forEach(item => recentlyCancelledRef.current.delete(item.id));
        setScheduledList(previousList);
        const msg = err instanceof Error ? err.message : 'Gagal membersihkan jadwal.';
        setActionFeedback(msg);
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('Gagal Membersihkan', msg);
      } finally {
        setActionBusy(false);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Semua notifikasi terjadwal akan dihapus. Lanjutkan?')) {
        void performCancelAll();
      }
      return;
    }

    Alert.alert(
      'Bersihkan Semua Jadwal?',
      'Semua notifikasi terjadwal pada Expo Go (termasuk jadwal uji lama) akan dihapus.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Semua',
          style: 'destructive',
          onPress: () => void performCancelAll(),
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Pusat Notifikasi</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>LOKAL &amp; PUSH</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Atur pengingat perawatan tanaman harian, kirim notifikasi langsung maupun terjadwal, dan kelola token perangkat.
      </Text>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>🔑 Token Push Perangkat</Text>
          <Text style={localStyles.tagText}>FCM / APNs</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Daftarkan perangkat untuk menerima notifikasi jarak jauh melalui server Expo.
        </Text>

        <View style={styles.monoBox}>
          <Text style={localStyles.monoLabel}>TOKEN PERANGKAT</Text>
          <Text style={styles.monoText} selectable>
            {expoPushToken || 'Belum terdaftar. Tekan tombol di bawah untuk mengambil token.'}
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

          <Pressable onPress={() => void copyPushToken()} style={[styles.secondaryButton, localStyles.copyBtn]}>
            <Text style={styles.secondaryButtonText}>Salin Token</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={[styles.muted, { fontSize: 12, fontWeight: '700' }]}>Contoh Data Notifikasi:</Text>
          <Pressable onPress={() => void copySampleData()}>
            <Text style={{ color: COLORS.green, fontSize: 12, fontWeight: '800' }}>Salin Contoh</Text>
          </Pressable>
        </View>
        <View style={styles.monoBox}>
          <Text style={styles.monoText} selectable>{SAMPLE_NOTIFICATION_DATA}</Text>
        </View>
      </View>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>🔔 Notifikasi &amp; Pengingat</Text>
          <Text style={localStyles.tagText}>LOKAL</Text>
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Coba kirim notifikasi langsung, pengingat dengan jeda beberapa detik, atau atur alarm harian kebun.
        </Text>

        {actionFeedback ? (
          <View style={localStyles.infoBox}>
            <Text style={localStyles.infoText}>{actionFeedback}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => void handleInstantLocal()}
          disabled={actionBusy}
          style={[styles.primaryButton, { opacity: actionBusy ? 0.65 : 1 }]}
        >
          <Text style={styles.primaryButtonText}>⚡ Kirim Notifikasi Instan (→ Produk Benih)</Text>
        </Pressable>

        <Pressable
          onPress={() => void handleDelayedWeatherReminder()}
          disabled={actionBusy}
          style={[styles.secondaryButton, { opacity: actionBusy ? 0.65 : 1 }]}
        >
          <Text style={styles.secondaryButtonText}>⏱️ Pengingat 5 Detik (→ Info Cuaca)</Text>
        </Pressable>

        <Pressable
          onPress={() => void handleDefaultRouteTest()}
          disabled={actionBusy}
          style={[styles.secondaryButton, { opacity: actionBusy ? 0.65 : 1 }]}
        >
          <Text style={styles.secondaryButtonText}>🏠 Pengingat 3 Detik (→ Beranda)</Text>
        </Pressable>

        <View style={styles.divider} />
        <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 13 }}>
          Pilih Jadwal Perawatan Kebun Harian
        </Text>
        <View style={localStyles.presetRow}>
          {DAILY_PRESETS.map((preset, idx) => {
            const active = selectedPresetIdx === idx;
            return (
              <Pressable
                key={preset.label}
                onPress={() => {
                  void triggerLightHaptic();
                  setSelectedPresetIdx(idx);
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
        <Pressable
          onPress={() => void handleDailyCareAlarm()}
          disabled={actionBusy}
          style={[styles.primaryButton, { marginTop: 10, opacity: actionBusy ? 0.65 : 1 }]}
        >
          <Text style={styles.primaryButtonText}>
            ⏰ Jadwalkan Alarm Harian ({DAILY_PRESETS[selectedPresetIdx].label})
          </Text>
        </Pressable>
      </View>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>🗂️ Jadwal Notifikasi Aktif ({scheduledList.length})</Text>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {scheduledList.length > 1 ? (
              <Pressable onPress={handleCancelAll} disabled={actionBusy}>
                <Text style={{ color: COLORS.red, fontSize: 12, fontWeight: '800' }}>Hapus Semua</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => void refreshScheduleList(true)}>
              <Text style={{ color: COLORS.green, fontSize: 12, fontWeight: '800' }}>Muat Ulang</Text>
            </Pressable>
          </View>
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Batalkan jadwal tertentu berdasarkan ID tanpa mengganggu pengingat lainnya.
        </Text>

        {lastScheduledId && scheduledList.some(item => item.id === lastScheduledId) ? (
          <Pressable
            onPress={() => void handleCancelById(lastScheduledId)}
            disabled={actionBusy}
            style={[localStyles.cancelRecentBtn, { opacity: actionBusy ? 0.65 : 1 }]}
          >
            <Text style={localStyles.cancelRecentText}>
              ✕ Batalkan Jadwal Terakhir ({lastScheduledId.slice(0, 12)}...)
            </Text>
          </Pressable>
        ) : null}

        {scheduledList.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>Belum ada jadwal notifikasi yang aktif.</Text>
        ) : (
          scheduledList.map(item => (
            <View key={item.id} style={localStyles.queueItem}>
              <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 13 }}>{item.title}</Text>
              {item.body ? <Text style={[styles.muted, { fontSize: 12, marginTop: 2 }]}>{item.body}</Text> : null}
              <Text style={[styles.monoText, { marginTop: 6, color: COLORS.muted }]}>ID: {item.id}</Text>
              <Pressable
                onPress={() => void handleCancelById(item.id)}
                disabled={actionBusy}
                style={localStyles.cancelItemBtn}
              >
                <Text style={localStyles.cancelItemText}>Batalkan Jadwal Ini</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>📥 Riwayat Notifikasi Masuk ({eventLogs.length})</Text>
          {eventLogs.length > 0 ? (
            <Pressable
              onPress={() => {
                void triggerLightHaptic();
                clearEventLogs();
              }}
            >
              <Text style={{ color: COLORS.red, fontSize: 12, fontWeight: '800' }}>Bersihkan</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={[styles.muted, { marginTop: 5 }]}>
          Mencatat notifikasi yang muncul saat aplikasi dibuka maupun saat notifikasi diketuk menuju halaman tujuan.
        </Text>

        {eventLogs.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>Belum ada notifikasi yang diterima pada sesi ini.</Text>
        ) : (
          eventLogs.map((log, idx) => (
            <View key={`${log.id}-${log.source}-${idx}`} style={localStyles.queueItem}>
              <View style={styles.row}>
                <View style={styles.badgePill}>
                  <Text style={styles.badgePillText}>{log.source.toUpperCase()}</Text>
                </View>
                <Text style={{ color: COLORS.muted, fontSize: 11 }}>{log.timestamp}</Text>
              </View>
              <Text style={{ color: COLORS.text, fontWeight: '800', marginTop: 6 }}>{log.title}</Text>
              <Text style={{ color: COLORS.greenDark, fontSize: 12, fontWeight: '700', marginTop: 2 }}>
                Tujuan halaman: {log.targetScreen}
              </Text>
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
    flex: 1,
  },
  tagText: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  monoLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 4,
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
    marginTop: 10,
  },
  queueItem: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
  },
  cancelRecentBtn: {
    backgroundColor: COLORS.redLight,
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 10,
    alignItems: 'center',
  },
  cancelRecentText: {
    color: COLORS.red,
    fontWeight: '800',
    fontSize: 12,
  },
  cancelItemBtn: {
    backgroundColor: COLORS.redLight,
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  cancelItemText: {
    color: COLORS.red,
    fontWeight: '800',
    fontSize: 12,
  },
  infoBox: {
    backgroundColor: COLORS.greenLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  infoText: {
    color: COLORS.greenDark,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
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
});
