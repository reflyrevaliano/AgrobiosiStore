# Refleksi & Alur Logika Modul 6 — AgrobioStore

## 1. Alur `routeToMissionScreen` (`src/app/_layout.tsx`)
1. `Notifications.setNotificationHandler` dipasang pada level atas (`Platform.OS !== 'web'`) agar banner dan suara notifikasi tetap tampil saat aplikasi berada di *foreground*.
2. Saat notifikasi masuk atau diketuk:
   - **Cold-Start**: `Notifications.getLastNotificationResponseAsync()` membaca respons peluncuran aplikasi dari keadaan mati.
   - **Foreground Arrival**: `Notifications.addNotificationReceivedListener()` mencatat notifikasi masuk ke `NotificationContext` tanpa mengganggu navigasi aktif.
   - **Tray Tap (Foreground/Background)**: `Notifications.addNotificationResponseReceivedListener()` memanggil `routeToMissionScreen`.
3. `routeToMissionScreen` melakukan deduplikasi `notification.request.identifier`, mengekstrak `data.screen` melalui `extractTargetScreen`, lalu:
   - Bila `!isLoading && user` (sesi `AuthProvider` sudah pulih), navigasi dijalankan langsung (`router.push` untuk rute spesifik seperti `/weather` atau `/products/benih-padi`, dan `router.replace('/')` jika `screen` tidak ditentukan).
   - Bila sesi masih dimuat dari `SecureStore`, rute disimpan sementara di `pendingRoute` dan dieksekusi segera setelah `<Stack.Protected guard={!!user}>` aktif.
4. Kedua subscription dibersihkan dengan `.remove()` pada cleanup `useEffect`.
