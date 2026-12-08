import {
  PermissionsAndroid,
  Platform,
  Vibration,
  type Permission,
} from 'react-native';

let lastHapticAt = 0;
let androidCanVibrate: boolean | null = null;
let permissionCheckStarted = false;

function ensureAndroidVibratePermission(): void {
  if (Platform.OS !== 'android' || permissionCheckStarted) {
    return;
  }
  permissionCheckStarted = true;
  if (typeof PermissionsAndroid?.check !== 'function') {
    androidCanVibrate = false;
    return;
  }
  PermissionsAndroid.check('android.permission.VIBRATE' as Permission)
    .then(granted => {
      androidCanVibrate = Boolean(granted);
    })
    .catch(() => {
      androidCanVibrate = false;
    });
}

/**
 * Triggers a subtle iOS-like tactile tick with cooldown throttling.
 * Checks Android VIBRATE manifest permission first so older APKs without
 * VIBRATE in their compiled manifest never trigger a native SecurityException.
 */
export function triggerTabHaptic(
  kind: 'selection' | 'impact' = 'selection',
): void {
  if (Platform.OS === 'android') {
    ensureAndroidVibratePermission();
    if (androidCanVibrate !== true) {
      return;
    }
  }

  const now = Date.now();
  if (now - lastHapticAt < 35) {
    return;
  }
  lastHapticAt = now;

  try {
    if (typeof Vibration?.vibrate !== 'function') {
      return;
    }
    const duration =
      Platform.OS === 'ios' ? 6 : kind === 'impact' ? 10 : 7;
    Vibration.vibrate(duration);
  } catch {
    // Gracefully no-op if vibration is unavailable
  }
}
