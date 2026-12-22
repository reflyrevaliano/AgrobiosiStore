import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';

export default function DeviceLocationScreen() {
  const { setSavedFieldAddress } = useCart();
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string>('');

  async function getLocation() {
    setErrorText('');
    setLoading(true);
    await triggerLightHaptic();

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) {
        await triggerWarningHaptic();
        setErrorText('Izin akses lokasi belum diizinkan.');
        Alert.alert('Izin Ditolak', 'Aktifkan izin lokasi agar koordinat lahan dapat dibaca.');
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
        }
      } catch {
        setResolvedAddress('');
      }

      await triggerSuccessHaptic();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Gagal membaca GPS perangkat.';
      setErrorText(message);
      Alert.alert('Lokasi Gagal Dimuat', message);
    } finally {
      setLoading(false);
    }
  }

  function applyLocationToCheckout() {
    if (!location) return;
    const coordText = `Koordinat (${location.coords.latitude.toFixed(5)}, ${location.coords.longitude.toFixed(5)})`;
    const fullAddress = resolvedAddress ? `${resolvedAddress} · ${coordText}` : coordText;
    setSavedFieldAddress(fullAddress);
    void triggerSuccessHaptic();
    Alert.alert(
      'Alamat Disimpan',
      'Koordinat lokasi lahan akan otomatis terisi di halaman Checkout.',
      [
        { text: 'Tetap di sini', style: 'cancel' },
        { text: 'Ke Checkout', onPress: () => router.push('/checkout') },
      ]
    );
  }

  // 2.3 MAIN RENDER SECTION
  return (
    // 3.1 MAIN VIEW COMPONENT
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* 4.1 PAGE TITLE */}
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Lokasi / GPS Lahan</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>EXPO-LOCATION</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Ambil titik koordinat lahan pertanian Anda untuk mempermudah pengisian alamat pengiriman pupuk dan benih.
      </Text>

      {/* 4.2 GET LOCATION BUTTON */}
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

      {/* 4.3 LOCATION RESULTS (IF ANY) */}
      {location && (
        // 5.1 LOCATION RESULTS MAIN VIEW COMPONENT
        <View style={styles.panel}>
          <Text style={localStyles.resultHeading}>Hasil Pembacaan GPS</Text>
          <View style={styles.divider} />

          {/* 6.1 LATITUDE */}
          <Text style={localStyles.label}>Latitude</Text>
          <Text style={localStyles.value}>{location.coords.latitude}</Text>

          {/* 6.2 LONGITUDE */}
          <Text style={localStyles.label}>Longitude</Text>
          <Text style={localStyles.value}>{location.coords.longitude}</Text>

          {/* 6.3 ACCURACY */}
          <Text style={localStyles.label}>Akurasi</Text>
          <Text style={localStyles.value}>
            {location.coords.accuracy !== null ? `${location.coords.accuracy.toFixed(1)} meter` : 'Tidak tersedia'}
          </Text>

          {/* 6.4 REVERSE GEOCODE ADDRESS */}
          {resolvedAddress ? (
            <>
              <Text style={localStyles.label}>Perkiraan Alamat</Text>
              <Text style={localStyles.value}>{resolvedAddress}</Text>
            </>
          ) : null}

          {/* 6.5 SAVE TO CHECKOUT BUTTON */}
          <Pressable onPress={applyLocationToCheckout} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Simpan untuk Alamat Checkout</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

// 1.3 STYLESHEET SECTION
const localStyles = StyleSheet.create({
  resultHeading: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  label: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 10,
  },
  value: {
    color: COLORS.greenDark,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  errorBox: {
    backgroundColor: COLORS.redLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 12,
    lineHeight: 18,
  },
});
