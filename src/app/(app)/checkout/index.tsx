import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { formatRupiah } from '@/constants/products';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { createOrder } from '@/services/orderService';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';
import {
  ensureNotificationChannelAndPermission,
  scheduleDelayedAgroNotification,
} from '@/services/notificationService';

// Nilai database wajib cocok dengan constraint schema.sql: ('Transfer bank', 'COD (simulasi)').
const PAYMENT_OPTIONS: Array<{ value: 'Transfer bank' | 'COD (simulasi)'; label: string }> = [
  { value: 'Transfer bank', label: 'Transfer bank' },
  { value: 'COD (simulasi)', label: 'Bayar di Tempat (COD)' },
];

export default function CheckoutScreen() {
  const { items, totalPrice, totalItems, clearCart, savedFieldAddress } = useCart();
  const { user } = useAuth();
  const [buyerName, setBuyerName] = useState(String(user?.user_metadata?.callsign ?? ''));
  const [address, setAddress] = useState(savedFieldAddress);
  const lastAppliedGpsRef = useRef(savedFieldAddress);
  const [paymentMethod, setPaymentMethod] = useState<'Transfer bank' | 'COD (simulasi)'>('Transfer bank');
  const [submitting, setSubmitting] = useState(false);

  // Isi otomatis hanya saat koordinat GPS baru dipilih, agar tidak menimpa ketikan manual user.
  useEffect(() => {
    if (savedFieldAddress && savedFieldAddress !== lastAppliedGpsRef.current) {
      lastAppliedGpsRef.current = savedFieldAddress;
      setAddress(savedFieldAddress);
    }
  }, [savedFieldAddress]);

  const showNotice = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      onOk?.();
      return;
    }
    Alert.alert(title, message, onOk ? [{ text: 'OK', onPress: onOk }] : undefined);
  };

  const submitOrder = async () => {
    if (!buyerName.trim() || !address.trim()) {
      showNotice('Data belum lengkap', 'Isi nama penerima dan alamat terlebih dahulu.');
      return;
    }
    if (!user) {
      showNotice('Sesi tidak ditemukan', 'Silakan login kembali sebelum membuat pesanan.');
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    try {
      const order = await createOrder({
        userId: user.id,
        buyerName: buyerName.trim(),
        deliveryAddress: address.trim(),
        paymentMethod,
        items: items.map(item => ({
          product_id: item.product.id,
          name: item.product.name,
          unit: item.product.unit,
          price: item.product.price,
          quantity: item.quantity,
        })),
        totalAmount: totalPrice,
      });

      try {
        const perm = await ensureNotificationChannelAndPermission();
        if (perm.granted) {
          await scheduleDelayedAgroNotification(
            `Pesanan #${order.id.slice(0, 8).toUpperCase()} Diproses 🌿`,
            `Pesanan ${totalItems} item senilai ${formatRupiah(totalPrice)} sedang disiapkan oleh AgrobioStore.`,
            5,
            { screen: '/', orderId: order.id }
          );
        }
      } catch (notifError) {
        console.warn('Pengingat pesanan gagal dijadwalkan:', notifError);
      }
      await triggerSuccessHaptic();
      showNotice(
        'Pesanan tersimpan',
        `Pesanan #${order.id.slice(0, 8).toUpperCase()} berhasil disimpan ke database cloud.`,
        () => {
          clearCart();
          router.replace('/');
        }
      );
    } catch (requestError: unknown) {
      showNotice(
        'Pesanan gagal disimpan',
        requestError instanceof Error ? requestError.message : 'Periksa koneksi Supabase dan coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.pageTitle}>Belum ada pesanan</Text>
        <Text style={styles.muted}>Tambahkan produk ke keranjang sebelum checkout.</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.replace('/')}>
          <Text style={styles.primaryButtonText}>Kembali ke katalog</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Konfirmasi pesanan</Text>
      <Text style={styles.muted}>Pesanan akan disimpan di Supabase dan hanya dapat dibaca oleh akun pemiliknya.</Text>
      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 8 }}>Nama penerima</Text>
        <TextInput value={buyerName} onChangeText={setBuyerName} placeholder="Masukkan nama" placeholderTextColor="#87938A" style={styles.search} />
        <View style={[styles.row, { marginBottom: 8 }]}>
          <Text style={{ color: COLORS.text, fontWeight: '800' }}>Alamat pengiriman</Text>
          <Pressable
            onPress={() => {
              void triggerLightHaptic();
              router.push('/device-location');
            }}
          >
            <Text style={{ color: COLORS.green, fontWeight: '800', fontSize: 12 }}>📍 Ambil dari GPS</Text>
          </Pressable>
        </View>
        <TextInput value={address} onChangeText={setAddress} placeholder="Desa/kecamatan/kota" placeholderTextColor="#87938A" multiline numberOfLines={3} textAlignVertical="top" style={[styles.search, { minHeight: 85 }]} />
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 8 }}>Metode pembayaran</Text>
        {PAYMENT_OPTIONS.map(option => (
          <Pressable key={option.value} onPress={() => setPaymentMethod(option.value)} style={[styles.row, { padding: 12, borderRadius: 11, borderWidth: 1, borderColor: paymentMethod === option.value ? COLORS.green : COLORS.border, marginBottom: 8, backgroundColor: paymentMethod === option.value ? '#F0F7F1' : COLORS.white }]}>
            <Text style={{ color: COLORS.text }}>{option.label}</Text>
            <Text style={{ color: COLORS.green, fontWeight: '800' }}>{paymentMethod === option.value ? '●' : '○'}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.panel}>
        <View style={styles.row}><Text style={styles.muted}>Total produk ({totalItems} barang)</Text><Text style={{ color: COLORS.text, fontWeight: '700' }}>{formatRupiah(totalPrice)}</Text></View>
        <View style={styles.divider} />
        <Text style={{ color: COLORS.greenDark, fontWeight: '800', fontSize: 18 }}>Total: {formatRupiah(totalPrice)}</Text>
      </View>
      <Pressable disabled={submitting} onPress={() => void submitOrder()} style={[styles.primaryButton, { opacity: submitting ? 0.65 : 1 }]}>
        {submitting ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryButtonText}>Buat Pesanan Sekarang</Text>}
      </Pressable>
      <Text style={styles.footerNote}>Pesanan akan tercatat pada riwayat akun Anda untuk segera diproses.</Text>
    </ScrollView>
  );
}
