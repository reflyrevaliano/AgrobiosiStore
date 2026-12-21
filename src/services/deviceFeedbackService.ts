import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Network from 'expo-network';
import type { NetworkDiagnostics } from '@/types/device';

export async function triggerLightHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Abaikan bila perangkat tidak mendukung haptic motor.
  }
}

export async function triggerSuccessHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Abaikan bila perangkat tidak mendukung haptic motor.
  }
}

export async function triggerWarningHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Abaikan bila perangkat tidak mendukung haptic motor.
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
