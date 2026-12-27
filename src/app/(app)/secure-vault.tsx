import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { COLORS, styles } from '@/constants/styles';

const DEMO_TOKEN_KEY = 'agrobiostore_demo_secure_token';
const DEMO_TOKEN_VALUE = 'AGROBIOSTORE-KEY-TERENKRIPSI-2026';

export default function SecureVaultScreen() {
  const [storedToken, setStoredToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('Belum ada operasi SecureStore yang dijalankan.');

  const runAction = async (action: 'save' | 'load' | 'delete') => {
    setLoading(true);
    try {
      const available = await SecureStore.isAvailableAsync();
      if (!available) throw new Error('Penyimpanan terenkripsi hanya tersedia pada perangkat Android dan iOS.');

      if (action === 'save') {
        await SecureStore.setItemAsync(DEMO_TOKEN_KEY, DEMO_TOKEN_VALUE);
        setStatus('Token keamanan berhasil disimpan ke penyimpanan terenkripsi perangkat.');
        setStoredToken(DEMO_TOKEN_VALUE);
      } else if (action === 'load') {
        const token = await SecureStore.getItemAsync(DEMO_TOKEN_KEY);
        setStoredToken(token);
        setStatus(token ? 'Token berhasil dibaca dari penyimpanan terenkripsi.' : 'Belum ada token yang tersimpan.');
      } else {
        await SecureStore.deleteItemAsync(DEMO_TOKEN_KEY);
        setStoredToken(null);
        setStatus('Token berhasil dihapus dari penyimpanan terenkripsi.');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Operasi SecureStore gagal.';
      setStatus(message);
      Alert.alert('SecureStore', message);
    } finally {
      setLoading(false);
    }
  };

  const actionButton = (label: string, action: 'save' | 'load' | 'delete', color = COLORS.green) => (
    <Pressable
      disabled={loading}
      onPress={() => void runAction(action)}
      style={{ backgroundColor: color, paddingVertical: 13, borderRadius: 12, alignItems: 'center', marginTop: 10, opacity: loading ? 0.6 : 1 }}
    >
      <Text style={{ color: COLORS.white, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Penyimpanan Aman</Text>
      <Text style={styles.muted}>Simpan, baca, dan hapus kredensial lokal secara terenkripsi langsung di perangkat.</Text>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>Status penyimpanan</Text>
        <Text style={[styles.muted, { marginTop: 7 }]}>{status}</Text>
        {loading ? <ActivityIndicator color={COLORS.green} style={{ marginTop: 12 }} /> : null}
        <View style={styles.divider} />
        <Text style={{ color: COLORS.text, fontWeight: '700', marginBottom: 6 }}>Token tersimpan</Text>
        <Text style={{ color: storedToken ? COLORS.greenDark : COLORS.muted, fontSize: 12 }}>
          {storedToken ?? 'Belum dibaca / token belum tersedia'}
        </Text>
      </View>

      <View style={styles.panel}>
        {actionButton('Simpan Token', 'save')}
        {actionButton('Muat Token', 'load', COLORS.greenDark)}
        {actionButton('Hapus Token', 'delete', COLORS.red)}
      </View>

      <View style={styles.panel}>
        <Text style={{ color: COLORS.text, fontWeight: '800', marginBottom: 6 }}>Catatan keamanan</Text>
        <Text style={styles.muted}>
          Data ini disimpan di penyimpanan terenkripsi perangkat secara terpisah, sehingga tidak mengganggu sesi masuk akun Anda.
        </Text>
      </View>
    </ScrollView>
  );
}
