import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { COLORS, styles } from '@/constants/styles';
import { useFieldLogs } from '@/context/FieldLogContext';
import {
  formatNetworkTypeLabel,
  isHapticsSupportedPlatform,
  loadHapticsPreference,
  readNetworkDiagnostics,
  setHapticsEnabled,
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/services/deviceFeedbackService';
import type { NetworkDiagnostics } from '@/types/device';

export default function DeviceHubScreen() {
  const liveNetwork = Network.useNetworkState();
  const { savedLocations, savedPhotos, savedDocuments } = useFieldLogs();
  const [diagnostics, setDiagnostics] = useState<NetworkDiagnostics | null>(null);
  const [checkingNetwork, setCheckingNetwork] = useState(false);
  const [networkMessage, setNetworkMessage] = useState('');
  const [hapticsOn, setHapticsOn] = useState(true);
  const [hapticCount, setHapticCount] = useState(0);
  const [hapticMessage, setHapticMessage] = useState(
    'Mengontrol getaran singkat saat menekan tombol keranjang, simpan data, dan peringatan di seluruh aplikasi.'
  );

  const platformSupported = isHapticsSupportedPlatform();

  useEffect(() => {
    void readNetworkDiagnostics().then(setDiagnostics).catch(() => undefined);
    void loadHapticsPreference().then(setHapticsOn);
  }, []);

  const refreshNetworkStatus = async () => {
    if (checkingNetwork) return;
    setCheckingNetwork(true);
    await triggerLightHaptic();
    try {
      const snapshot = await readNetworkDiagnostics();
      setDiagnostics(snapshot);
      setNetworkMessage(`Status jaringan diperbarui pada ${snapshot.checkedAt}.`);
    } catch {
      setNetworkMessage('Gagal memeriksa status jaringan perangkat.');
    } finally {
      setCheckingNetwork(false);
    }
  };

  const handleToggleHaptics = async (next: boolean) => {
    setHapticsOn(next);
    await setHapticsEnabled(next);
    if (next) {
      const fired = await triggerLightHaptic(true);
      setHapticMessage(
        fired
          ? 'Umpan balik getar DIAKTIFKAN untuk seluruh tombol interaktif aplikasi.'
          : 'Diaktifkan, tetapi perangkat/browser ini tidak mendukung motor getar fisik.'
      );
    } else {
      setHapticMessage('Umpan balik getar DINONAKTIFKAN di seluruh aplikasi.');
    }
  };

  const handleTestHaptic = async (mode: 'light' | 'success' | 'warning') => {
    if (!hapticsOn) {
      setHapticMessage('Aktifkan sakelar getar di atas terlebih dahulu untuk mencoba efek getar.');
      return;
    }
    const labelMap = {
      light: 'Getar Ringan (saat pindah tab / menekan tombol)',
      success: 'Getar Sukses (saat simpan produk / checkout / ambil GPS)',
      warning: 'Getar Peringatan (saat izin ditolak / login role salah)',
    };
    const fired =
      mode === 'light'
        ? await triggerLightHaptic(true)
        : mode === 'success'
          ? await triggerSuccessHaptic(true)
          : await triggerWarningHaptic(true);
    setHapticCount((prev) => prev + 1);
    setHapticMessage(
      fired
        ? `Terkirim: ${labelMap[mode]}. Jika tidak terasa, cek pengaturan Getaran/Haptics di HP Anda.`
        : `Simulasi: ${labelMap[mode]} (browser/emulator tidak memiliki getar fisik).`
    );
  };

  const isConnected = diagnostics?.isConnected ?? liveNetwork.isConnected ?? false;
  const connectionType = diagnostics?.connectionType ?? formatNetworkTypeLabel(liveNetwork.type);
  const internetReachable = diagnostics?.isInternetReachable ?? liveNetwork.isInternetReachable ?? false;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Perangkat &amp; Lahan</Text>
      <Text style={styles.muted}>
        Pusat pengelolaan buku catatan lahan digital (lokasi GPS, foto tanaman, dokumen arsip) serta pengaturan perangkat.
      </Text>

      {/* Ringkasan Buku Catatan Lahan */}
      <View style={localStyles.summaryRow}>
        <Pressable onPress={() => router.push('/device-location')} style={localStyles.summaryCard}>
          <Text style={localStyles.summaryCount}>{savedLocations.length}</Text>
          <Text style={localStyles.summaryLabel}>📍 Lokasi</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/device-camera')} style={localStyles.summaryCard}>
          <Text style={localStyles.summaryCount}>{savedPhotos.length}</Text>
          <Text style={localStyles.summaryLabel}>📷 Foto</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/device-document')} style={localStyles.summaryCard}>
          <Text style={localStyles.summaryCount}>{savedDocuments.length}</Text>
          <Text style={localStyles.summaryLabel}>📄 Dokumen</Text>
        </Pressable>
      </View>

      {/* Network Diagnostics */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>📡 Status Jaringan Lapangan</Text>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>EXPO-NETWORK</Text>
          </View>
        </View>
        <Text style={[styles.muted, { marginTop: 6 }]}>
          Memeriksa konektivitas perangkat sebelum sinkronisasi pesanan cloud &amp; cuaca.
        </Text>

        <View style={styles.monoBox}>
          <Text style={styles.monoText}>Status Koneksi : {isConnected ? 'Terhubung' : 'Terputus'}</Text>
          <Text style={styles.monoText}>Jenis Jaringan : {connectionType}</Text>
          <Text style={styles.monoText}>Akses Internet : {internetReachable ? 'Tersedia' : 'Periksa Sinyal'}</Text>
          {diagnostics ? <Text style={styles.monoText}>Dicek Pukul    : {diagnostics.checkedAt}</Text> : null}
        </View>

        {networkMessage ? (
          <Text style={[styles.muted, { fontSize: 12, color: COLORS.greenDark, marginTop: 8, fontWeight: '700' }]}>
            {networkMessage}
          </Text>
        ) : null}

        <Pressable
          onPress={() => void refreshNetworkStatus()}
          disabled={checkingNetwork}
          style={[styles.secondaryButton, { opacity: checkingNetwork ? 0.65 : 1 }]}
        >
          <Text style={styles.secondaryButtonText}>
            {checkingNetwork ? 'Memeriksa Jaringan...' : 'Periksa Ulang Jaringan'}
          </Text>
        </Pressable>
      </View>

      {/* Real Global Haptics Preference Card */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={[localStyles.cardTitle, { flex: 1 }]}>📳 Umpan Balik Taktil (Getar)</Text>
          <Switch
            value={hapticsOn}
            onValueChange={(value) => void handleToggleHaptics(value)}
            trackColor={{ false: '#CBD5CE', true: COLORS.greenLight }}
            thumbColor={hapticsOn ? COLORS.green : '#7A857D'}
          />
        </View>
        <Text style={[styles.muted, { marginTop: 6, fontSize: 12 }]}>
          Fungsi: memberi getaran responsif di seluruh aplikasi saat menambah keranjang, menyimpan catatan, dan saat muncul peringatan. Status:{' '}
          <Text style={{ fontWeight: '800', color: hapticsOn ? COLORS.greenDark : COLORS.red }}>
            {hapticsOn ? 'AKTIF' : 'NONAKTIF'}
          </Text>
          {' · '}
          {platformSupported ? 'HP Android/iOS didukung' : 'Mode web (getar fisik tidak tersedia)'}
        </Text>

        <View style={localStyles.feedbackBox}>
          <Text style={localStyles.feedbackText}>
            {hapticMessage}
            {hapticCount > 0 ? ` (Uji ke-${hapticCount})` : ''}
          </Text>
        </View>

        <View style={localStyles.buttonRow}>
          <Pressable onPress={() => void handleTestHaptic('light')} style={[styles.secondaryButton, localStyles.thirdBtn]}>
            <Text style={[styles.secondaryButtonText, { fontSize: 12 }]}>Ringan</Text>
          </Pressable>
          <Pressable onPress={() => void handleTestHaptic('success')} style={[styles.primaryButton, localStyles.thirdBtn]}>
            <Text style={[styles.primaryButtonText, { fontSize: 12 }]}>Sukses</Text>
          </Pressable>
          <Pressable onPress={() => void handleTestHaptic('warning')} style={[localStyles.warnBtn, localStyles.thirdBtn]}>
            <Text style={localStyles.warnBtnText}>Peringatan</Text>
          </Pressable>
        </View>
      </View>

      {/* Sensor & Document CRUD Hub */}
      <View style={styles.panel}>
        <Text style={localStyles.cardTitle}>🧰 Buku Catatan Sensor &amp; Dokumen</Text>
        <Text style={[styles.muted, { marginTop: 4, marginBottom: 4 }]}>
          Semua fitur di bawah kini mendukung simpan permanen, edit catatan, dan hapus data langsung dari perangkat.
        </Text>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-location');
          }}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>
            📍 GPS Lokasi Lahan ({savedLocations.length} tersimpan)
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-camera');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>
            📷 Kamera Dokumentasi ({savedPhotos.length} foto)
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-document');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>
            📄 Arsip Dokumen &amp; Bukti ({savedDocuments.length} file)
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  summaryCount: {
    color: COLORS.greenDark,
    fontSize: 22,
    fontWeight: '900',
  },
  summaryLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  feedbackBox: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  feedbackText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  thirdBtn: {
    flex: 1,
    marginTop: 10,
    paddingHorizontal: 6,
  },
  warnBtn: {
    backgroundColor: COLORS.goldLight,
    borderWidth: 1,
    borderColor: '#EBC892',
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
  },
  warnBtnText: {
    color: '#8B571E',
    fontWeight: '800',
    fontSize: 12,
  },
});
