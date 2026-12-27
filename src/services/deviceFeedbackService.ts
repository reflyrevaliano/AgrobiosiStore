import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as Network from 'expo-network';
import type { NetworkDiagnostics } from '@/types/device';

const HAPTICS_PREF_KEY = '@agrobiostore/haptics_enabled_v1';

let hapticsEnabledCache = true;
let preferenceLoaded = false;

export function isHapticsSupportedPlatform(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

export function getHapticsEnabled(): boolean {
  return hapticsEnabledCache;
}

export async function loadHapticsPreference(): Promise<boolean> {
  if (preferenceLoaded) return hapticsEnabledCache;
  try {
    const raw = await AsyncStorage.getItem(HAPTICS_PREF_KEY);
    if (raw === '0') hapticsEnabledCache = false;
    else if (raw === '1') hapticsEnabledCache = true;
  } catch {
    // Gunakan default true bila pembacaan gagal.
  } finally {
    preferenceLoaded = true;
  }
  return hapticsEnabledCache;
}

export async function setHapticsEnabled(enabled: boolean): Promise<void> {
  hapticsEnabledCache = enabled;
  preferenceLoaded = true;
  try {
    await AsyncStorage.setItem(HAPTICS_PREF_KEY, enabled ? '1' : '0');
  } catch (error) {
    console.warn('Gagal menyimpan preferensi getar taktil:', error);
  }
}

export async function triggerLightHaptic(force = false): Promise<boolean> {
  if (!isHapticsSupportedPlatform()) return false;
  if (!preferenceLoaded) await loadHapticsPreference();
  if (!force && !hapticsEnabledCache) return false;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    return true;
  } catch {
    return false;
  }
}

export async function triggerSuccessHaptic(force = false): Promise<boolean> {
  if (!isHapticsSupportedPlatform()) return false;
  if (!preferenceLoaded) await loadHapticsPreference();
  if (!force && !hapticsEnabledCache) return false;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return true;
  } catch {
    return false;
  }
}

export async function triggerWarningHaptic(force = false): Promise<boolean> {
  if (!isHapticsSupportedPlatform()) return false;
  if (!preferenceLoaded) await loadHapticsPreference();
  if (!force && !hapticsEnabledCache) return false;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    return true;
  } catch {
    return false;
  }
}

export function formatNetworkTypeLabel(type?: Network.NetworkStateType): string {
  switch (type) {
    case Network.NetworkStateType.WIFI:
      return 'Wi-Fi';
    case Network.NetworkStateType.CELLULAR:
      return 'Data Seluler';
    case Network.NetworkStateType.ETHERNET:
      return 'Ethernet';
    case Network.NetworkStateType.BLUETOOTH:
      return 'Bluetooth';
    case Network.NetworkStateType.VPN:
      return 'VPN';
    case Network.NetworkStateType.NONE:
      return 'Tidak Ada Jaringan';
    default:
      return 'Tidak Diketahui';
  }
}

export async function readNetworkDiagnostics(): Promise<NetworkDiagnostics> {
  const state = await Network.getNetworkStateAsync();
  return {
    isConnected: state.isConnected ?? null,
    isInternetReachable: state.isInternetReachable ?? null,
    connectionType: formatNetworkTypeLabel(state.type),
    checkedAt: new Date().toLocaleTimeString('id-ID'),
  };
}
