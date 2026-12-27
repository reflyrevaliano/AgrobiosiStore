import { useState } from 'react';
import {
  ActivityIndicator, Alert, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';
import { useFieldLogs } from '@/context/FieldLogContext';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';
import type { SavedFieldLocation } from '@/types/device';

export default function DeviceLocationScreen() {
  const { setSavedFieldAddress } = useCart();
  const { savedLocations, addLocation, updateLocation, deleteLocation } = useFieldLogs();

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [plotLabel, setPlotLabel] = useState('');
  const [plotNote, setPlotNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [notice, setNotice] = useState('');

  // State edit lokasi tersimpan
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editAddress, setEditAddress] = useState('');

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
    else Alert.alert(title, message);
  };

  async function getLocation() {
    setErrorText('');
    setNotice('');
    setLoading(true);
    await triggerLightHaptic();

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) {
        await triggerWarningHaptic();
        setErrorText('Izin akses lokasi belum diizinkan.');
        notify('Izin Ditolak', 'Aktifkan izin lokasi agar koordinat lahan dapat dibaca.');
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(currentLocation);

      try {
        const places = await Location.reverseGeocodeAsync({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });
        const first = places[0];
        if (first) {
          const parts = [first.street, first.district, first.city, first.region].filter(Boolean);
          setResolvedAddress(parts.join(', '));
        } else {
          setResolvedAddress('');
        }
      } catch {
        setResolvedAddress('');
      }

      await triggerSuccessHaptic();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Gagal membaca GPS perangkat.';
      setErrorText(message);
      notify('Lokasi Gagal Dimuat', message);
    } finally {
      setLoading(false);
    }
  }

  function applyCoordinatesToCheckout(lat: number, lon: number, addr: string) {
    const coordText = `Koordinat (${lat.toFixed(5)}, ${lon.toFixed(5)})`;
    const fullAddress = addr ? `${addr} · ${coordText}` : coordText;
    setSavedFieldAddress(fullAddress);
    void triggerSuccessHaptic();
    if (Platform.OS === 'web') {
      if (window.confirm('Alamat disimpan untuk Checkout. Buka halaman Checkout sekarang?')) {
        router.push('/checkout');
      }
      return;
    }
    Alert.alert(
      'Alamat Disimpan',
      'Koordinat lokasi lahan akan otomatis terisi di halaman Checkout.',
      [
        { text: 'Tetap di sini', style: 'cancel' },
        { text: 'Ke Checkout', onPress: () => router.push('/checkout') },
      ]
    );
  }

  function handleSaveCurrentLocation() {
    if (!location) return;
    const label = plotLabel.trim();
    if (label.length < 2) {
      notify('Nama lahan wajib diisi', 'Contoh: Sawah Timur, Greenhouse A, atau Gudang Pupuk.');
      return;
    }

    addLocation({
      label,
      note: plotNote.trim(),
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy ?? null,
      formattedAddress: resolvedAddress,
      capturedAt: new Date().toLocaleString('id-ID'),
    });
    setPlotLabel('');
    setPlotNote('');
    setNotice(`Lokasi "${label}" disimpan permanen ke daftar lahan Anda.`);
    void triggerSuccessHaptic();
  }

  function startEdit(item: SavedFieldLocation) {
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditNote(item.note);
    setEditAddress(item.formattedAddress);
  }

  function saveEdit() {
    if (!editingId) return;
    if (editLabel.trim().length < 2) {
      notify('Nama terlalu singkat', 'Nama lokasi minimal 2 karakter.');
      return;
    }
    updateLocation(editingId, {
      label: editLabel,
      note: editNote,
      formattedAddress: editAddress,
    });
    setEditingId(null);
    setNotice('Catatan lokasi lahan berhasil diperbarui.');
    void triggerSuccessHaptic();
  }

  function handleDelete(item: SavedFieldLocation) {
    const run = () => {
      deleteLocation(item.id);
      if (editingId === item.id) setEditingId(null);
      setNotice(`Lokasi "${item.label}" dihapus.`);
      void triggerLightHaptic();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Hapus lokasi "${item.label}"?`)) run();
    } else {
      Alert.alert('Hapus lokasi?', `"${item.label}" akan dihapus dari daftar tersimpan.`, [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: run },
      ]);
    }
  }

  async function handleCopyCoords(lat: number, lon: number) {
    await Clipboard.setStringAsync(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
    await triggerSuccessHaptic();
    setNotice(`Koordinat ${lat.toFixed(5)}, ${lon.toFixed(5)} disalin ke clipboard.`);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        <Text style={styles.pageTitle}>GPS Lokasi Lahan</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>SIMPAN · EDIT · HAPUS</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Ambil titik koordinat lahan, simpan dengan nama &amp; catatan, kelola daftar lahan Anda, atau pakai langsung untuk alamat checkout.
      </Text>

      {notice ? (
        <View style={localStyles.noticeBox}>
          <Text style={localStyles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Pressable
          style={[styles.primaryButton, { marginTop: 0, opacity: loading ? 0.7 : 1 }]}
          onPress={() => void getLocation()}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryButtonText}>📍 Ambil Lokasi Saat Ini</Text>
          )}
        </Pressable>

        {errorText ? (
          <View style={localStyles.errorBox}>
            <Text style={localStyles.errorText}>{errorText}</Text>
          </View>
        ) : null}
      </View>

      {location ? (
        <View style={styles.panel}>
          <Text style={localStyles.resultHeading}>Hasil Pembacaan GPS Terbaru</Text>
          <View style={styles.divider} />
          <Text style={localStyles.label}>Koordinat</Text>
          <Text style={localStyles.value}>
            {location.coords.latitude.toFixed(6)}, {location.coords.longitude.toFixed(6)}
          </Text>
          <Text style={localStyles.label}>Akurasi</Text>
          <Text style={localStyles.value}>
            {location.coords.accuracy !== null ? `${location.coords.accuracy.toFixed(1)} meter` : 'Tidak tersedia'}
          </Text>
          {resolvedAddress ? (
            <>
              <Text style={localStyles.label}>Perkiraan Alamat</Text>
              <Text style={localStyles.value}>{resolvedAddress}</Text>
            </>
          ) : null}

          <View style={styles.divider} />
          <Text style={localStyles.resultHeading}>Simpan ke Daftar Lahan</Text>
          <TextInput
            value={plotLabel}
            onChangeText={setPlotLabel}
            placeholder="Nama lahan (mis. Sawah Timur / Greenhouse A)"
            placeholderTextColor="#87938A"
            style={[styles.search, { marginTop: 8, marginBottom: 8 }]}
          />
          <TextInput
            value={plotNote}
            onChangeText={setPlotNote}
            placeholder="Catatan opsional (jenis tanaman, akses jalan, luas...)"
            placeholderTextColor="#87938A"
            multiline
            style={[styles.search, { minHeight: 58, textAlignVertical: 'top', marginBottom: 0 }]}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={handleSaveCurrentLocation} style={[styles.primaryButton, { flex: 1 }]}>
              <Text style={styles.primaryButtonText}>Simpan Lokasi</Text>
            </Pressable>
            <Pressable
              onPress={() => applyCoordinatesToCheckout(location.coords.latitude, location.coords.longitude, resolvedAddress)}
              style={[styles.secondaryButton, { flex: 1 }]}
            >
              <Text style={styles.secondaryButtonText}>Ke Checkout</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={localStyles.resultHeading}>🗂️ Daftar Lokasi Lahan Tersimpan ({savedLocations.length})</Text>
        <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>
          Tersimpan permanen di perangkat untuk pengiriman ulang dan dokumentasi lahan.
        </Text>

        {savedLocations.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>
            Belum ada lokasi tersimpan. Ambil lokasi GPS di atas lalu tekan Simpan Lokasi.
          </Text>
        ) : (
          savedLocations.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <View key={item.id} style={localStyles.savedCard}>
                <View style={styles.row}>
                  <Text style={{ color: COLORS.text, fontWeight: '800', flex: 1 }}>📍 {item.label}</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable onPress={() => (isEditing ? setEditingId(null) : startEdit(item))}>
                      <Text style={{ color: COLORS.greenDark, fontSize: 11, fontWeight: '800' }}>
                        {isEditing ? 'Tutup' : 'Edit'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => handleDelete(item)}>
                      <Text style={{ color: COLORS.red, fontSize: 11, fontWeight: '800' }}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>

                {isEditing ? (
                  <View style={{ marginTop: 8 }}>
                    <TextInput
                      value={editLabel}
                      onChangeText={setEditLabel}
                      placeholder="Nama lahan"
                      placeholderTextColor="#87938A"
                      style={[styles.search, { marginBottom: 6 }]}
                    />
                    <TextInput
                      value={editAddress}
                      onChangeText={setEditAddress}
                      placeholder="Alamat"
                      placeholderTextColor="#87938A"
                      style={[styles.search, { marginBottom: 6 }]}
                    />
                    <TextInput
                      value={editNote}
                      onChangeText={setEditNote}
                      placeholder="Catatan"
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
                    <Text style={[styles.muted, { fontSize: 11, marginTop: 4 }]}>
                      {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)} · {item.capturedAt}
                    </Text>
                    {item.formattedAddress ? (
                      <Text style={{ color: COLORS.text, fontSize: 12, marginTop: 3 }}>{item.formattedAddress}</Text>
                    ) : null}
                    {item.note ? (
                      <Text style={[styles.muted, { fontSize: 12, marginTop: 3 }]}>Catatan: {item.note}</Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 9 }}>
                      <Pressable
                        onPress={() => applyCoordinatesToCheckout(item.latitude, item.longitude, item.formattedAddress || item.label)}
                        style={localStyles.miniPrimary}
                      >
                        <Text style={localStyles.miniPrimaryText}>Pakai Checkout</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleCopyCoords(item.latitude, item.longitude)}
                        style={localStyles.miniSecondary}
                      >
                        <Text style={localStyles.miniSecondaryText}>Salin Koordinat</Text>
                      </Pressable>
                    </View>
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
  noticeBox: { backgroundColor: COLORS.greenLight, borderRadius: 12, padding: 10, marginTop: 12 },
  noticeText: { color: COLORS.greenDark, fontSize: 12, fontWeight: '700' },
  resultHeading: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  label: { color: COLORS.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 9 },
  value: { color: COLORS.greenDark, fontSize: 14, fontWeight: '800', marginTop: 2 },
  savedCard: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  miniPrimary: { backgroundColor: COLORS.green, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10 },
  miniPrimaryText: { color: COLORS.white, fontSize: 11, fontWeight: '800' },
  miniSecondary: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10 },
  miniSecondaryText: { color: COLORS.text, fontSize: 11, fontWeight: '700' },
  errorBox: { backgroundColor: COLORS.redLight, borderRadius: 10, padding: 10, marginTop: 12 },
  errorText: { color: COLORS.red, fontSize: 12, lineHeight: 18 },
});
