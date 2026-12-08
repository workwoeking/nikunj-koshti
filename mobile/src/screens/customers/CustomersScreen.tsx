import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import { Archive, Plus, Users } from 'lucide-react-native';
import {
  CustomerCard,
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import type { Customer } from '../../types/models';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';
import type { AppStackParamList } from '../../navigation/types';

export function CustomersScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<AppStackParamList, 'Customers'>>();
  const {
    customers,
    sales,
    repairs,
    payments,
    addCustomer,
    archiveCustomer,
    recordPayment,
  } = useBusinessStore();

  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Form
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [notes, setNotes] = useState('');
  const [payAmount, setPayAmount] = useState('');

  useEffect(() => {
    if (route.params?.openAdd) {
      setAddOpen(true);
    }
  }, [route.params?.openAdd]);

  const activeCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter(c => {
      if (c.isArchived) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        c.name.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        c.businessName.toLowerCase().includes(q)
      );
    });
  }, [customers, query]);

  const selected: Customer | null = useMemo(
    () => customers.find(c => c.id === selectedId) ?? null,
    [customers, selectedId],
  );

  const ledger = useMemo(() => {
    if (!selected) {
      return { sales: [], repairs: [], payments: [], totalPurchases: 0, totalPaid: 0 };
    }
    const custSales = sales.filter(s => s.customerId === selected.id);
    const custRepairs = repairs.filter(r => r.customerId === selected.id);
    const custPayments = payments.filter(
      p => p.partyType === 'customer' && p.partyId === selected.id,
    );
    return {
      sales: custSales,
      repairs: custRepairs,
      payments: custPayments,
      totalPurchases: custSales.reduce((s, i) => s + i.grandTotal, 0),
      totalPaid: custPayments.reduce((s, p) => s + p.amount, 0),
    };
  }, [selected, sales, repairs, payments]);

  const handleSaveCustomer = async () => {
    if (!name.trim() || !mobile.trim()) {
      Alert.alert('Required', 'Customer name and mobile are required.');
      return;
    }
    await addCustomer({
      name: name.trim(),
      mobile: mobile.trim(),
      email: email.trim(),
      address: address.trim(),
      gstin: gstin.trim().toUpperCase(),
      businessName: businessName.trim(),
      openingBalance: Number(openingBalance) || 0,
      notes: notes.trim(),
    });
    setName('');
    setMobile('');
    setEmail('');
    setAddress('');
    setGstin('');
    setBusinessName('');
    setOpeningBalance('0');
    setNotes('');
    setAddOpen(false);
  };

  const handleCollectPayment = async () => {
    if (!selected) {
      return;
    }
    const amt = Number(payAmount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Enter a valid payment amount.');
      return;
    }
    await recordPayment({
      partyType: 'customer',
      partyId: selected.id,
      partyName: selected.name,
      amount: amt,
      paymentMode: 'upi',
      referenceNote: 'Customer ledger payment',
    });
    setPayAmount('');
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Customers"
        subtitle={`${activeCustomers.length} active customer(s)`}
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
          placeholder="Search customer name, mobile, business..."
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
        {activeCustomers.length === 0 ? (
          <EmptyState
            title="No Customers Yet"
            description="Add retail and B2B printer customers to track invoices, repairs, payments, and ledgers."
            icon={<Users size={26} color={colors.primary} />}
            actionLabel="Add Customer"
            onAction={() => setAddOpen(true)}
          />
        ) : (
          activeCustomers.map(c => (
            <CustomerCard
              key={c.id}
              customer={c}
              onPress={() => setSelectedId(c.id)}
            />
          ))
        )}
      </ScrollView>

      <CustomModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Customer"
        footer={<PrimaryButton title="Save Customer" onPress={handleSaveCustomer} />}
      >
        <CustomInput label="Customer Name" required value={name} onChangeText={setName} placeholder="Rahul Deshmukh" />
        <CustomInput label="Mobile Number" required value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="9876543210" />
        <CustomInput label="Business Name" value={businessName} onChangeText={setBusinessName} placeholder="Deshmukh Print Studio" />
        <CustomInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <CustomInput label="Address" multiline value={address} onChangeText={setAddress} />
        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput label="GSTIN" value={gstin} onChangeText={setGstin} autoCapitalize="characters" />
          </View>
          <View style={styles.flex}>
            <CustomInput label="Opening Balance (₹)" value={openingBalance} onChangeText={setOpeningBalance} keyboardType="numeric" />
          </View>
        </View>
        <CustomInput label="Notes" value={notes} onChangeText={setNotes} />
      </CustomModal>

      <CustomModal
        visible={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.name ?? 'Customer'}
        subtitle={selected ? `${selected.mobile} ${selected.businessName ? `• ${selected.businessName}` : ''}` : undefined}
      >
        {selected ? (
          <View style={styles.detailWrap}>
            <View style={[styles.summaryBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                Total Purchases: {formatINR(ledger.totalPurchases)} • Total Paid: {formatINR(ledger.totalPaid)}
              </Text>
              <Text style={[styles.dueTitle, { color: selected.currentBalance > 0 ? colors.danger : colors.success }]}>
                Outstanding Balance: {formatINR(selected.currentBalance)}
              </Text>
            </View>

            <View style={styles.row}>
              <View style={styles.flex}>
                <CustomInput
                  label="Collect Payment (₹)"
                  value={payAmount}
                  onChangeText={setPayAmount}
                  keyboardType="numeric"
                  placeholder={String(selected.currentBalance || 0)}
                />
              </View>
              <View style={styles.alignEnd}>
                <PrimaryButton title="Receive" onPress={handleCollectPayment} fullWidth={false} />
              </View>
            </View>

            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Invoices ({ledger.sales.length}) • Repairs ({ledger.repairs.length}) • Payments ({ledger.payments.length})
            </Text>

            {ledger.payments.slice(0, 8).map(p => (
              <View key={p.id} style={[styles.ledgerRow, { borderBottomColor: colors.borderSubtle }]}>
                <View style={styles.flex}>
                  <Text style={[styles.meta, { color: colors.textPrimary }]}>{p.referenceNumber} ({p.paymentMode.toUpperCase()})</Text>
                  <Text style={[styles.metaSmall, { color: colors.textMuted }]}>{formatDisplayDate(p.paymentDate)}</Text>
                </View>
                <Text style={[styles.meta, { color: colors.success }]}>+{formatINR(p.amount)}</Text>
              </View>
            ))}

            <SecondaryButton
              title="Archive Customer"
              tone="danger"
              leftIcon={<Archive size={16} color={colors.danger} />}
              onPress={async () => {
                await archiveCustomer(selected.id);
                setSelectedId(null);
              }}
            />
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
  row: { flexDirection: 'row', gap: spacing.md },
  alignEnd: { justifyContent: 'flex-end' },
  detailWrap: { gap: spacing.md },
  summaryBox: { borderRadius: radius.md, borderWidth: 1, padding: spacing.md, gap: 4 },
  dueTitle: { ...typography.h3, fontWeight: '700' },
  sectionLabel: { ...typography.caption, fontWeight: '700' },
  ledgerRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1 },
  meta: { ...typography.caption, fontWeight: '600' },
  metaSmall: { ...typography.micro },
});
