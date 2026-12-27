import { Stack } from 'expo-router';
import { CartProvider } from '@/context/CartContext';
import { FieldLogProvider } from '@/context/FieldLogContext';
import { InventoryProvider } from '@/context/InventoryContext';
import { useAuth } from '@/context/AuthContext';
import { COLORS } from '@/constants/styles';

export default function AppLayout() {
  const { user, isAdmin } = useAuth();
  return (
    <InventoryProvider>
      <FieldLogProvider>
        <CartProvider key={user?.id ?? 'guest'}>
          <Stack screenOptions={{
            headerStyle: { backgroundColor: COLORS.greenDark },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: COLORS.cream },
          }}>
            <Stack.Screen name="index" options={{ title: 'AgrobioStore', headerShown: false }} />
            <Stack.Screen name="products/[id]" options={{ title: 'Detail Produk' }} />
            <Stack.Screen name="cart" options={{ title: 'Keranjang Belanja' }} />
            <Stack.Screen name="checkout/index" options={{ title: 'Konfirmasi Pesanan' }} />
            <Stack.Screen name="weather" options={{ title: 'Info Cuaca Pertanian' }} />
            <Stack.Screen name="katalog-database" options={{ title: 'Katalog Database' }} />
            <Stack.Screen name="secure-vault" options={{ title: 'Penyimpanan Aman' }} />
            <Stack.Screen name="device-hub" options={{ title: 'Perangkat & Lahan' }} />
            <Stack.Screen name="device-location" options={{ title: 'GPS Lokasi Lahan' }} />
            <Stack.Screen name="device-camera" options={{ title: 'Kamera Tanaman' }} />
            <Stack.Screen name="device-document" options={{ title: 'Dokumen Pertanian' }} />
            <Stack.Screen name="notifications" options={{ title: 'Pusat Notifikasi' }} />
            <Stack.Protected guard={isAdmin}>
              <Stack.Screen name="admin-panel" options={{ title: 'Panel Kontrol Admin' }} />
            </Stack.Protected>
          </Stack>
        </CartProvider>
      </FieldLogProvider>
    </InventoryProvider>
  );
}
