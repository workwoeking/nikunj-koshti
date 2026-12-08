import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Plus, Truck } from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  SearchBar,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import type { Supplier } from '../../types/models';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';

export function SuppliersScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const { suppliers, purchases, payments, addSupplier, recordPayment } =
    useBusinessStore();

  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [payAmt, setPayAmt] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suppliers.filter(s =>
      !q
        ? true
        : s.name.toLowerCase().includes(q) ||
          s.mobile.includes(q) ||
          s.gstin.toLowerCase().includes(q),
    );
  }, [suppliers, query]);

  const selected: Supplier | null = useMemo(
    () => suppliers.find(s => s.id === selectedId) ?? null,
    [suppliers, selectedId],
  );

  const handleSave = async () => {
    if (!name.trim() || !mobile.trim()) {
      Alert.alert('Required', 'Supplier name and mobile number are required.');
      return;
    }
    await addSupplier({
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      mobile: mobile.trim(),
      email: email.trim(),
      address: address.trim(),
      gstin: gstin.trim().toUpperCase(),
      openingBalance: Number(openingBalance) || 0,
      notes: '',
    });
    setName('');
    setContactPerson('');
    setMobile('');
    setEmail('');
    setAddress('');
    setGstin('');
    setOpeningBalance('0');
    setAddOpen(false);
  };

  const handlePaySupplier = async () => {
    if (!selected) {
      return;
    }
    const amt = Number(payAmt);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Enter valid payout amount.');
      return;
    }
    await recordPayment({
      partyType: 'supplier',
      partyId: selected.id,
      partyName: selected.name,
      amount: amt,
      paymentMode: 'bank_transfer',
      referenceNote: `Supplier payout to ${selected.name}`,
    });
    setPayAmt('');
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Suppliers"
        subtitle={`${suppliers.length} vendor(s)`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setAddOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />

      <View
        style={[
          styles.controls,
          layout.containerStyle,
          { paddingHorizontal: layout.horizontalPadding },
        ]}
      >
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search supplier name, mobile, GSTIN..."
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.listContent,
          layout.containerStyle,
          {
            paddingHorizontal: layout.horizontalPadding,
            paddingBottom: layout.stackBottomPadding,
          },
        ]}
      >
        {filtered.length === 0 ? (
          <EmptyState
            title="No Suppliers Added"
            description="Add printer distributors, toner wholesalers, and spare-part vendors to manage purchases and payables."
            icon={<Truck size={26} color={colors.primary} />}
            actionLabel="Add Supplier"
            onAction={() => setAddOpen(true)}
          />
        ) : (
          filtered.map(s => (
            <TouchableOpacity
              key={s.id}
              onPress={() => setSelectedId(s.id)}
              activeOpacity={0.85}
              style={[
                styles.card,
                shadows.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>{s.name}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {s.contactPerson ? `${s.contactPerson} • ` : ''}{s.mobile}
                  </Text>
                  {s.gstin ? (
                    <Text style={[styles.metaSmall, { color: colors.textMuted }]}>GSTIN: {s.gstin}</Text>
                  ) : null}
                </View>
                <View style={styles.rightCol}>
                  <Text style={[styles.amount, { color: s.currentBalance > 0 ? colors.danger : colors.success }]}>
                    {formatINR(s.currentBalance)}
                  </Text>
                  <StatusBadge
                    label={s.currentBalance > 0 ? 'Payable' : 'Clear'}
                    variant={s.currentBalance > 0 ? 'warning' : 'success'}
                  />
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <CustomModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Supplier"
        footer={<PrimaryButton title="Save Supplier" onPress={handleSave} />}
      >
        <CustomInput label="Supplier / Distributor Name" required value={name} onChangeText={setName} placeholder="Metro Imaging Distributors" />
        <CustomInput label="Contact Person" value={contactPerson} onChangeText={setContactPerson} />
        <CustomInput label="Mobile Number" required value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
        <CustomInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <CustomInput label="GSTIN" value={gstin} onChangeText={setGstin} autoCapitalize="characters" />
        <CustomInput label="Address" multiline value={address} onChangeText={setAddress} />
        <CustomInput label="Opening Payable Balance (₹)" value={openingBalance} onChangeText={setOpeningBalance} keyboardType="numeric" />
      </CustomModal>

      <CustomModal
        visible={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.name ?? 'Supplier Ledger'}
        subtitle={selected ? `Payable: ${formatINR(selected.currentBalance)}` : undefined}
      >
        {selected ? (
          <View style={styles.detailWrap}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <CustomInput
                  label="Record Supplier Payment (₹)"
                  value={payAmt}
                  onChangeText={setPayAmt}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.alignEnd}>
                <PrimaryButton title="Pay" onPress={handlePaySupplier} fullWidth={false} />
              </View>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Purchases ({purchases.filter(p => p.supplierId === selected.id).length}) • Payouts ({payments.filter(p => p.partyType === 'supplier' && p.partyId === selected.id).length})
            </Text>
            {purchases
              .filter(p => p.supplierId === selected.id)
              .map(p => (
                <View key={p.id} style={[styles.ledgerRow, { borderBottomColor: colors.borderSubtle }]}>
                  <View style={styles.flex}>
                    <Text style={[styles.meta, { color: colors.textPrimary }]}>{p.purchaseInvoiceNumber}</Text>
                    <Text style={[styles.metaSmall, { color: colors.textMuted }]}>{formatDisplayDate(p.purchaseDate)}</Text>
                  </View>
                  <Text style={[styles.meta, { color: colors.primary }]}>{formatINR(p.totalAmount)}</Text>
                </View>
              ))}
          </View>
        ) : null}
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  addBtnText: { ...typography.caption, color: '#FFFFFF', fontWeight: '700' },
  controls: { paddingTop: spacing.md },
  listContent: { paddingTop: spacing.lg, gap: spacing.md },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { ...typography.subtitle },
  meta: { ...typography.caption, fontWeight: '600' },
  metaSmall: { ...typography.micro },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  amount: { ...typography.subtitle, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.md },
  alignEnd: { justifyContent: 'flex-end' },
  detailWrap: { gap: spacing.md },
  sectionLabel: { ...typography.caption, fontWeight: '700' },
  ledgerRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1 },
});
