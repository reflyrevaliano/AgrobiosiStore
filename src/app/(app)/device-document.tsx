import { useState } from 'react';
import {
  Alert, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { COLORS, styles } from '@/constants/styles';
import { useFieldLogs } from '@/context/FieldLogContext';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';
import type { DocumentCategory, SavedFieldDocument } from '@/types/device';

const DOC_CATEGORIES: DocumentCategory[] = ['Uji Tanah', 'Bukti Bayar', 'Catatan', 'Lainnya'];

function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null) return 'Tidak diketahui';
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DeviceDocumentScreen() {
  const { savedDocuments, addDocument, updateDocument, deleteDocument } = useFieldLogs();
  const [document, setDocument] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('Bukti Bayar');
  const [docNote, setDocNote] = useState('');
  const [lastStatus, setLastStatus] = useState('Belum ada dokumen dipilih.');
  const [notice, setNotice] = useState('');

  // State edit dokumen tersimpan
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<DocumentCategory>('Lainnya');
  const [editNote, setEditNote] = useState('');

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
    else Alert.alert(title, message);
  };

  async function pickDocument() {
    await triggerLightHaptic();
    setNotice('');
    try {
      const result: DocumentPicker.DocumentPickerResult = await DocumentPicker.getDocumentAsync({});
      if (!result.canceled && result.assets.length > 0) {
        const picked = result.assets[0];
        setDocument(picked);
        setDocTitle(picked.name.replace(/\.[^/.]+$/, ''));
        setLastStatus('Dokumen siap disimpan ke arsip pertanian.');
        await triggerSuccessHaptic();
      } else {
        setLastStatus('Pemilihan dokumen dibatalkan.');
      }
    } catch (error: unknown) {
      notify(
        'Gagal memilih dokumen',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membuka pemilih file.'
      );
    }
  }

  function handleSaveDocument() {
    if (!document) return;
    const title = docTitle.trim();
    if (title.length < 2) {
      notify('Judul wajib diisi', 'Masukkan nama dokumen minimal 2 karakter.');
      return;
    }

    addDocument({
      title,
      category: docCategory,
      note: docNote.trim(),
      name: document.name,
      size: document.size ?? null,
      mimeType: document.mimeType ?? 'Tidak diketahui',
      uri: document.uri,
      pickedAt: new Date().toLocaleString('id-ID'),
    });
    setDocument(null);
    setDocTitle('');
    setDocNote('');
    setLastStatus('Belum ada dokumen dipilih.');
    setNotice(`Dokumen "${title}" berhasil disimpan ke arsip.`);
    void triggerSuccessHaptic();
  }

  function startEdit(item: SavedFieldDocument) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
    setEditNote(item.note);
  }

  function saveEdit() {
    if (!editingId) return;
    if (editTitle.trim().length < 2) {
      notify('Judul terlalu singkat', 'Judul dokumen minimal 2 karakter.');
      return;
    }
    updateDocument(editingId, {
      title: editTitle,
      category: editCategory,
      note: editNote,
    });
    setEditingId(null);
    setNotice('Informasi dokumen berhasil diperbarui.');
    void triggerSuccessHaptic();
  }

  function handleDelete(item: SavedFieldDocument) {
    const run = () => {
      deleteDocument(item.id);
      if (editingId === item.id) setEditingId(null);
      setNotice(`Dokumen "${item.title}" dihapus dari arsip.`);
      void triggerLightHaptic();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Hapus dokumen "${item.title}" dari arsip?`)) run();
    } else {
      Alert.alert('Hapus dokumen?', `"${item.title}" akan dihapus dari arsip tersimpan.`, [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: run },
      ]);
    }
  }

  async function handleCopyUri(uri: string) {
    await Clipboard.setStringAsync(uri);
    await triggerSuccessHaptic();
    setNotice('URI file berhasil disalin ke clipboard.');
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Dokumen Pertanian</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>SIMPAN · EDIT · HAPUS</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Pilih catatan budidaya, lampiran uji tanah, atau bukti bayar, lalu simpan ke arsip terkelompok.
      </Text>

      {notice ? (
        <View style={localStyles.noticeBox}>
          <Text style={localStyles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Pressable onPress={() => void pickDocument()} style={[styles.primaryButton, { marginTop: 0 }]}>
          <Text style={styles.primaryButtonText}>📄 Pilih Dokumen dari Perangkat</Text>
        </Pressable>
        <Text style={[styles.muted, { marginTop: 10 }]}>{lastStatus}</Text>
      </View>

      {document ? (
        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={localStyles.resultHeading}>Simpan Dokumen ke Arsip</Text>
            <Pressable onPress={() => setDocument(null)}>
              <Text style={{ color: COLORS.red, fontSize: 12, fontWeight: '800' }}>Batal</Text>
            </Pressable>
          </View>
          <View style={styles.divider} />
          <Text style={[styles.muted, { fontSize: 11 }]}>
            File asli: {document.name} · {formatFileSize(document.size)} · {document.mimeType ?? 'Tidak diketahui'}
          </Text>

          <TextInput
            value={docTitle}
            onChangeText={setDocTitle}
            placeholder="Judul arsip dokumen"
            placeholderTextColor="#87938A"
            style={[styles.search, { marginTop: 10, marginBottom: 8 }]}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {DOC_CATEGORIES.map((cat) => {
              const active = docCategory === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setDocCategory(cat)}
                  style={[styles.categoryPill, active && styles.categoryPillActive]}
                >
                  <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={docNote}
            onChangeText={setDocNote}
            placeholder="Catatan (mis. pembayaran pesanan pupuk NPK bulan Desember)"
            placeholderTextColor="#87938A"
            multiline
            style={[styles.search, { minHeight: 56, textAlignVertical: 'top', marginBottom: 0 }]}
          />
          <Pressable onPress={handleSaveDocument} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Simpan ke Arsip Dokumen</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={localStyles.resultHeading}>🗂️ Arsip Dokumen Tersimpan ({savedDocuments.length})</Text>
        <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]}>
          Kelola dokumen yang sudah disimpan: ubah judul/kategori, salin URI, atau hapus.
        </Text>

        {savedDocuments.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 12 }]}>
            Belum ada dokumen tersimpan. Pilih dokumen di atas lalu simpan ke arsip.
          </Text>
        ) : (
          savedDocuments.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <View key={item.id} style={localStyles.savedCard}>
                <View style={styles.row}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ color: COLORS.text, fontWeight: '800' }}>{item.title}</Text>
                    <View style={localStyles.catTag}>
                      <Text style={localStyles.catTagText}>{item.category}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable onPress={() => (isEditing ? setEditingId(null) : startEdit(item))}>
                      <Text style={{ color: COLORS.greenDark, fontSize: 11, fontWeight: '800' }}>
                        {isEditing ? 'Tutup' : 'Edit'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => handleDelete(item)}>
                      <Text style={{ color: COLORS.red, fontSize: 11, fontWeight: '800' }}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>

                {isEditing ? (
                  <View style={{ marginTop: 8 }}>
                    <TextInput
                      value={editTitle}
                      onChangeText={setEditTitle}
                      placeholder="Judul dokumen"
                      placeholderTextColor="#87938A"
                      style={[styles.search, { marginBottom: 6 }]}
                    />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      {DOC_CATEGORIES.map((cat) => {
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
                    <TextInput
                      value={editNote}
                      onChangeText={setEditNote}
                      placeholder="Catatan"
                      placeholderTextColor="#87938A"
                      multiline
                      style={[styles.search, { minHeight: 52, textAlignVertical: 'top', marginBottom: 8 }]}
                    />
                    <Pressable onPress={saveEdit} style={[styles.primaryButton, { marginTop: 0, paddingVertical: 10 }]}>
                      <Text style={styles.primaryButtonText}>Simpan Perubahan</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Text style={[styles.muted, { fontSize: 11, marginTop: 6 }]}>
                      {item.name} · {formatFileSize(item.size)} · {item.pickedAt}
                    </Text>
                    {item.note ? (
                      <Text style={{ color: COLORS.text, fontSize: 12, marginTop: 4 }}>{item.note}</Text>
                    ) : null}
                    <Pressable onPress={() => void handleCopyUri(item.uri)} style={localStyles.miniBtn}>
                      <Text style={localStyles.miniBtnText}>Salin URI File</Text>
                    </Pressable>
                  </>
                )}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  noticeBox: { backgroundColor: COLORS.greenLight, borderRadius: 12, padding: 10, marginTop: 12 },
  noticeText: { color: COLORS.greenDark, fontSize: 12, fontWeight: '700' },
  resultHeading: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  savedCard: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  catTag: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.greenLight,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 4,
  },
  catTagText: { color: COLORS.greenDark, fontSize: 10, fontWeight: '800' },
  miniBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginTop: 8,
  },
  miniBtnText: { color: COLORS.text, fontSize: 11, fontWeight: '700' },
});
