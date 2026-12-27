import { Product } from '../types/product';

export const PRODUCTS: Product[] = [
  { id: 'benih-padi', name: 'Benih Padi Unggul', category: 'Benih', price: 68000, unit: '5 kg', description: 'Benih padi pilihan untuk mendukung pertumbuhan tanaman yang sehat. Sesuaikan varietas dengan kondisi lahan.', icon: '🌾', stock: 24 },
  { id: 'pupuk-kompos', name: 'Pupuk Kompos Organik', category: 'Pupuk', price: 25000, unit: '10 kg', description: 'Pupuk organik untuk membantu memperbaiki struktur tanah dan menambah bahan organik.', icon: '🌱', stock: 40 },
  { id: 'sprayer', name: 'Sprayer Manual', category: 'Alat', price: 85000, unit: '1 unit', description: 'Alat semprot manual untuk membantu aplikasi air atau larutan perawatan tanaman.', icon: '🧴', stock: 12 },
  { id: 'tray-semai', name: 'Tray Semai Bibit', category: 'Alat', price: 18000, unit: '1 buah', description: 'Wadah semai untuk membantu penataan bibit dan memudahkan pemindahan tanaman.', icon: '🪴', stock: 35 },
  { id: 'nutrisi-hidroponik', name: 'Nutrisi Hidroponik', category: 'Biosistem', price: 42000, unit: '1 paket', description: 'Paket nutrisi untuk sistem budidaya hidroponik. Gunakan sesuai petunjuk pada kemasan.', icon: '💧', stock: 18 },
  { id: 'benih-cabai', name: 'Benih Cabai', category: 'Benih', price: 15000, unit: '1 sachet', description: 'Benih cabai untuk kebutuhan budidaya skala rumah tangga maupun kebun.', icon: '🌶️', stock: 50 },
  { id: 'pupuk-npk', name: 'Pupuk NPK', category: 'Pupuk', price: 39000, unit: '1 kg', description: 'Pupuk majemuk untuk membantu memenuhi kebutuhan unsur hara tanaman. Ikuti dosis sesuai label.', icon: '🪴', stock: 30 },
  { id: 'sensor-tanah', name: 'Alat Ukur Kelembapan Tanah', category: 'Biosistem', price: 56000, unit: '1 unit', description: 'Alat sederhana untuk membantu memeriksa kelembapan tanah sebelum penyiraman.', icon: '🌡️', stock: 9 },
  { id: 'benih-jagung-hibrida', name: 'Benih Jagung Hibrida', category: 'Benih', price: 52000, unit: '1 kg', description: 'Benih jagung hibrida berdaya kecambah tinggi dengan tongkol padat dan toleransi baik terhadap perubahan cuaca.', icon: '🌽', stock: 22 },
  { id: 'benih-tomat-ceri', name: 'Benih Tomat Ceri', category: 'Benih', price: 21000, unit: '1 sachet', description: 'Benih tomat ceri manis untuk budidaya polybag maupun lahan terbuka, cocok untuk panen bertahap.', icon: '🍅', stock: 38 },
  { id: 'pupuk-hayati-cair', name: 'Pupuk Hayati Cair', category: 'Pupuk', price: 48000, unit: '1 liter', description: 'Konsentrat mikroba menguntungkan untuk merangsang akar, menyuburkan media tanam, dan efisiensi serapan hara.', icon: '🧪', stock: 19 },
  { id: 'dolomit-kapur', name: 'Kapur Dolomit Pertanian', category: 'Pupuk', price: 32000, unit: '5 kg', description: 'Pembenah tanah untuk membantu menaikkan pH tanah masam sekaligus menambah unsur kalsium dan magnesium.', icon: '🪨', stock: 28 },
  { id: 'mulsa-plastik', name: 'Mulsa Plastik Hitam Perak', category: 'Alat', price: 95000, unit: '1 roll', description: 'Penutup bedengan untuk menekan pertumbuhan gulma, menjaga kelembapan tanah, dan memantulkan cahaya ke daun.', icon: '🧰', stock: 14 },
  { id: 'gunting-pangkas', name: 'Gunting Pangkas Baja', category: 'Alat', price: 64000, unit: '1 unit', description: 'Gunting kebun berbilah baja tajam dengan pegangan antiselip untuk pemangkasan ranting dan panen buah.', icon: '✂️', stock: 16 },
  { id: 'kit-ph-tanah', name: 'Kit Uji pH & EC Tanah', category: 'Biosistem', price: 115000, unit: '1 set', description: 'Perlengkapan pengujian cepat tingkat keasaman (pH) dan konduktivitas larutan nutrisi untuk pertanian presisi.', icon: '🔬', stock: 11 },
];

export const formatRupiah = (value: number): string =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
