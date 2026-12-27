import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { COLORS } from '@/constants/styles';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { ROLE_META, resolveUserRole, type UserRole } from '@/types/auth';
import { triggerLightHaptic, triggerWarningHaptic } from '@/services/deviceFeedbackService';

const ROLE_OPTIONS: UserRole[] = ['user', 'admin'];

export default function LoginScreen() {
  const { enterPreviewMode, authError, setAuthError, setExpectedLoginRole } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [callsign, setCallsign] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const activeMeta = ROLE_META[selectedRole];
  const isAdminSelected = selectedRole === 'admin';

  const handleSelectRole = (nextRole: UserRole) => {
    if (loading || nextRole === selectedRole) return;
    void triggerLightHaptic();
    setSelectedRole(nextRole);
    setErrorMessage('');
    setSuccessMessage('');
    setAuthError('');
    if (nextRole === 'admin') {
      setIsRegistering(false);
    }
  };

  const handleAuth = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    setAuthError('');

    if (!supabase || !isSupabaseConfigured) {
      setErrorMessage('Supabase belum dikonfigurasi. Isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di file .env, atau gunakan Mode Lokal di bawah.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanCallsign = callsign.trim();

    if (!cleanEmail || !password) {
      setErrorMessage('Email dan kata sandi wajib diisi.');
      return;
    }
    if (isRegistering && !isAdminSelected && cleanCallsign.length < 2) {
      setErrorMessage('Nama petani minimal 2 karakter.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal 6 karakter.');
      return;
    }

    setLoading(true);
    setExpectedLoginRole(isRegistering && !isAdminSelected ? 'user' : selectedRole);
    try {
      if (isRegistering && !isAdminSelected) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { callsign: cleanCallsign, role: 'user' } },
        });
        if (error) throw error;

        if (data.session) {
          setSuccessMessage('Pendaftaran berhasil. Sesi User AgrobioStore sudah aktif.');
        } else {
          setSuccessMessage('Akun berhasil dibuat. Periksa kotak masuk email Anda untuk konfirmasi sebelum masuk.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;

        // Verifikasi dua arah agar User tidak bisa masuk di tab Admin
        // dan Admin tidak bisa masuk di tab User.
        const actualRole = resolveUserRole(
          data.user?.app_metadata as Record<string, unknown> | undefined,
          data.user?.user_metadata as Record<string, unknown> | undefined
        );

        if (isAdminSelected && actualRole !== 'admin') {
          const deniedMessage = 'Akun ini terdaftar sebagai User, bukan Admin. Pilih menu "User" untuk masuk atau minta pengelola menetapkan role admin pada akun Anda.';
          setAuthError(deniedMessage);
          await triggerWarningHaptic();
          await supabase.auth.signOut();
          return;
        }

        if (!isAdminSelected && actualRole === 'admin') {
          const deniedMessage = 'Akun ini terdaftar sebagai Admin, bukan User. Pilih menu "Admin" untuk masuk ke Portal Admin AgrobioStore.';
          setAuthError(deniedMessage);
          await triggerWarningHaptic();
          await supabase.auth.signOut();
          return;
        }
      }
    } catch (requestError: unknown) {
      setErrorMessage(requestError instanceof Error ? requestError.message : 'Autentikasi gagal. Periksa koneksi dan data akun.');
    } finally {
      setExpectedLoginRole(null);
      setLoading(false);
    }
  };

  const heroBg = isAdminSelected ? '#1E2D24' : COLORS.greenDark;
  const heroEyebrowColor = isAdminSelected ? '#F5D29A' : '#BFE4CA';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={localStyles.scroll} keyboardShouldPersistTaps="handled">
        {/* Hero dinamis sesuai role */}
        <View style={[localStyles.hero, { backgroundColor: heroBg }]}>
          <View style={localStyles.heroTopRow}>
            <Text style={[localStyles.eyebrow, { color: heroEyebrowColor }]}>
              {isAdminSelected ? 'AGROBIOSTORE · ADMIN' : 'AGROBIOSTORE'}
            </Text>
            <View style={[localStyles.roleChip, { backgroundColor: isAdminSelected ? 'rgba(217,138,43,0.22)' : 'rgba(191,228,202,0.18)' }]}>
              <Text style={[localStyles.roleChipText, { color: heroEyebrowColor }]}>
                {isAdminSelected ? '🛡️ AKSES PENUH' : '👤 AKSES STANDAR'}
              </Text>
            </View>
          </View>
          <Text style={localStyles.heroTitle}>
            {isRegistering && !isAdminSelected ? 'Buat akun petani' : activeMeta.headline}
          </Text>
          <Text style={localStyles.heroSubtitle}>
            {isRegistering && !isAdminSelected
              ? 'Daftarkan akun User untuk menyimpan dan memantau pesanan pertanian Anda.'
              : activeMeta.subtitle}
          </Text>
        </View>

        {/* Form card */}
        <View style={localStyles.card}>
          {/* Menu Pilihan Role (Admin vs User) */}
          <Text style={localStyles.sectionLabel}>Pilih Jenis Akses Login</Text>
          <View style={localStyles.segmentWrap}>
            {ROLE_OPTIONS.map((option) => {
              const meta = ROLE_META[option];
              const active = selectedRole === option;
              const isAdminOpt = option === 'admin';
              return (
                <Pressable
                  key={option}
                  onPress={() => handleSelectRole(option)}
                  disabled={loading}
                  style={[
                    localStyles.segmentItem,
                    active && (isAdminOpt ? localStyles.segmentActiveAdmin : localStyles.segmentActiveUser),
                  ]}
                >
                  <Text
                    style={[
                      localStyles.segmentText,
                      active && localStyles.segmentTextActive,
                    ]}
                  >
                    {isAdminOpt ? '🛡️ Admin' : '👤 User'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Ringkasan Benefit Hak Akses */}
          <View style={[localStyles.benefitBox, isAdminSelected ? localStyles.benefitAdmin : localStyles.benefitUser]}>
            <Text style={[localStyles.benefitTitle, { color: isAdminSelected ? '#80551F' : COLORS.greenDark }]}>
              Hak Akses {activeMeta.label}
            </Text>
            {activeMeta.benefits.map((item) => (
              <Text key={item} style={[localStyles.benefitItem, { color: isAdminSelected ? '#6F4A1A' : COLORS.text }]}>
                • {item}
              </Text>
            ))}
          </View>

          {isRegistering && !isAdminSelected ? (
            <>
              <Text style={localStyles.inputLabel}>Nama panggilan / nama petani</Text>
              <TextInput
                value={callsign}
                onChangeText={setCallsign}
                placeholder="Contoh: PetaniMakmur"
                placeholderTextColor="#87938A"
                autoCapitalize="words"
                style={localStyles.input}
              />
            </>
          ) : null}

          <Text style={localStyles.inputLabel}>
            {isAdminSelected ? 'Email Admin' : 'Email'}
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={isAdminSelected ? 'admin@email.com' : 'nama@email.com'}
            placeholderTextColor="#87938A"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            style={localStyles.input}
          />

          <Text style={localStyles.inputLabel}>Kata sandi</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Minimal 6 karakter"
            placeholderTextColor="#87938A"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType={isRegistering && !isAdminSelected ? 'newPassword' : 'password'}
            style={localStyles.input}
          />

          {errorMessage || authError ? (
            <View style={localStyles.errorBox}>
              <Text style={localStyles.errorText}>{errorMessage || authError}</Text>
            </View>
          ) : null}
          {successMessage ? (
            <View style={localStyles.successBox}>
              <Text style={localStyles.successText}>{successMessage}</Text>
            </View>
          ) : null}

          {!isSupabaseConfigured ? (
            <View style={localStyles.previewBox}>
              <Text style={localStyles.previewText}>
                Koneksi cloud Supabase belum aktif. Anda dapat langsung mencoba perbedaan hak akses melalui Mode Lokal di bawah ini.
              </Text>
              <Pressable
                onPress={() => {
                  void triggerLightHaptic();
                  enterPreviewMode(selectedRole);
                }}
                style={[
                  localStyles.previewBtn,
                  { backgroundColor: isAdminSelected ? '#9A631D' : COLORS.orange },
                ]}
              >
                <Text style={localStyles.previewBtnText}>
                  {isAdminSelected ? '🛡️ Masuk Admin (Mode Lokal)' : '👤 Masuk User (Mode Lokal)'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleAuth()}
            disabled={loading}
            style={[
              localStyles.submitBtn,
              {
                backgroundColor: loading
                  ? '#86A894'
                  : isAdminSelected
                    ? '#8B571E'
                    : COLORS.green,
              },
            ]}
          >
            {loading ? <ActivityIndicator color={COLORS.white} /> : (
              <Text style={localStyles.submitBtnText}>
                {isRegistering && !isAdminSelected
                  ? 'Daftar sebagai User'
                  : isAdminSelected
                    ? 'Masuk sebagai Admin'
                    : 'Masuk sebagai User'}
              </Text>
            )}
          </Pressable>

          {!isAdminSelected ? (
            <Pressable
              onPress={() => {
                setIsRegistering((value) => !value);
                setErrorMessage('');
                setSuccessMessage('');
                setAuthError('');
              }}
              disabled={loading}
              style={localStyles.toggleAuthBtn}
            >
              <Text style={localStyles.toggleAuthText}>
                {isRegistering ? 'Sudah punya akun? Masuk' : 'Belum punya akun User? Daftar di sini'}
              </Text>
            </Pressable>
          ) : (
            <Text style={localStyles.adminNote}>
              Akun Admin ditetapkan oleh pengelola sistem melalui server Supabase.
            </Text>
          )}
        </View>

        <Text style={localStyles.footer}>
          Sesi masuk disimpan melalui penyimpanan terenkripsi perangkat secara otomatis.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const localStyles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  hero: { borderRadius: 24, padding: 22, marginBottom: 16 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  roleChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleChipText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  heroTitle: { color: COLORS.white, fontSize: 25, fontWeight: '900', marginTop: 10 },
  heroSubtitle: { color: '#E1F0E5', fontSize: 13, lineHeight: 19, marginTop: 7 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  sectionLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.cream,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActiveUser: { backgroundColor: COLORS.green },
  segmentActiveAdmin: { backgroundColor: '#8B571E' },
  segmentText: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  segmentTextActive: { color: COLORS.white, fontWeight: '800' },
  benefitBox: { borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1 },
  benefitUser: { backgroundColor: COLORS.greenLight, borderColor: '#CFE5D6' },
  benefitAdmin: { backgroundColor: COLORS.goldLight, borderColor: '#F3DFBA' },
  benefitTitle: { fontSize: 12, fontWeight: '800', marginBottom: 5 },
  benefitItem: { fontSize: 11.5, lineHeight: 17, marginTop: 2 },
  inputLabel: { color: COLORS.text, fontWeight: '700', fontSize: 13 },
  input: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    marginTop: 6,
    marginBottom: 12,
    fontSize: 14,
  },
  errorBox: { backgroundColor: COLORS.redLight, borderRadius: 10, padding: 11, marginBottom: 12 },
  errorText: { color: COLORS.red, fontSize: 12, lineHeight: 18 },
  successBox: { backgroundColor: COLORS.greenLight, borderRadius: 10, padding: 11, marginBottom: 12 },
  successText: { color: COLORS.greenDark, fontSize: 12, lineHeight: 18 },
  previewBox: {
    backgroundColor: COLORS.goldLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F3DFBA',
  },
  previewText: { color: '#80551F', fontSize: 12, lineHeight: 17 },
  previewBtn: { borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 9 },
  previewBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
  submitBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 2 },
  submitBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  toggleAuthBtn: { paddingVertical: 13, alignItems: 'center' },
  toggleAuthText: { color: COLORS.greenDark, fontWeight: '700', fontSize: 13 },
  adminNote: { color: COLORS.muted, fontSize: 11, textAlign: 'center', lineHeight: 16, marginTop: 12 },
  footer: { color: COLORS.muted, textAlign: 'center', fontSize: 11, lineHeight: 17, marginTop: 14 },
});
