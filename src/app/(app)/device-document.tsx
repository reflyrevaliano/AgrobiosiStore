/*
==================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 EXPORT DEFAULT FUNCTION
    2.1 STATE SECTION
    2.2 FUNCTION SECTION
    2.3 MAIN RENDER SECTION
        3.1 MAIN VIEW COMPONENT
        4.1 PAGE TITLE
        4.2 PICK DOCUMENT BUTTON
        4.3 DOCUMENT INFORMATION (IF ANY)
            5.1 DOCUMENT INFORMATION MAIN VIEW COMPONENT
                6.1 FILE NAME
                6.2 FILE SIZE
                6.3 FILE MIME TYPE
                6.4 FILE URI
1.3 STYLESHEET SECTION
==================================================
*/

// 1.1 IMPORTS SECTION
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { COLORS, styles } from '@/constants/styles';
import { triggerLightHaptic, triggerSuccessHaptic } from '@/services/deviceFeedbackService';

function formatFileSize(bytes?: number): string {
  if (bytes === undefined) return 'Tidak diketahui';
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB (${bytes} bytes)`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB (${bytes} bytes)`;
}

// 1.2 EXPORT DEFAULT FUNCTION
export default function DeviceDocumentScreen() {
  // 2.1 STATE SECTION
  const [document, setDocument] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [lastStatus, setLastStatus] = useState<string>('Belum ada dokumen dipilih.');

  // 2.2 FUNCTION SECTION
  async function pickDocument() {
    await triggerLightHaptic();
    try {
      const result: DocumentPicker.DocumentPickerResult = await DocumentPicker.getDocumentAsync({});
      if (!result.canceled && result.assets.length > 0) {
        setDocument(result.assets[0]);
        setLastStatus('Dokumen berhasil dipilih dari penyimpanan perangkat.');
        await triggerSuccessHaptic();
      } else {
        setLastStatus('Pemilihan dokumen dibatalkan oleh pengguna.');
      }
    } catch (error: unknown) {
      Alert.alert(
        'Gagal memilih dokumen',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membuka pemilih file.'
      );
    }
  }

  // 2.3 MAIN RENDER SECTION
  return (
    // 3.1 MAIN VIEW COMPONENT
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* 4.1 PAGE TITLE */}
      <View style={styles.row}>
        <Text style={styles.pageTitle}>Dokumen Pertanian</Text>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>DOCUMENT-PICKER</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        Pilih file catatan budidaya, lampiran uji tanah, atau bukti transfer pembayaran dari perangkat Anda.
      </Text>

      {/* 4.2 PICK DOCUMENT BUTTON */}
      <View style={styles.panel}>
        <Pressable onPress={() => void pickDocument()} style={[styles.primaryButton, { marginTop: 0 }]}>
          <Text style={styles.primaryButtonText}>📄 Pilih Dokumen dari Perangkat</Text>
        </Pressable>
        <Text style={[styles.muted, { marginTop: 10 }]}>{lastStatus}</Text>
      </View>

      {/* 4.3 DOCUMENT INFORMATION (IF ANY) */}
      {document && (
        // 5.1 DOCUMENT INFORMATION MAIN VIEW COMPONENT
        <View style={styles.panel}>
          <Text style={localStyles.resultHeading}>Detail File Terpilih</Text>
          <View style={styles.divider} />

          {/* 6.1 FILE NAME */}
          <Text style={localStyles.label}>Nama File</Text>
          <Text style={localStyles.value}>{document.name}</Text>

          {/* 6.2 FILE SIZE */}
          <Text style={localStyles.label}>Ukuran</Text>
          <Text style={localStyles.value}>{formatFileSize(document.size)}</Text>

          {/* 6.3 FILE MIME TYPE */}
          <Text style={localStyles.label}>MIME Type</Text>
          <Text style={localStyles.value}>{document.mimeType ?? 'Tidak diketahui'}</Text>

          {/* 6.4 FILE URI */}
          <Text style={localStyles.label}>URI Lokal</Text>
          <View style={styles.monoBox}>
            <Text style={styles.monoText} selectable>{document.uri}</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

// 1.3 STYLESHEET SECTION
const localStyles = StyleSheet.create({
  resultHeading: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  label: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 10,
  },
  value: {
    color: COLORS.greenDark,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
});
