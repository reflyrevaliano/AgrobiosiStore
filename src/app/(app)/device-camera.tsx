import { useRef, useState } from 'react';
import {
  Alert, Image, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { COLORS, styles } from '@/constants/styles';
import { useFieldLogs } from '@/context/FieldLogContext';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';
import type { CapturedFieldPhoto, SavedFieldPhoto } from '@/types/device';

export default function DeviceCameraScreen() {
  const { savedPhotos, addPhoto, updatePhoto, deletePhoto } = useFieldLogs();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedFieldPhoto | null>(null);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoNote, setPhotoNote] = useState('');
  const [notice, setNotice] = useState('');
  const [brokenUris, setBrokenUris] = useState<Record<string, boolean>>({});

  // State edit foto tersimpan
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');

  const cameraRef = useRef<CameraView | null>(null);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
    else Alert.alert(title, message);
  };

  function toggleCameraFacing() {
    void triggerLightHaptic();
    setCameraError('');
    setFacing((current) => (current === 'back' ? 'front' : 'back'));
  }

  async function handleTakePhoto() {
    if (takingPhoto) return;
    if (!cameraRef.current) {
      await triggerWarningHaptic();
      notify('Kamera belum siap', 'Tunggu sebentar hingga pratinjau kamera muncul.');
      return;
    }

    setTakingPhoto(true);
    setNotice('');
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
        capturedAt: new Date().toLocaleString('id-ID'),
      });
      await triggerSuccessHaptic();
    } catch (error: unknown) {
      await triggerWarningHaptic();
      notify(
        'Gagal mengambil foto',
        error instanceof Error ? error.message : 'Pastikan dijalankan pada perangkat fisik dengan izin kamera aktif.'
      );
    } finally {
      setTakingPhoto(false);
    }
  }

  function handleSavePhoto() {
    if (!capturedPhoto) return;
    const title = photoTitle.trim();
    if (title.length < 2) {
      notify('Judul wajib diisi', 'Contoh: Kondisi Daun Cabai Blok A.');
      return;
    }
    addPhoto({
      ...capturedPhoto,
      title,
      note: photoNote.trim(),
    });
    setPhotoTitle('');
    setPhotoNote('');
    setCapturedPhoto(null);
    setNotice(`Foto "${title}" disimpan ke galeri dokumentasi lahan.`);
    void triggerSuccessHaptic();
  }

  function startEdit(item: SavedFieldPhoto) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditNote(item.note);
  }

  function saveEdit() {
    if (!editingId) return;
    if (editTitle.trim().length < 2) {
      notify('Judul terlalu singkat', 'Judul dokumentasi minimal 2 karakter.');
      return;
    }
    updatePhoto(editingId, { title: editTitle, note: editNote });
    setEditingId(null);
    setNotice('Judul & catatan foto berhasil diperbarui.');
    void triggerSuccessHaptic();
  }

  function handleDeletePhoto(item: SavedFieldPhoto) {
    const run = () => {
      deletePhoto(item.id);
      if (editingId === item.id) setEditingId(null);
      setNotice(`Dokumentasi "${item.title}" dihapus.`);
      void triggerLightHaptic();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Hapus foto "${item.title}"?`)) run();
    } else {
      Alert.alert('Hapus dokumentasi?', `Foto "${item.title}" akan dihapus dari riwayat tersimpan.`, [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: run },
      ]);
    }
  }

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

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Kamera Tanaman</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>SIMPAN · EDIT · HAPUS</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Kamera aktif: {facing === 'back' ? 'Belakang' : 'Depan'}. Foto dapat diberi judul, catatan kondisi tanaman, diedit, atau dihapus.
      </Text>

      {notice ? (
        <View style={localStyles.noticeBox}>
          <Text style={localStyles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      <View style={localStyles.cameraFrame}>
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          onCameraReady={() => setCameraError('')}
          onMountError={(event) => setCameraError(event.message || 'Kamera gagal dimuat pada perangkat.')}
        />
      </View>

      {cameraError ? (
        <Text style={[styles.muted, { color: COLORS.red, marginTop: 8 }]}>{cameraError}</Text>
      ) : null}

      <View style={localStyles.actionRow}>
        <Pressable onPress={toggleCameraFacing} style={[styles.secondaryButton, localStyles.actionBtn]}>
          <Text style={styles.secondaryButtonText}>🔄 Ganti ({facing})</Text>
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
            <Text style={localStyles.previewTitle}>Pratinjau &amp; Simpan Foto</Text>
            <Pressable onPress={() => setCapturedPhoto(null)}>
              <Text style={{ color: COLORS.red, fontSize: 12, fontWeight: '800' }}>Buang</Text>
            </Pressable>
          </View>
          <Image source={{ uri: capturedPhoto.uri }} style={localStyles.previewImage} resizeMode="cover" />
          <Text style={[styles.muted, { marginTop: 6, fontSize: 11 }]}>
            {capturedPhoto.width} × {capturedPhoto.height} px · Kamera {capturedPhoto.facing} · {capturedPhoto.capturedAt}
          </Text>
          <TextInput
            value={photoTitle}
            onChangeText={setPhotoTitle}
            placeholder="Judul dokumentasi (mis. Daun Cabai Blok B)"
            placeholderTextColor="#87938A"
            style={[styles.search, { marginTop: 10, marginBottom: 8 }]}
          />
          <TextInput
            value={photoNote}
            onChangeText={setPhotoNote}
            placeholder="Catatan kondisi (mis. ada bercak daun / sudah disemprot)"
            placeholderTextColor="#87938A"
            multiline
            style={[styles.search, { minHeight: 56, textAlignVertical: 'top', marginBottom: 0 }]}
          />
          <Pressable onPress={handleSavePhoto} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Simpan ke Galeri Dokumentasi</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={localStyles.previewTitle}>🖼️ Galeri Dokumentasi Tersimpan ({savedPhotos.length})</Text>
        <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>
          Riwayat foto lahan dan catatan perkembangan tanaman yang tersimpan di perangkat.
        </Text>

        {savedPhotos.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>
            Belum ada foto tersimpan. Ambil foto tanaman lalu simpan untuk mulai mendokumentasikan.
          </Text>
        ) : (
          savedPhotos.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <View key={item.id} style={localStyles.savedCard}>
                <View style={styles.row}>
                  <Text style={{ color: COLORS.text, fontWeight: '800', flex: 1 }}>{item.title}</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable onPress={() => (isEditing ? setEditingId(null) : startEdit(item))}>
                      <Text style={{ color: COLORS.greenDark, fontSize: 11, fontWeight: '800' }}>
                        {isEditing ? 'Tutup' : 'Edit'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => handleDeletePhoto(item)}>
                      <Text style={{ color: COLORS.red, fontSize: 11, fontWeight: '800' }}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>

                {brokenUris[item.id] ? (
                  <View style={localStyles.missingImg}>
                    <Text style={styles.muted}>Berkas pratinjau sementara sudah dibersihkan OS, catatan tetap tersimpan.</Text>
                  </View>
                ) : (
                  <Image
                    source={{ uri: item.uri }}
                    style={localStyles.savedThumb}
                    resizeMode="cover"
                    onError={() => setBrokenUris((prev) => ({ ...prev, [item.id]: true }))}
                  />
                )}

                {isEditing ? (
                  <View style={{ marginTop: 8 }}>
                    <TextInput
                      value={editTitle}
                      onChangeText={setEditTitle}
                      placeholder="Judul foto"
                      placeholderTextColor="#87938A"
                      style={[styles.search, { marginBottom: 6 }]}
                    />
                    <TextInput
                      value={editNote}
                      onChangeText={setEditNote}
                      placeholder="Catatan kondisi"
                      placeholderTextColor="#87938A"
                      multiline
                      style={[styles.search, { minHeight: 52, textAlignVertical: 'top', marginBottom: 8 }]}
                    />
                    <Pressable onPress={saveEdit} style={[styles.primaryButton, { marginTop: 0, paddingVertical: 10 }]}>
                      <Text style={styles.primaryButtonText}>Simpan Perubahan</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Text style={[styles.muted, { fontSize: 11, marginTop: 6 }]}>
                      {item.capturedAt} · Kamera {item.facing} · {item.width} × {item.height} px
                    </Text>
                    {item.note ? (
                      <Text style={{ color: COLORS.text, fontSize: 12, marginTop: 4 }}>{item.note}</Text>
                    ) : null}
                  </>
                )}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  centerBox: { justifyContent: 'center', alignItems: 'center', padding: 20 },
  noticeBox: { backgroundColor: COLORS.greenLight, borderRadius: 12, padding: 10, marginTop: 12 },
  noticeText: { color: COLORS.greenDark, fontSize: 12, fontWeight: '700' },
  cameraFrame: {
    height: 320,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0F2217',
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  actionBtn: { flex: 1, marginTop: 12 },
  previewTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 14,
    marginTop: 10,
    backgroundColor: COLORS.greenLight,
  },
  savedCard: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  savedThumb: {
    width: '100%',
    height: 150,
    borderRadius: 10,
    marginTop: 8,
    backgroundColor: COLORS.greenLight,
  },
  missingImg: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
});
