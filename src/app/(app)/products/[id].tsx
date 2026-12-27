import { useLocalSearchParams, router } from 'expo-router';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { formatRupiah } from '@/constants/products';
import { COLORS, styles } from '@/constants/styles';
import { useCart } from '@/context/CartContext';
import { useInventory } from '@/context/InventoryContext';

export default function ProductDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const { getProductById } = useInventory();
  const product = params.id ? getProductById(params.id) : undefined;
  const { addItem } = useCart();

  if (!product) return <View style={[styles.screen, styles.content]}><Text style={styles.pageTitle}>Produk tidak ditemukan</Text><Pressable onPress={() => router.replace('/')} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Kembali ke katalog</Text></Pressable></View>;

  const outOfStock = product.stock <= 0;

  const handleAddToCart = () => {
    if (outOfStock) {
      if (Platform.OS === 'web') window.alert(`${product.name} sedang habis.`);
      else Alert.alert('Stok habis', `${product.name} sedang tidak tersedia.`);
      return;
    }
    addItem(product);
    if (Platform.OS === 'web') {
      if (window.confirm(`${product.name} ditambahkan ke keranjang. Buka keranjang sekarang?`)) {
        router.push('/cart');
      }
      return;
    }
    Alert.alert('Berhasil', `${product.name} ditambahkan ke keranjang.`, [
      { text: 'Lanjut belanja', onPress: () => router.back() },
      { text: 'Lihat keranjang', onPress: () => router.push('/cart') },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={{ color: COLORS.green, fontWeight: '700', marginBottom: 16 }}>‹ Kembali</Text></Pressable>
      <View style={{ backgroundColor: COLORS.greenLight, height: 190, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 82 }}>{product.icon}</Text></View>
      <Text style={[styles.categoryLabel, { marginTop: 20 }]}>{product.category}</Text>
      <Text style={styles.pageTitle}>{product.name}</Text>
      <Text style={{ color: COLORS.greenDark, fontSize: 23, fontWeight: '800', marginVertical: 8 }}>{formatRupiah(product.price)}</Text>
      <Text style={[styles.muted, outOfStock && { color: COLORS.red, fontWeight: '700' }]}>
        Satuan: {product.unit} · {outOfStock ? 'Stok habis' : `Stok tersedia: ${product.stock}`}
      </Text>
      <View style={styles.panel}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: COLORS.text, marginBottom: 8 }}>Deskripsi produk</Text>
        <Text style={styles.muted}>{product.description}</Text>
      </View>
      <View style={styles.panel}>
        <Text style={{ fontWeight: '800', fontSize: 15, color: COLORS.text, marginBottom: 6 }}>Informasi pembelian</Text>
        <Text style={styles.muted}>Pastikan kebutuhan serta petunjuk pemakaian produk sesuai dengan kondisi lahan pertanian Anda.</Text>
      </View>
      <Pressable disabled={outOfStock} onPress={handleAddToCart} style={[styles.primaryButton, outOfStock && { opacity: 0.45 }]}>
        <Text style={styles.primaryButtonText}>{outOfStock ? 'Stok Habis' : '+ Tambahkan ke keranjang'}</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/cart')} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Lihat keranjang</Text></Pressable>
    </ScrollView>
  );
}
