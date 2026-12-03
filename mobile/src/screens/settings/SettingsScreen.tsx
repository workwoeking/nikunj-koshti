import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  Bluetooth,
  Cloud,
  Moon,
  Printer,
  RefreshCw,
} from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import {
  getSupabaseConfig,
  isSupabaseConfigured,
  saveSupabaseConfig,
} from '../../services/supabase';
import {
  connectBluetoothPrinter,
  printThermalText,
  scanBluetoothPrinters,
} from '../../services/bluetoothPrinter';

export function SettingsScreen() {
  const { colors, isDark, toggleTheme } = useAppTheme();
  const navigation = useNavigation();
  const {
    settings,
    syncQueue,
    lastSyncAt,
    isSyncing,
    updateSettings,
    syncNow,
    retryFailedSync,
  } = useBusinessStore();

  const [prefix, setPrefix] = useState(settings.invoicePrefix);
  const [nextInv, setNextInv] = useState(String(settings.nextInvoiceNumber));
  const [defaultGst, setDefaultGst] = useState(String(settings.defaultGstRate));
  const [footer, setFooter] = useState(settings.invoiceFooter);
  const [terms, setTerms] = useState(settings.termsAndConditions);
  const [printerName, setPrinterName] = useState(settings.bluetoothPrinterName);
  const [printerMac, setPrinterMac] = useState(settings.bluetoothPrinterAddress);
  const [sbUrl, setSbUrl] = useState('');
  const [sbKey, setSbKey] = useState('');
  const [btStatus, setBtStatus] = useState<string | null>(null);

  useEffect(() => {
    const cfg = getSupabaseConfig();
    setSbUrl(cfg.url);
    setSbKey(cfg.anonKey);
  }, []);

  const pendingCount = syncQueue.filter(q => q.status === 'pending').length;
  const failedCount = syncQueue.filter(q => q.status === 'failed').length;
  const syncedCount = syncQueue.filter(q => q.status === 'synced').length;

  const handleSaveInvoiceSettings = async () => {
    await updateSettings({
      invoicePrefix: prefix.trim() || 'PBP-',
      nextInvoiceNumber: Math.max(1, Number(nextInv) || 1001),
      defaultGstRate: Math.max(0, Number(defaultGst) || 0),
      invoiceFooter: footer.trim(),
      termsAndConditions: terms.trim(),
    });
    Alert.alert('Saved', 'Invoice settings updated.');
  };

  const handleSavePrinter = async () => {
    await updateSettings({
      bluetoothPrinterName: printerName.trim(),
      bluetoothPrinterAddress: printerMac.trim(),
    });
    Alert.alert('Saved', 'Printer configuration saved.');
  };

  const handleScanPrinters = async () => {
    const res = await scanBluetoothPrinters();
    if (!res.ok) {
      setBtStatus(res.error ?? 'Bluetooth scan unavailable.');
      Alert.alert('Bluetooth Printer', res.error ?? 'Scan failed.');
      return;
    }
    const list = res.data ?? [];
    setBtStatus(
      list.length > 0
        ? `Found ${list.length} paired device(s): ${list.map(d => d.name).join(', ')}`
        : 'No paired Bluetooth thermal printers found.',
    );
  };

  const handleConnectPrinter = async () => {
    const res = await connectBluetoothPrinter(printerMac);
    if (!res.ok) {
      setBtStatus(res.error ?? 'Connection failed.');
      Alert.alert('Printer Connection', res.error ?? 'Connection failed.');
      return;
    }
    setBtStatus(`Connected to ${printerName || printerMac}`);
  };

  const handleTestPrint = async () => {
    const res = await printThermalText(
      printerMac,
      'PRINTER BUSINESS PRO\nTEST RECEIPT\nThermal Printing Active\n',
    );
    if (!res.ok) {
      Alert.alert('Test Print', res.error ?? 'Test print failed.');
      return;
    }
    Alert.alert('Success', 'Test receipt sent to Bluetooth printer.');
  };

  const handleSaveSupabase = async () => {
    await saveSupabaseConfig({ url: sbUrl, anonKey: sbKey });
    Alert.alert(
      'Supabase Updated',
      isSupabaseConfigured()
        ? 'Cloud credentials saved. You can now tap Sync Now.'
        : 'Saved. Enter a valid https:// URL and anon key to enable cloud sync.',
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Settings & Integrations"
        subtitle="Theme • Invoices • Thermal Printer • Cloud Sync"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* App Settings */}
        <View
          style={[
            styles.card,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Application Settings
          </Text>
          <View style={styles.switchRow}>
            <View style={styles.rowLeft}>
              <Moon size={18} color={colors.primary} />
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Dark Mode
              </Text>
            </View>
            <Switch value={isDark} onValueChange={toggleTheme} />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>
                Allow Negative Stock
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                Disabled by default to prevent overselling
              </Text>
            </View>
            <Switch
              value={settings.allowNegativeStock}
              onValueChange={val =>
                updateSettings({ allowNegativeStock: val })
              }
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              Notifications (INR ₹ • {settings.dateFormat})
            </Text>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={val =>
                updateSettings({ notificationsEnabled: val })
              }
            />
          </View>
        </View>

        {/* Invoice Settings */}
        <View
          style={[
            styles.card,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Invoice & GST Settings
          </Text>
          <View style={styles.row}>
            <View style={styles.flex}>
              <CustomInput
                label="Invoice Prefix"
                value={prefix}
                onChangeText={setPrefix}
              />
            </View>
            <View style={styles.flex}>
              <CustomInput
                label="Next Number"
                value={nextInv}
                onChangeText={setNextInv}
                keyboardType="numeric"
              />
            </View>
          </View>
          <CustomInput
            label="Default GST Rate (%)"
            value={defaultGst}
            onChangeText={setDefaultGst}
            keyboardType="numeric"
          />
          <CustomInput
            label="Invoice Footer"
            value={footer}
            onChangeText={setFooter}
          />
          <CustomInput
            label="Terms & Conditions"
            multiline
            value={terms}
            onChangeText={setTerms}
          />
          <PrimaryButton
            title="Save Invoice Settings"
            onPress={handleSaveInvoiceSettings}
          />
        </View>

        {/* Bluetooth Thermal Printer */}
        <View
          style={[
            styles.card,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowLeft}>
            <Bluetooth size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              Thermal & A4 Printer Settings
            </Text>
          </View>

          <View style={styles.row}>
            {(['58mm', '80mm', 'a4'] as const).map(size => (
              <TouchableOpacity
                key={size}
                onPress={() => updateSettings({ printerPaperSize: size })}
                style={[
                  styles.paperBtn,
                  {
                    backgroundColor:
                      settings.printerPaperSize === size
                        ? colors.primary
                        : colors.background,
                    borderColor:
                      settings.printerPaperSize === size
                        ? colors.primary
                        : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.paperText,
                    {
                      color:
                        settings.printerPaperSize === size
                          ? colors.textInverse
                          : colors.textPrimary,
                    },
                  ]}
                >
                  {size.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <CustomInput
            label="Bluetooth Printer Name"
            value={printerName}
            onChangeText={setPrinterName}
            placeholder="RPP02N / TVSE RP-3160"
          />
          <CustomInput
            label="Printer MAC Address"
            value={printerMac}
            onChangeText={setPrinterMac}
            placeholder="00:11:22:33:44:55"
          />

          {btStatus ? (
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              Status: {btStatus}
            </Text>
          ) : null}

          <View style={styles.row}>
            <View style={styles.flex}>
              <SecondaryButton title="Scan Printers" onPress={handleScanPrinters} />
            </View>
            <View style={styles.flex}>
              <SecondaryButton title="Connect" onPress={handleConnectPrinter} />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <PrimaryButton title="Save Printer" onPress={handleSavePrinter} />
            </View>
            <View style={styles.flex}>
              <SecondaryButton
                title="Test Print"
                leftIcon={<Printer size={16} color={colors.primary} />}
                onPress={handleTestPrint}
              />
            </View>
          </View>
        </View>

        {/* Supabase Cloud & Offline Sync */}
        <View
          style={[
            styles.card,
            shadows.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowLeft}>
            <Cloud size={18} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              Supabase Cloud & Offline Sync
            </Text>
          </View>

          <View style={styles.badgeRow}>
            <StatusBadge label={`Pending: ${pendingCount}`} variant="warning" />
            <StatusBadge label={`Synced: ${syncedCount}`} variant="success" />
            <StatusBadge
              label={`Failed: ${failedCount}`}
              variant={failedCount > 0 ? 'danger' : 'neutral'}
            />
          </View>

          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            Last Sync: {lastSyncAt ? lastSyncAt.replace('T', ' ').slice(0, 19) : 'Offline Local Mode'}
          </Text>

          <CustomInput
            label="Supabase Project URL"
            value={sbUrl}
            onChangeText={setSbUrl}
            autoCapitalize="none"
            placeholder="https://your-project.supabase.co"
          />
          <CustomInput
            label="Supabase Anon Key (Public Only)"
            value={sbKey}
            onChangeText={setSbKey}
            autoCapitalize="none"
            placeholder="eyJhbGciOiJIUzI1NiIs..."
          />

          <PrimaryButton
            title="Save Cloud Config"
            onPress={handleSaveSupabase}
          />
          <View style={styles.row}>
            <View style={styles.flex}>
              <SecondaryButton
                title="Sync Now"
                loading={isSyncing}
                leftIcon={<RefreshCw size={16} color={colors.primary} />}
                onPress={async () => {
                  const res = await syncNow();
                  Alert.alert(
                    'Sync Status',
                    res.offline
                      ? 'Supabase URL/Key not configured yet. All records remain safely persisted offline.'
                      : `Synced: ${res.synced}, Failed: ${res.failed}`,
                  );
                }}
              />
            </View>
            <View style={styles.flex}>
              <SecondaryButton
                title="Retry Failed"
                onPress={() => retryFailedSync()}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  cardTitle: { ...typography.h3 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { ...typography.bodyMedium },
  meta: { ...typography.caption },
  row: { flexDirection: 'row', gap: spacing.md },
  paperBtn: { flex: 1, paddingVertical: spacing.sm + 2, borderRadius: radius.md, borderWidth: 1, alignItems: 'center' },
  paperText: { ...typography.caption, fontWeight: '700' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
