/*
==================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 EXPORT DEFAULT FUNCTION
    2.1 STATE SECTION
    2.2 FUNCTION SECTION
    2.3 CONDITIONAL RENDERING
    2.4 MAIN RENDERING
1.3 STYLESHEET SECTION
==================================================
*/

// 1.1 IMPORTS SECTION
import { useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { COLORS, styles } from '@/constants/styles';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';
import type { CapturedFieldPhoto } from '@/types/device';

// 1.2 EXPORT DEFAULT FUNCTION
export default function DeviceCameraScreen() {
  // 2.1 STATE SECTION
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedFieldPhoto | null>(null);
  const cameraRef = useRef<CameraView | null>(null);

  // 2.2 FUNCTION SECTION
  function toggleCameraFacing() {
    void triggerLightHaptic();
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  }

  async function handleTakePhoto() {
    if (!cameraRef.current || !cameraReady) {
      Alert.alert('Kamera belum siap', 'Tunggu sebentar hingga pratinjau kamera aktif.');
      return;
    }

    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      setCapturedPhoto({
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
        facing,
        capturedAt: new Date().toLocaleTimeString('id-ID'),
      });
      await triggerSuccessHaptic();
    } catch (error: unknown) {
      Alert.alert(
        'Gagal mengambil foto',
        error instanceof Error ? error.message : 'Pastikan dijalankan pada perangkat fisik.'
      );
    }
  }

  // 2.3 CONDITIONAL RENDERING
  if (!permission) {
    return (
      <View style={[styles.screen, localStyles.centerBox]}>
        <Text style={styles.muted}>Memeriksa izin kamera perangkat...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.screen, localStyles.centerBox]}>
        <View style={[styles.panel, { width: '100%' }]}>
          <Text style={styles.pageTitle}>Akses Kamera</Text>
          <Text style={styles.muted}>
            AgrobioStore membutuhkan izin kamera untuk mengambil foto kondisi daun, tanah, atau bukti penerimaan barang.
          </Text>
          <Pressable onPress={() => void requestPermission()} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Izinkan Kamera</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // 2.4 MAIN RENDERING
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Kamera Tanaman</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>EXPO-CAMERA</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Mode aktif: Kamera {facing === 'back' ? 'Belakang' : 'Depan'}. Pastikan wadah kamera memiliki ukuran (flex: 1) agar pratinjau tampil penuh.
      </Text>

      <View style={localStyles.cameraFrame}>
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          onCameraReady={() => setCameraReady(true)}
        />
      </View>

      <View style={localStyles.actionRow}>
        <Pressable onPress={toggleCameraFacing} style={[styles.secondaryButton, localStyles.actionBtn]}>
          <Text style={styles.secondaryButtonText}>🔄 Ganti Kamera ({facing})</Text>
        </Pressable>
        <Pressable onPress={() => void handleTakePhoto()} style={[styles.primaryButton, localStyles.actionBtn]}>
          <Text style={styles.primaryButtonText}>📸 Ambil Foto</Text>
        </Pressable>
      </View>

      {capturedPhoto ? (
        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={localStyles.previewTitle}>Hasil Dokumentasi</Text>
            <Text style={styles.muted}>{capturedPhoto.capturedAt}</Text>
          </View>
          <Image source={{ uri: capturedPhoto.uri }} style={localStyles.previewImage} resizeMode="cover" />
          <Text style={[styles.muted, { marginTop: 8 }]}>
            Resolusi: {capturedPhoto.width} × {capturedPhoto.height} px · Kamera {capturedPhoto.facing}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

// 1.3 STYLESHEET SECTION
const localStyles = StyleSheet.create({
  centerBox: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraFrame: {
    height: 360,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0F2217',
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    marginTop: 12,
  },
  previewTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: 14,
    marginTop: 10,
    backgroundColor: COLORS.greenLight,
  },
});
