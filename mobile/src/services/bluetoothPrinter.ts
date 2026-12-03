import {
  NativeModules,
  PermissionsAndroid,
  Platform,
  Share,
} from 'react-native';

export interface BluetoothPrinterDevice {
  name: string;
  address: string;
  bonded: boolean;
}

export interface BluetoothResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

/**
 * Generates standard ESC/POS command payload for 58mm / 80mm thermal printers.
 */
export function buildEscPosPayload(receiptText: string): string {
  const INIT = '\x1B\x40';
  const ALIGN_LEFT = '\x1B\x61\x00';
  const FEED_AND_CUT = '\n\n\n\x1D\x56\x41\x03';
  return `${INIT}${ALIGN_LEFT}${receiptText}${FEED_AND_CUT}`;
}

export async function requestAndroidBluetoothPermissions(): Promise<BluetoothResult> {
  if (Platform.OS !== 'android') {
    return { ok: false, error: 'Bluetooth thermal printing is Android-only.' };
  }

  try {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : 31;
    if (apiLevel >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      const scanGranted =
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
        PermissionsAndroid.RESULTS.GRANTED;
      const connectGranted =
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
        PermissionsAndroid.RESULTS.GRANTED;

      if (!scanGranted || !connectGranted) {
        return {
          ok: false,
          error:
            'Bluetooth Scan & Connect permissions are required to discover thermal printers.',
        };
      }
      return { ok: true };
    }

    const location = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    );
    if (location !== PermissionsAndroid.RESULTS.GRANTED) {
      return {
        ok: false,
        error: 'Location permission is required for Bluetooth scanning on Android < 12.',
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Permission check failed.',
    };
  }
}

function getNativeBluetoothBridge(): {
  getBondedDevices?: () => Promise<BluetoothPrinterDevice[]>;
  connectToDevice?: (address: string) => Promise<boolean>;
  writeToDevice?: (address: string, data: string) => Promise<boolean>;
} | null {
  return (
    NativeModules.RNBluetoothClassic ??
    NativeModules.ThermalPrinterModule ??
    null
  );
}

/**
 * Discovers real bonded Bluetooth printers. Never fabricates fake printers.
 */
export async function scanBluetoothPrinters(): Promise<
  BluetoothResult<BluetoothPrinterDevice[]>
> {
  const perm = await requestAndroidBluetoothPermissions();
  if (!perm.ok) {
    return { ok: false, error: perm.error };
  }

  const bridge = getNativeBluetoothBridge();
  if (!bridge?.getBondedDevices) {
    return {
      ok: false,
      error:
        'Native Bluetooth thermal printer module is not linked in this build yet. Pair your 58mm/80mm printer in Android Bluetooth Settings or use Share / Android Print.',
    };
  }

  try {
    const devices = await bridge.getBondedDevices();
    return { ok: true, data: devices };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to scan paired Bluetooth devices.',
    };
  }
}

export async function connectBluetoothPrinter(
  address: string,
): Promise<BluetoothResult> {
  if (!address.trim()) {
    return { ok: false, error: 'Printer MAC address is required.' };
  }

  const perm = await requestAndroidBluetoothPermissions();
  if (!perm.ok) {
    return perm;
  }

  const bridge = getNativeBluetoothBridge();
  if (!bridge?.connectToDevice) {
    return {
      ok: false,
      error:
        'Cannot connect: Bluetooth native SPP bridge is not installed in this APK. No fake connection established.',
    };
  }

  try {
    const connected = await bridge.connectToDevice(address);
    if (!connected) {
      return {
        ok: false,
        error: 'Printer refused connection. Ensure printer is powered on and paired.',
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Bluetooth connection failed.',
    };
  }
}

export async function printThermalText(
  address: string,
  receiptText: string,
): Promise<BluetoothResult> {
  const bridge = getNativeBluetoothBridge();
  if (!bridge?.writeToDevice || !address.trim()) {
    return {
      ok: false,
      error:
        'No active Bluetooth printer connection. Connect a paired printer first or use Share/Print.',
    };
  }

  try {
    const payload = buildEscPosPayload(receiptText);
    const written = await bridge.writeToDevice(address, payload);
    if (!written) {
      return { ok: false, error: 'Printer did not acknowledge print bytes.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Thermal print failed.',
    };
  }
}

export async function sharePrintableDocument(
  title: string,
  content: string,
): Promise<void> {
  await Share.share({
    title,
    message: content,
  });
}
