# AgrobioStore — Pemrograman Mobile 5E (Modul 1–6 & UAP)

Aplikasi toko digital kebutuhan pertanian biosistem (*Benih, Pupuk, Alat, Biosistem*) berbasis **Expo SDK 58 + Expo Router + TypeScript**.

## Fitur Utama Per Modul

- **Modul 1 (Sintaks & UI Dasar):** Katalog 15 produk (`src/constants/products.ts`), TypeScript interfaces (`src/types/`), fungsi bantu (`formatRupiah`, dll.), loop `.map()` / `<FlatList>`, serta external styling (`src/constants/styles.ts`) + inline styles.
- **Modul 2 (State, Hooks & Navigasi):** `AuthContext`, `CartContext`, `InventoryContext`, `FieldLogContext`, `NotificationContext`, hooks (`useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`, `useLocalSearchParams`), navigasi Expo Router (`push`, `back`, `replace`), dan dynamic route `products/[id].tsx`.
- **Modul 3 (Async & API Call):** Info Cuaca Pertanian (`src/app/(app)/weather.tsx` + `src/services/weatherService.ts`) memakai Open-Meteo API dengan `Promise` (`resolve`, `reject`, `.then`, `async/await`) dan interface `WeatherInfo`.
- **Modul 4 (Database, Auth & RBAC):**
  - Autentikasi dua arah **User vs Admin** (`src/app/(auth)/login.tsx`, `src/context/AuthContext.tsx`) dengan `<Stack.Protected>` dan panel eksklusif Admin (`admin-panel.tsx`).
  - Token sesi disimpan terenkripsi via `expo-secure-store` (`src/lib/supabase.ts` & `secure-vault.tsx`).
  - Database Supabase PostgreSQL + RLS (`orders`, `missions`, `demo_products` pagination 20 baris/halaman). Tersedia **Mode Lokal** jika `.env` belum dikonfigurasi.
  - Data non-sensitif (keranjang per akun, stok/produk lokal Admin, catatan lahan, preferensi getar) disimpan persisten di `AsyncStorage`.
- **Modul 5 (Native Device Access):**
  - `expo-location` (`device-location.tsx`) — GPS lokasi lahan, reverse geocode, CRUD daftar lahan, salin koordinat, auto-isi alamat Checkout.
  - `expo-camera` (`device-camera.tsx`) — Kamera tanaman dengan ganti lensa depan/belakang (`recordAudioAndroid: false`) + CRUD galeri catatan foto.
  - `expo-document-picker` (`device-document.tsx`) — Pemilih dokumen & bukti bayar dengan kategori + CRUD arsip tersimpan.
  - Library tambahan: `expo-haptics`, `expo-network` (`deviceFeedbackService.ts`, `device-hub.tsx`), dan `expo-clipboard`.
  - Dokumentasi 8 halaman: [docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf](docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf).
- **Modul 6 (Push Notifications):**
  - Notifikasi lokal instan, jeda 3/5 detik, alarm harian (`DAILY`), daftar jadwal aktif, dan pembatalan berdasarkan ID (termasuk otomatis dibatalkan saat agenda ditandai selesai atau dihapus).
  - Pendaftaran `ExponentPushToken` (`Device.isDevice`, Android Notification Channel `AndroidImportance.MAX`, izin notifikasi, salin clipboard).
  - Deep linking `routeToMissionScreen` di `src/app/_layout.tsx` untuk kondisi *foreground*, *background*, dan *cold-start*.

## Menjalankan Aplikasi

1. Instal dependensi:
   ```powershell
   npm.cmd install
   ```
2. *(Opsional)* Salin `.env.example` ke `.env` dan isi URL + Anon Key Supabase. Tanpa `.env`, login bisa memakai **Mode Lokal**.
3. Jalankan typecheck:
   ```powershell
   npm.cmd run typecheck
   ```
4. Jalankan lewat Expo Go:
   ```powershell
   npx.cmd expo start --go -c
   ```
5. Build APK standalone (EAS Build — profil `preview` sudah dikonfigurasi di `eas.json` dengan custom app icon di `app.json`):
   ```powershell
   npx.cmd eas-cli build -p android --profile preview
   ```

## Pengujian Remote Push

Salin `ExponentPushToken` dari layar **Pusat Notifikasi**, lalu kirim uji push di `https://expo.dev/notifications` dengan payload JSON contoh:

```json
{"screen": "/weather", "topic": "Prakiraan Cuaca Lahan"}
```

> *Catatan APK Android:* Untuk menerima remote push pada **APK standalone Android** (di luar Expo Go), konfigurasikan Firebase Cloud Messaging (FCM HTTP v1 / `google-services.json`) pada kredensial EAS sebelum build. Notifikasi lokal dan terjadwal bekerja offline di APK maupun Expo Go.
