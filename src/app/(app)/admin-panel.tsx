import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import { formatRupiah } from '@/constants/products';
import { COLORS, styles } from '@/constants/styles';
import { useAuth } from '@/context/AuthContext';
import { useInventory } from '@/context/InventoryContext';
import {
  deleteOrderAsAdmin,
  getAllOrdersForAdmin,
  updateOrderStatusAsAdmin,
} from '@/services/orderService';
import {
  ensureNotificationChannelAndPermission,
  triggerInstantAgroNotification,
} from '@/services/notificationService';
import {
  triggerLightHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/services/deviceFeedbackService';
import type { OrderRecord, OrderStatus } from '@/types/order';
import type { ProductCategory } from '@/types/product';

const ORDER_STATUSES: OrderStatus[] = ['Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];
const LOW_STOCK_THRESHOLD = 15;

const LOCAL_DEMO_ORDERS: OrderRecord[] = [
  {
    id: 'ord-demo-1001',
    user_id: 'petani-1',
    buyer_name: 'Budi Santoso',
    delivery_address: 'Jl. Tlogomas No. 42, Malang',
    payment_method: 'Transfer bank',
    items: [{ product_id: '1', name: 'Benih Padi Unggul', unit: 'pack', price: 45000, quantity: 3 }],
    total_amount: 135000,
    status: 'Menunggu',
    created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
  },
  {
    id: 'ord-demo-1002',
    user_id: 'petani-2',
    buyer_name: 'Siti Rahma',
    delivery_address: 'Dusun Landungsari, Dau, Malang',
    payment_method: 'COD (simulasi)',
    items: [{ product_id: '2', name: 'Pupuk Organik Hayati', unit: 'karung', price: 85000, quantity: 2 }],
    total_amount: 170000,
    status: 'Diproses',
    created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
];

function statusStyle(status: OrderStatus): { bg: string; fg: string } {
  switch (status) {
    case 'Selesai':
      return { bg: COLORS.greenLight, fg: COLORS.greenDark };
    case 'Diproses':
      return { bg: COLORS.goldLight, fg: '#8B571E' };
    case 'Dibatalkan':
      return { bg: COLORS.redLight, fg: COLORS.red };
    default:
      return { bg: '#EDF2F7', fg: '#334155' };
  }
}

export default function AdminPanelScreen() {
  const { isAdmin, isConfigured, isPreviewMode, user } = useAuth();
  const { products: inventory, adjustStock, addProduct, updateProduct, deleteProduct, resetInventory } = useInventory();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Form tambah produk (tersimpan di InventoryContext & AsyncStorage agar sinkron dengan Beranda & Pencarian)
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('25');
  const [newProdUnit, setNewProdUnit] = useState('paket');
  const [newProdCategory, setNewProdCategory] = useState<ProductCategory>('Pupuk');
  const [newProdDesc, setNewProdDesc] = useState('');

  // State edit produk inline (nama, harga, satuan, kategori, deskripsi)
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editCategory, setEditCategory] = useState<ProductCategory>('Pupuk');
  const [editDesc, setEditDesc] = useState('');

  // Broadcast notifikasi pengumuman resmi
  const [broadcastTitle, setBroadcastTitle] = useState('Info Pengelola AgrobioStore 📢');
  const [broadcastBody, setBroadcastBody] = useState('Stok pupuk organik dan benih unggul telah diperbarui. Cek katalog sekarang.');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [adminNotice, setAdminNotice] = useState('');

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      if (isConfigured && !isPreviewMode) {
        const data = await getAllOrdersForAdmin();
        setOrders(data);
      } else {
        setOrders(LOCAL_DEMO_ORDERS);
      }
    } catch (err: unknown) {
      setOrdersError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat pesanan. Pastikan migrasi supabase/admin_role_migration.sql sudah dijalankan.'
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [isConfigured, isPreviewMode]);

  useEffect(() => {
    if (isAdmin) {
      void loadOrders();
    }
  }, [isAdmin, loadOrders]);

  const onRefresh = async () => {
    void triggerLightHaptic();
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const kpi = useMemo(() => {
    const lowStock = inventory.filter((p) => p.stock <= LOW_STOCK_THRESHOLD).length;
    const pendingOrders = orders.filter((o) => o.status === 'Menunggu').length;
    const revenue = orders
      .filter((o) => o.status !== 'Dibatalkan')
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
    return {
      totalProducts: inventory.length,
      lowStock,
      totalOrders: orders.length,
      pendingOrders,
      revenue,
    };
  }, [inventory, orders]);

  const notifyUser = (title: string, message: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
    else Alert.alert(title, message);
  };

  // Guard defensif jika rute diakses langsung lewat deep link oleh User biasa.
  if (!isAdmin) {
    return (
      <View style={localStyles.deniedWrap}>
        <Text style={{ fontSize: 42, marginBottom: 10 }}>🔒</Text>
        <Text style={localStyles.deniedTitle}>Akses Khusus Admin</Text>
        <Text style={localStyles.deniedText}>
          Akun Anda saat ini berstatus User. Fitur ini hanya tersedia bagi pengelola dengan role Admin.
        </Text>
        <Pressable onPress={() => router.replace('/')} style={[styles.primaryButton, { marginTop: 18, width: '100%' }]}>
          <Text style={styles.primaryButtonText}>Kembali ke Beranda</Text>
        </Pressable>
      </View>
    );
  }

  const handleUpdateOrderStatus = async (order: OrderRecord, nextStatus: OrderStatus) => {
    if (busyOrderId || order.status === nextStatus) return;
    await triggerLightHaptic();
    const prev = orders;
    setBusyOrderId(order.id);
    setOrders((curr) => curr.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o)));

    try {
      if (isConfigured && !isPreviewMode) {
        const updated = await updateOrderStatusAsAdmin(order.id, nextStatus);
        setOrders((curr) => curr.map((o) => (o.id === order.id ? updated : o)));
      }
      setAdminNotice(`Status pesanan #${order.id.slice(0, 8).toUpperCase()} diubah menjadi ${nextStatus}.`);
      await triggerSuccessHaptic();
    } catch (err: unknown) {
      setOrders(prev);
      await triggerWarningHaptic();
      notifyUser('Gagal Memperbarui Status', err instanceof Error ? err.message : 'Periksa kebijakan RLS Admin.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeleteOrder = (order: OrderRecord) => {
    if (busyOrderId) return;
    const perform = async () => {
      const prev = orders;
      setBusyOrderId(order.id);
      setOrders((curr) => curr.filter((o) => o.id !== order.id));
      try {
        if (isConfigured && !isPreviewMode) {
          await deleteOrderAsAdmin(order.id);
        }
        setAdminNotice(`Pesanan #${order.id.slice(0, 8).toUpperCase()} telah dihapus oleh Admin.`);
        await triggerSuccessHaptic();
      } catch (err: unknown) {
        setOrders(prev);
        await triggerWarningHaptic();
        notifyUser('Gagal Menghapus', err instanceof Error ? err.message : 'Periksa kebijakan RLS Admin.');
      } finally {
        setBusyOrderId(null);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Hapus pesanan #${order.id.slice(0, 8).toUpperCase()}?`)) void perform();
    } else {
      Alert.alert(
        'Hapus pesanan?',
        `Pesanan atas nama ${order.buyer_name} akan dihapus.`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Hapus', style: 'destructive', onPress: () => void perform() },
        ]
      );
    }
  };

  const handleAdjustStock = (productId: string, delta: number) => {
    void triggerLightHaptic();
    adjustStock(productId, delta);
  };

  const handleDeleteProduct = (productId: string, productName: string) => {
    const run = () => {
      deleteProduct(productId);
      setAdminNotice(`Produk "${productName}" dihapus dari katalog & pencarian.`);
      void triggerSuccessHaptic();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Hapus produk "${productName}" dari katalog?`)) run();
    } else {
      Alert.alert(
        'Hapus produk?',
        `"${productName}" akan dihapus dari katalog utama dan pencarian.`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Hapus', style: 'destructive', onPress: run },
        ]
      );
    }
  };

  const handleResetInventory = () => {
    const run = () => {
      resetInventory();
      setAdminNotice('Daftar produk & stok dikembalikan ke pengaturan awal.');
      void triggerSuccessHaptic();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Kembalikan seluruh produk & stok ke daftar bawaan?')) run();
    } else {
      Alert.alert(
        'Reset katalog?',
        'Seluruh perubahan stok dan produk tambahan akan dikembalikan ke daftar bawaan.',
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Reset', style: 'destructive', onPress: run },
        ]
      );
    }
  };

  const startEditProduct = (prod: (typeof inventory)[number]) => {
    void triggerLightHaptic();
    setEditingProdId(prod.id);
    setEditName(prod.name);
    setEditPrice(String(prod.price));
    setEditUnit(prod.unit);
    setEditCategory(prod.category);
    setEditDesc(prod.description);
  };

  const cancelEditProduct = () => {
    setEditingProdId(null);
  };

  const handleSaveEditProduct = () => {
    if (!editingProdId) return;
    const cleanName = editName.trim();
    const parsedPrice = Number(editPrice.replace(/[^0-9]/g, ''));
    const cleanDesc = editDesc.trim();

    if (cleanName.length < 3) {
      notifyUser('Nama belum lengkap', 'Nama produk minimal 3 karakter.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      notifyUser('Harga tidak valid', 'Masukkan harga produk lebih dari 0.');
      return;
    }
    if (cleanDesc.length < 8) {
      notifyUser('Deskripsi terlalu singkat', 'Tuliskan deskripsi produk minimal 8 karakter.');
      return;
    }

    updateProduct(editingProdId, {
      name: cleanName,
      price: parsedPrice,
      unit: editUnit.trim() || 'paket',
      category: editCategory,
      description: cleanDesc,
    });
    setEditingProdId(null);
    setAdminNotice(`Perubahan produk "${cleanName}" berhasil disimpan dan langsung sinkron ke katalog.`);
    void triggerSuccessHaptic();
  };

  const handleAddProduct = () => {
    const cleanName = newProdName.trim();
    const parsedPrice = Number(newProdPrice.replace(/[^0-9]/g, ''));
    const parsedStock = Number(newProdStock.replace(/[^0-9]/g, ''));
    const cleanDesc = newProdDesc.trim();

    if (cleanName.length < 3) {
      notifyUser('Nama belum lengkap', 'Nama produk minimal 3 karakter.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      notifyUser('Harga tidak valid', 'Masukkan harga produk lebih dari 0.');
      return;
    }
    if (cleanDesc.length < 8) {
      notifyUser('Deskripsi wajib diisi', 'Tuliskan deskripsi singkat produk (minimal 8 karakter) agar muncul di halaman Detail Produk.');
      return;
    }

    const created = addProduct({
      name: cleanName,
      category: newProdCategory,
      price: parsedPrice,
      stock: Number.isFinite(parsedStock) ? parsedStock : 10,
      unit: newProdUnit.trim() || 'paket',
      description: cleanDesc,
    });

    setNewProdName('');
    setNewProdPrice('');
    setNewProdStock('25');
    setNewProdUnit('paket');
    setNewProdDesc('');
    setAdminNotice(`Produk "${created.name}" beserta deskripsinya tersimpan! Kini langsung muncul di Beranda & Pencarian.`);
    void triggerSuccessHaptic();
  };

  const handleBroadcast = async () => {
    if (sendingBroadcast) return;
    if (!broadcastTitle.trim() || !broadcastBody.trim()) {
      notifyUser('Pesan belum lengkap', 'Judul dan isi pengumuman wajib diisi.');
      return;
    }
    setSendingBroadcast(true);
    try {
      const perm = await ensureNotificationChannelAndPermission();
      if (!perm.granted) {
        await triggerWarningHaptic();
        notifyUser('Izin Notifikasi Diperlukan', perm.reason ?? 'Aktifkan izin notifikasi pada perangkat.');
        return;
      }
      await triggerInstantAgroNotification(
        broadcastTitle.trim(),
        broadcastBody.trim(),
        { screen: '/', broadcastBy: user?.email ?? 'admin' }
      );
      setAdminNotice('Pengumuman broadcast berhasil dikirim ke perangkat.');
      await triggerSuccessHaptic();
      notifyUser('Broadcast Terkirim', 'Notifikasi pengumuman telah ditampilkan di perangkat.');
    } catch (err: unknown) {
      await triggerWarningHaptic();
      notifyUser('Broadcast Gagal', err instanceof Error ? err.message : 'Gagal mengirim pengumuman.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={COLORS.green} />}
    >
      <View style={localStyles.headerCard}>
        <View style={styles.row}>
          <Text style={localStyles.headerEyebrow}>PANEL KONTROL ADMIN</Text>
          <View style={localStyles.adminBadge}>
            <Text style={localStyles.adminBadgeText}>🛡️ ADMIN</Text>
          </View>
        </View>
        <Text style={localStyles.headerTitle}>Kendali Penuh AgrobioStore</Text>
        <Text style={localStyles.headerSub}>
          {isPreviewMode
            ? 'Berjalan pada Mode Lokal (simulasi data pesanan & stok siap diuji).'
            : 'Terhubung ke Supabase dengan verifikasi hak akses Admin.'}
        </Text>
      </View>

      {adminNotice ? (
        <View style={localStyles.noticeBox}>
          <Text style={localStyles.noticeText}>{adminNotice}</Text>
        </View>
      ) : null}

      {/* KPI 2x2 */}
      <View style={localStyles.kpiGrid}>
        <View style={localStyles.kpiCard}>
          <Text style={localStyles.kpiLabel}>Total Produk</Text>
          <Text style={localStyles.kpiVal}>{kpi.totalProducts}</Text>
        </View>
        <View style={[localStyles.kpiCard, kpi.lowStock > 0 && localStyles.kpiWarn]}>
          <Text style={localStyles.kpiLabel}>Stok Menipis</Text>
          <Text style={[localStyles.kpiVal, kpi.lowStock > 0 && { color: COLORS.red }]}>{kpi.lowStock}</Text>
        </View>
        <View style={localStyles.kpiCard}>
          <Text style={localStyles.kpiLabel}>Total Pesanan</Text>
          <Text style={localStyles.kpiVal}>{kpi.totalOrders}</Text>
          <Text style={localStyles.kpiSub}>{kpi.pendingOrders} menunggu</Text>
        </View>
        <View style={localStyles.kpiCard}>
          <Text style={localStyles.kpiLabel}>Nilai Aktif</Text>
          <Text style={[localStyles.kpiVal, { fontSize: 16 }]}>{formatRupiah(kpi.revenue)}</Text>
          <Text style={localStyles.kpiSub}>Non-dibatalkan</Text>
        </View>
      </View>

      {/* Manajemen Pesanan */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={localStyles.cardTitle}>📦 Kelola Semua Pesanan</Text>
          <Pressable onPress={() => void loadOrders()}>
            <Text style={{ color: COLORS.green, fontSize: 12, fontWeight: '800' }}>Muat ulang</Text>
          </Pressable>
        </View>
        <Text style={[styles.muted, { marginTop: 4 }]}>
          Hak eksklusif Admin: ubah status pesanan ke Diproses, Selesai, Dibatalkan, atau hapus pesanan.
        </Text>

        {ordersLoading ? (
          <View style={{ paddingVertical: 18, alignItems: 'center' }}>
            <ActivityIndicator color={COLORS.green} />
          </View>
        ) : ordersError ? (
          <View style={localStyles.errorBox}>
            <Text style={localStyles.errorText}>{ordersError}</Text>
          </View>
        ) : orders.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>Belum ada pesanan yang masuk.</Text>
        ) : (
          orders.map((order) => {
            const st = statusStyle(order.status);
            return (
              <View key={order.id} style={localStyles.orderCard}>
                <View style={styles.row}>
                  <Text style={{ color: COLORS.text, fontWeight: '800', flex: 1 }}>
                    #{order.id.slice(0, 8).toUpperCase()} · {order.buyer_name}
                  </Text>
                  <View style={[localStyles.statusPill, { backgroundColor: st.bg }]}>
                    <Text style={[localStyles.statusText, { color: st.fg }]}>{order.status}</Text>
                  </View>
                </View>
                <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>
                  {order.delivery_address} · {formatRupiah(Number(order.total_amount))}
                </Text>
                <View style={localStyles.statusBtnRow}>
                  {ORDER_STATUSES.map((targetStatus) => {
                    const active = order.status === targetStatus;
                    return (
                      <Pressable
                        key={targetStatus}
                        disabled={busyOrderId === order.id || active}
                        onPress={() => void handleUpdateOrderStatus(order, targetStatus)}
                        style={[
                          localStyles.miniBtn,
                          active && localStyles.miniBtnActive,
                          busyOrderId === order.id && { opacity: 0.5 },
                        ]}
                      >
                        <Text style={[localStyles.miniBtnText, active && { color: COLORS.white }]}>
                          {targetStatus}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    disabled={busyOrderId === order.id}
                    onPress={() => handleDeleteOrder(order)}
                    style={[localStyles.miniBtn, { backgroundColor: COLORS.redLight, borderColor: '#F5C6C2' }]}
                  >
                    <Text style={[localStyles.miniBtnText, { color: COLORS.red }]}>Hapus</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Broadcast Pengumuman */}
      <View style={styles.panel}>
        <Text style={localStyles.cardTitle}>📢 Broadcast Notifikasi Resmi</Text>
        <Text style={[styles.muted, { marginTop: 4 }]}>
          Kirim pengumuman langsung ke sistem notifikasi perangkat (terintegrasi Pusat Notifikasi Modul 6).
        </Text>
        <TextInput
          value={broadcastTitle}
          onChangeText={setBroadcastTitle}
          placeholder="Judul pengumuman"
          placeholderTextColor="#87938A"
          style={[styles.search, { marginTop: 10, marginBottom: 8 }]}
        />
        <TextInput
          value={broadcastBody}
          onChangeText={setBroadcastBody}
          placeholder="Isi pesan pengumuman..."
          placeholderTextColor="#87938A"
          multiline
          style={[styles.search, { minHeight: 68, textAlignVertical: 'top', marginBottom: 0 }]}
        />
        <Pressable
          onPress={() => void handleBroadcast()}
          disabled={sendingBroadcast}
          style={[localStyles.adminPrimaryBtn, { opacity: sendingBroadcast ? 0.65 : 1 }]}
        >
          <Text style={styles.primaryButtonText}>
            {sendingBroadcast ? 'Mengirim...' : 'Kirim Pengumuman Sekarang'}
          </Text>
        </Pressable>
      </View>

      {/* Manajemen Stok Produk Cepat */}
      <View style={styles.panel}>
        <View style={styles.row}>
          <Text style={[localStyles.cardTitle, { flex: 1 }]}>🏷️ Kelola Stok & Tambah Produk</Text>
          <Pressable onPress={handleResetInventory}>
            <Text style={{ color: COLORS.red, fontSize: 11, fontWeight: '800' }}>Reset Awal</Text>
          </Pressable>
        </View>
        <Text style={[styles.muted, { marginTop: 4 }]}>
          Perubahan tersimpan otomatis dan langsung tampil di katalog Beranda, Pencarian, Detail Produk & Keranjang (stok menipis: ≤ {LOW_STOCK_THRESHOLD}).
        </Text>
        <TextInput
          value={newProdName}
          onChangeText={setNewProdName}
          placeholder="Nama produk baru"
          placeholderTextColor="#87938A"
          style={[styles.search, { marginTop: 10, marginBottom: 8 }]}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
          <TextInput
            value={newProdPrice}
            onChangeText={setNewProdPrice}
            placeholder="Harga (Rp)"
            placeholderTextColor="#87938A"
            keyboardType="numeric"
            style={[styles.search, { flex: 1, marginBottom: 0 }]}
          />
          <TextInput
            value={newProdStock}
            onChangeText={setNewProdStock}
            placeholder="Stok"
            placeholderTextColor="#87938A"
            keyboardType="numeric"
            style={[styles.search, { width: 76, marginBottom: 0 }]}
          />
          <TextInput
            value={newProdUnit}
            onChangeText={setNewProdUnit}
            placeholder="Satuan"
            placeholderTextColor="#87938A"
            style={[styles.search, { width: 88, marginBottom: 0 }]}
          />
        </View>
        <TextInput
          value={newProdDesc}
          onChangeText={setNewProdDesc}
          placeholder="Deskripsi produk (manfaat, ukuran, cara pakai singkat...)"
          placeholderTextColor="#87938A"
          multiline
          style={[styles.search, { minHeight: 68, textAlignVertical: 'top', marginBottom: 10 }]}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {(['Benih', 'Pupuk', 'Alat', 'Biosistem'] as ProductCategory[]).map((cat) => {
            const active = newProdCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setNewProdCategory(cat)}
                style={[styles.categoryPill, active && styles.categoryPillActive]}
              >
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={handleAddProduct} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>+ Tambah ke Daftar Stok</Text>
        </Pressable>

        <View style={styles.divider} />
        {inventory.map((prod) => {
          const isLow = prod.stock <= LOW_STOCK_THRESHOLD;
          const isCustom = prod.id.startsWith('adm-');
          const isEditing = editingProdId === prod.id;
          return (
            <View key={prod.id} style={localStyles.prodRow}>
              <View style={styles.row}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 13 }}>
                    {prod.icon} {prod.name}
                  </Text>
                  <Text style={[styles.muted, { fontSize: 11 }]}>
                    {prod.category} · {prod.unit} · {formatRupiah(prod.price)}
                  </Text>
                  <Text style={[styles.muted, { fontSize: 11, marginTop: 2 }]} numberOfLines={2}>
                    {prod.description}
                  </Text>
                  {isLow ? (
                    <Text style={{ color: COLORS.red, fontSize: 10, fontWeight: '800', marginTop: 3 }}>
                      ⚠ {prod.stock === 0 ? 'STOK HABIS (0)' : `STOK MENIPIS (${prod.stock})`}
                    </Text>
                  ) : (
                    <Text style={{ color: COLORS.green, fontSize: 11, fontWeight: '700', marginTop: 3 }}>
                      Stok: {prod.stock}
                    </Text>
                  )}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Pressable onPress={() => (isEditing ? cancelEditProduct() : startEditProduct(prod))}>
                    <Text style={{ color: COLORS.greenDark, fontSize: 11, fontWeight: '800' }}>
                      {isEditing ? 'Tutup' : 'Edit'}
                    </Text>
                  </Pressable>
                  {isCustom ? (
                    <Pressable onPress={() => handleDeleteProduct(prod.id, prod.name)}>
                      <Text style={{ color: COLORS.red, fontSize: 11, fontWeight: '800' }}>Hapus</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {isEditing ? (
                <View style={localStyles.editBox}>
                  <Text style={localStyles.editHeading}>Edit Informasi & Deskripsi Produk</Text>
                  <TextInput
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Nama produk"
                    placeholderTextColor="#87938A"
                    style={[styles.search, { marginBottom: 8 }]}
                  />
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    <TextInput
                      value={editPrice}
                      onChangeText={setEditPrice}
                      placeholder="Harga"
                      placeholderTextColor="#87938A"
                      keyboardType="numeric"
                      style={[styles.search, { flex: 1, marginBottom: 0 }]}
                    />
                    <TextInput
                      value={editUnit}
                      onChangeText={setEditUnit}
                      placeholder="Satuan"
                      placeholderTextColor="#87938A"
                      style={[styles.search, { width: 96, marginBottom: 0 }]}
                    />
                  </View>
                  <TextInput
                    value={editDesc}
                    onChangeText={setEditDesc}
                    placeholder="Deskripsi produk..."
                    placeholderTextColor="#87938A"
                    multiline
                    style={[styles.search, { minHeight: 64, textAlignVertical: 'top', marginBottom: 8 }]}
                  />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    {(['Benih', 'Pupuk', 'Alat', 'Biosistem'] as ProductCategory[]).map((cat) => {
                      const active = editCategory === cat;
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setEditCategory(cat)}
                          style={[styles.categoryPill, active && styles.categoryPillActive]}
                        >
                          <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{cat}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable onPress={cancelEditProduct} style={[styles.secondaryButton, { flex: 1, marginTop: 0, paddingVertical: 10 }]}>
                      <Text style={styles.secondaryButtonText}>Batal</Text>
                    </Pressable>
                    <Pressable onPress={handleSaveEditProduct} style={[styles.primaryButton, { flex: 1, marginTop: 0, paddingVertical: 10 }]}>
                      <Text style={styles.primaryButtonText}>Simpan</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              <View style={localStyles.stockBtnRow}>
                <Pressable
                  disabled={prod.stock === 0}
                  onPress={() => handleAdjustStock(prod.id, -5)}
                  style={[localStyles.stockBtn, prod.stock === 0 && localStyles.stockBtnDisabled]}
                >
                  <Text style={localStyles.stockBtnText}>-5</Text>
                </Pressable>
                <Pressable
                  disabled={prod.stock === 0}
                  onPress={() => handleAdjustStock(prod.id, -1)}
                  style={[localStyles.stockBtn, prod.stock === 0 && localStyles.stockBtnDisabled]}
                >
                  <Text style={localStyles.stockBtnText}>-1</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleAdjustStock(prod.id, 1)}
                  style={[localStyles.stockBtn, localStyles.stockBtnPlus]}
                >
                  <Text style={[localStyles.stockBtnText, { color: COLORS.greenDark }]}>+1</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleAdjustStock(prod.id, 10)}
                  style={[localStyles.stockBtn, localStyles.stockBtnPlus]}
                >
                  <Text style={[localStyles.stockBtnText, { color: COLORS.greenDark }]}>+10</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  headerCard: {
    backgroundColor: '#1E2D24',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  headerEyebrow: { color: '#F5D29A', fontSize: 10, fontWeight: '800', letterSpacing: 0.9 },
  adminBadge: { backgroundColor: 'rgba(217,138,43,0.22)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  adminBadgeText: { color: '#F5D29A', fontSize: 10, fontWeight: '800' },
  headerTitle: { color: COLORS.white, fontSize: 21, fontWeight: '900', marginTop: 8 },
  headerSub: { color: '#D7E3DC', fontSize: 12, lineHeight: 18, marginTop: 5 },
  noticeBox: { backgroundColor: COLORS.greenLight, borderRadius: 12, padding: 11, marginBottom: 12 },
  noticeText: { color: COLORS.greenDark, fontSize: 12, fontWeight: '700' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  kpiCard: {
    width: '48.3%',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 14,
  },
  kpiWarn: { borderColor: '#F2C6C2', backgroundColor: '#FFF9F8' },
  kpiLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700' },
  kpiVal: { color: COLORS.greenDark, fontSize: 22, fontWeight: '900', marginTop: 4 },
  kpiSub: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  orderCard: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 12,
    marginTop: 10,
  },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '800' },
  statusBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 },
  miniBtn: {
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniBtnActive: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  miniBtnText: { color: COLORS.text, fontSize: 11, fontWeight: '700' },
  adminPrimaryBtn: {
    backgroundColor: '#8B571E',
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  prodRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  editBox: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  editHeading: {
    color: COLORS.greenDark,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 8,
  },
  stockBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 9,
  },
  stockBtn: {
    flex: 1,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: 'center',
  },
  stockBtnPlus: {
    backgroundColor: COLORS.greenLight,
    borderColor: '#CBE3D1',
  },
  stockBtnDisabled: {
    opacity: 0.4,
  },
  stockBtnText: { color: COLORS.text, fontWeight: '800', fontSize: 12 },
  errorBox: { backgroundColor: COLORS.redLight, borderRadius: 10, padding: 10, marginTop: 10 },
  errorText: { color: COLORS.red, fontSize: 12, lineHeight: 17 },
  deniedWrap: { flex: 1, backgroundColor: COLORS.cream, alignItems: 'center', justifyContent: 'center', padding: 26 },
  deniedTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 6 },
  deniedText: { color: COLORS.muted, fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
