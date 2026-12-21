# AgrobioStore — Demo Modul 1–6 (Pemrograman Mobile)

Aplikasi toko digital penyedia kebutuhan pertanian biosistem (*Benih, Pupuk, Alat, Biosistem*) berbasis **Expo SDK 58 + Expo Router + TypeScript**.

## Ringkasan Fitur Per Modul

- **Modul 1 (Sintaks & UI Dasar)**: Katalog produk (`src/constants/products.ts`), TypeScript interfaces (`src/types/`), dan external styling (`src/constants/styles.ts`).
- **Modul 2 (State, Hooks & Navigasi)**: `AuthContext`, `CartContext`, `NotificationContext`, pencarian/filter produk, serta Expo Router (`(auth)`, `(app)`, dynamic route `products/[id].tsx`, `cart.tsx`, `checkout/index.tsx`).
- **Modul 3 (Async & API Call)**: Info Cuaca Pertanian (`src/app/(app)/weather.tsx` + `src/services/weatherService.ts`) menggunakan Open-Meteo API dengan `Promise` (`resolve`, `reject`, `.then`, `async/await`).
- **Modul 4 (Database, Auth & RLS)**: Supabase Auth + `expo-secure-store` (`src/lib/supabase.ts`, `secure-vault.tsx`), Route Guard (`<Stack.Protected>`), serta CRUD & RLS (`orders`, `missions`, `katalog-database.tsx`).
- **Modul 5 (Native Device Access)**:
  - `expo-location` (`src/app/(app)/device-location.tsx`) — GPS lokasi lahan & pengisian alamat checkout otomatis.
  - `expo-camera` (`src/app/(app)/device-camera.tsx`) — Kamera dokumentasi tanaman dengan toggle depan/belakang & ambil foto.
  - `expo-document-picker` (`src/app/(app)/device-document.tsx`) — Pemilih file dokumen & bukti pembayaran.
  - Library tambahan: `expo-haptics` & `expo-network` (`src/services/deviceFeedbackService.ts`, `src/app/(app)/device-hub.tsx`).
  - Dokumentasi 7 halaman: `docs/DOKUMENTASI_ALUR_LOGIKA_MODUL5.pdf`.
- **Modul 6 (Push Notification)**:
  - Notifikasi lokal instan, tertunda, alarm harian (`DAILY`), dan pembatalan ID spesifik (`cancelScheduledNotificationAsync`) di `src/services/notificationService.ts` & `src/app/(app)/notifications.tsx`.
  - Pendaftaran `ExponentPushToken` dengan validasi perangkat fisik (`Device.isDevice`), Android Notification Channel (`AndroidImportance.MAX`), izin notifikasi, dan salin clipboard (`expo-clipboard`).
  - Penerima notifikasi & perutean dalam aplikasi (`routeToMissionScreen`) pada `src/app/_layout.tsx` untuk kondisi *Foreground*, *Background*, dan *Cold-Start*.

## Cara Menjalankan

1. Instal dependensi:
   ```powershell
   npm.cmd install
   ```
2. *(Opsional)* Salin `.env.example` menjadi `.env` dan isi URL + Anon Key Supabase untuk mengaktifkan login & database cloud. Jika belum ada `.env`, tersedia tombol **Mode Preview Lokal** pada layar login.
3. Hubungkan EAS `projectId` agar `ExponentPushToken` aktif:
   ```powershell
   npx.cmd eas-cli init
   ```
4. Jalankan Expo Go:
   ```powershell
   npx.cmd expo start --go -c
   ```
5. Uji Remote Push melalui `https://expo.dev/notifications` dengan menyalin token dari `/notifications` dan mengirim Data JSON misalnya:
   ```json
   {"screen": "/weather", "topic": "Prakiraan Cuaca Lahan"}
   ```
