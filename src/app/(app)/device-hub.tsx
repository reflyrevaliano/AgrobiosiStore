import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { COLORS, styles } from '@/constants/styles';
import {
  formatNetworkTypeLabel,
  readNetworkDiagnostics,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from '@/services/deviceFeedbackService';
import type { NetworkDiagnostics } from '@/types/device';

export default function DeviceHubScreen() {
  const liveNetwork = Network.useNetworkState();
  const [diagnostics, setDiagnostics] = useState<NetworkDiagnostics | null>(null);
  const [checkingNetwork, setCheckingNetwork] = useState(false);
  const [networkMessage, setNetworkMessage] = useState('');
  const [hapticMessage, setHapticMessage] = useState('Tekan tombol di bawah untuk menguji getaran taktil perangkat.');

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

  const handleTestHaptic = async (mode: 'light' | 'success') => {
    if (mode === 'light') {
      await triggerLightHaptic();
      setHapticMessage('Umpan balik getar ringan aktif.');
    } else {
      await triggerSuccessHaptic();
      setHapticMessage('Umpan balik getar konfirmasi aktif.');
    }
  };

  useEffect(() => {
    void readNetworkDiagnostics().then(setDiagnostics).catch(() => undefined);
  }, []);

  const isConnected = diagnostics?.isConnected ?? liveNetwork.isConnected ?? false;
  const connectionType = diagnostics?.connectionType ?? formatNetworkTypeLabel(liveNetwork.type);
  const internetReachable = diagnostics?.isInternetReachable ?? liveNetwork.isInternetReachable ?? false;

  // 2.3 MAIN RENDER SECTION
  return (
    // 3.1 MAIN SCROLL CONTAINER
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* 4.1 PAGE HEADER */}
      <Text style={styles.pageTitle}>Perangkat & Lahan</Text>
      <Text style={styles.muted}>
        Gunakan sensor GPS, kamera, dokumen, dan status jaringan perangkat untuk mendata kondisi lahan secara langsung.
      </Text>

      {/* 4.2 NETWORK DIAGNOSTICS CARD (EXPO-NETWORK) */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>📡 Status Jaringan Lapangan</Text>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>EXPO-NETWORK</Text>
          </View>
        </View>
        <Text style={[styles.muted, { marginTop: 6 }]}>
          Memeriksa konektivitas perangkat sebelum sinkronisasi pesanan cloud & cuaca.
        </Text>

        <View style={styles.monoBox}>
          <Text style={styles.monoText}>Status Koneksi : {isConnected ? 'Terhubung' : 'Terputus'}</Text>
          <Text style={styles.monoText}>Jenis Jaringan : {connectionType}</Text>
          <Text style={styles.monoText}>Akses Internet : {internetReachable ? 'Tersedia' : 'Periksa Sinyal'}</Text>
          {diagnostics ? <Text style={styles.monoText}>Dicek Pukul    : {diagnostics.checkedAt}</Text> : null}
        </View>

        {networkMessage ? <Text style={[styles.muted, { fontSize: 12, color: COLORS.greenDark, marginTop: 8, fontWeight: '700' }]}>{networkMessage}</Text> : null}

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

      {/* 4.3 HAPTIC FEEDBACK TEST CARD (EXPO-HAPTICS) */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>📳 Umpan Balik Taktil</Text>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>EXPO-HAPTICS</Text>
          </View>
        </View>
        <Text style={[styles.muted, { marginTop: 6 }]}>{hapticMessage}</Text>
        <View style={localStyles.buttonRow}>
          <Pressable onPress={() => void handleTestHaptic('light')} style={[styles.secondaryButton, localStyles.halfBtn]}>
            <Text style={styles.secondaryButtonText}>Getar Ringan</Text>
          </Pressable>
          <Pressable onPress={() => void handleTestHaptic('success')} style={[styles.primaryButton, localStyles.halfBtn]}>
            <Text style={styles.primaryButtonText}>Getar Sukses</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={localStyles.cardTitle}>🧰 Fitur Sensor & Dokumen</Text>
        <Text style={[styles.muted, { marginTop: 4, marginBottom: 4 }]}>
          Pilih fitur perangkat di bawah ini untuk langsung digunakan.
        </Text>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-location');
          }}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>📍 GPS Lokasi Lahan</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-camera');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>📷 Kamera Dokumentasi Tanaman</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-document');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>📄 Pilih Dokumen / Bukti</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// 1.3 STYLESHEET SECTION
const localStyles = StyleSheet.create({
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  halfBtn: {
    flex: 1,
    marginTop: 10,
  },
});
