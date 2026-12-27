export type UserRole = 'user' | 'admin';

export interface RoleMeta {
  role: UserRole;
  label: string;
  badge: string;
  headline: string;
  subtitle: string;
  benefits: string[];
}

export const ROLE_META: Record<UserRole, RoleMeta> = {
  user: {
    role: 'user',
    label: 'User / Petani',
    badge: 'USER',
    headline: 'Selamat datang kembali',
    subtitle: 'Masuk untuk berbelanja kebutuhan pertanian, memantau cuaca, dan mengatur pengingat lahan.',
    benefits: [
      'Akses katalog produk, keranjang, dan checkout pesanan',
      'Kelola riwayat pesanan dan agenda perawatan milik sendiri',
      'Info cuaca, akses perangkat lapangan, dan notifikasi pengingat',
    ],
  },
  admin: {
    role: 'admin',
    label: 'Admin Pengelola',
    badge: 'ADMIN',
    headline: 'Portal Admin AgrobioStore',
    subtitle: 'Masuk sebagai pengelola untuk memantau stok gudang, memproses semua pesanan, dan mengirim pengumuman.',
    benefits: [
      'Semua fitur User + Panel Kontrol Admin eksklusif',
      'Kelola dan perbarui status seluruh pesanan (Menunggu → Diproses → Selesai)',
      'Pantau stok menipis, tambah/ubah stok produk, dan broadcast notifikasi',
    ],
  },
};

/**
 * Mengekstrak role akun dari metadata Supabase secara aman.
 * Memprioritaskan app_metadata (hanya dapat diubah server/dashboard Supabase)
 * sebelum fallback ke user_metadata untuk kebutuhan demo.
 */
export function resolveUserRole(
  appMetadata?: Record<string, unknown> | null,
  userMetadata?: Record<string, unknown> | null
): UserRole {
  const appRole = typeof appMetadata?.role === 'string' ? appMetadata.role.trim().toLowerCase() : '';
  if (appRole === 'admin') return 'admin';
  if (appRole === 'user') return 'user';

  const userRole = typeof userMetadata?.role === 'string' ? userMetadata.role.trim().toLowerCase() : '';
  if (userRole === 'admin') return 'admin';
  return 'user';
}
