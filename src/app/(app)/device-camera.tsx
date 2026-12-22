import { useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { COLORS, styles } from '@/constants/styles';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';
import type { CapturedFieldPhoto } from '@/types/device';

export default function DeviceCameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [takingPhoto, setTakingPhoto] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedFieldPhoto | null>(null);
  const cameraRef = useRef<CameraView | null>(null);

  function toggleCameraFacing() {
    void triggerLightHaptic();
    setCameraError('');
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  }

  async function handleTakePhoto() {
    if (takingPhoto) return;
    if (!cameraRef.current) {
      await triggerWarningHaptic();
      Alert.alert('Kamera belum siap', 'Tunggu sebentar hingga pratinjau kamera muncul.');
      return;
    }

    setTakingPhoto(true);
    await triggerLightHaptic();
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) {
        throw new Error('Gambar tidak berhasil diambil dari kamera.');
      }
      setCapturedPhoto({
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
        facing,
        capturedAt: new Date().toLocaleTimeString('id-ID'),
      });
      await triggerSuccessHaptic();
    } catch (error: unknown) {
      await triggerWarningHaptic();
      Alert.alert(
        'Gagal mengambil foto',
        error instanceof Error ? error.message : 'Pastikan dijalankan pada perangkat fisik dengan izin kamera aktif.'
      );
    } finally {
      setTakingPhoto(false);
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
        Kamera aktif: {facing === 'back' ? 'Belakang' : 'Depan'}. Arahkan ke tanaman atau kemasan barang untuk mengambil foto dokumentasi.
      </Text>

      <View style={localStyles.cameraFrame}>
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          onCameraReady={() => setCameraError('')}
          onMountError={event => setCameraError(event.message || 'Kamera gagal dimuat pada perangkat.')}
        />
      </View>

      {cameraError ? (
        <Text style={[styles.muted, { color: COLORS.red, marginTop: 8 }]}>{cameraError}</Text>
      ) : null}

      <View style={localStyles.actionRow}>
        <Pressable onPress={toggleCameraFacing} style={[styles.secondaryButton, localStyles.actionBtn]}>
          <Text style={styles.secondaryButtonText}>🔄 Ganti Kamera ({facing})</Text>
        </Pressable>
        <Pressable
          onPress={() => void handleTakePhoto()}
          disabled={takingPhoto}
          style={[styles.primaryButton, localStyles.actionBtn, { opacity: takingPhoto ? 0.65 : 1 }]}
        >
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
