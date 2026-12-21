/*
==================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 EXPORT DEFAULT FUNCTION
    2.1 STATE & HOOK SECTION
    2.2 FUNCTION SECTION
    2.3 MAIN RENDER SECTION
        3.1 MAIN SCROLL CONTAINER
        4.1 PAGE HEADER
        4.2 NETWORK DIAGNOSTICS CARD (EXPO-NETWORK)
        4.3 HAPTIC FEEDBACK TEST CARD (EXPO-HAPTICS)
        4.4 NATIVE DEVICE FEATURES MENU
1.3 STYLESHEET SECTION (SHARED + LOCAL)
==================================================
*/

// 1.1 IMPORTS SECTION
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

// 1.2 EXPORT DEFAULT FUNCTION
export default function DeviceHubScreen() {
  // 2.1 STATE & HOOK SECTION
  const liveNetwork = Network.useNetworkState();
  const [diagnostics, setDiagnostics] = useState<NetworkDiagnostics | null>(null);
  const [hapticMessage, setHapticMessage] = useState('Tekan tombol di bawah untuk menguji getaran taktil perangkat.');

  // 2.2 FUNCTION SECTION
  const refreshNetworkStatus = async () => {
    await triggerLightHaptic();
    const snapshot = await readNetworkDiagnostics();
    setDiagnostics(snapshot);
  };

  const handleTestHaptic = async (mode: 'light' | 'success') => {
    if (mode === 'light') {
      await triggerLightHaptic();
      setHapticMessage('Umpan balik haptic ringan (ImpactFeedbackStyle.Light) dijalankan.');
    } else {
      await triggerSuccessHaptic();
      setHapticMessage('Umpan balik haptic sukses (NotificationFeedbackType.Success) dijalankan.');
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
        Integrasi Native Device Access Modul 5 untuk membantu verifikasi lokasi lahan, foto kondisi tanaman, unggah dokumen, serta cek jaringan lapangan.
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

        <Pressable onPress={() => void refreshNetworkStatus()} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Periksa Ulang Jaringan</Text>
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

      {/* 4.4 NATIVE DEVICE FEATURES MENU */}
      <View style={styles.panel}>
        <Text style={localStyles.cardTitle}>🧰 Fitur Sensor & Dokumen Native</Text>
        <Text style={[styles.muted, { marginTop: 4, marginBottom: 4 }]}>
          Pilih modul perangkat yang ingin dijalankan dan diuji pada perangkat fisik.
        </Text>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-location');
          }}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>📍 GPS Lokasi Lahan (expo-location)</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-camera');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>📷 Kamera Dokumentasi Tanaman (expo-camera)</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void triggerLightHaptic();
            router.push('/device-document');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>📄 Pilih Dokumen / Bukti (expo-document-picker)</Text>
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
