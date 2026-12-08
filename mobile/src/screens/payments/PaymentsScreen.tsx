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
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Phone,
  Plus,
  Share2,
} from 'lucide-react-native';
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
import type { PaymentMode } from '../../types/models';
import {
  computePendingPaymentsOverview,
  type CustomerPendingSummary,
  type PendingBillRef,
} from '../../utils/pendingPayments';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';
import { sharePrintableDocument } from '../../services/bluetoothPrinter';

export function PaymentsScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const {
    payments,
    customers,
    suppliers,
    sales,
    repairs,
    recordPayment,
  } = useBusinessStore();

  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [query, setQuery] = useState('');

  // Collect Due Modal state
  const [collectTarget, setCollectTarget] = useState<{
    customer: CustomerPendingSummary;
    bill?: PendingBillRef;
  } | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMode, setCollectMode] = useState<PaymentMode>('upi');
  const [collectNote, setCollectNote] = useState('');

  // Manual Payment Modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [partyType, setPartyType] = useState<'customer' | 'supplier'>(
    'customer',
  );
  const [partyId, setPartyId] = useState<string | undefined>();
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('upi');
  const [note, setNote] = useState('');

  const pendingOverview = useMemo(
    () => computePendingPaymentsOverview({ customers, sales, repairs }),
    [customers, sales, repairs],
  );

  const filteredPendingCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return pendingOverview.customers;
    }
    return pendingOverview.customers.filter(
      c =>
        c.customerName.toLowerCase().includes(q) ||
        c.customerMobile.includes(q),
    );
  }, [pendingOverview.customers, query]);

  const openCollectModal = (
    customer: CustomerPendingSummary,
    bill?: PendingBillRef,
  ) => {
    const targetBill = bill ?? customer.items[0];
    setCollectTarget({ customer, bill: targetBill });
    setCollectAmt(
      String(targetBill ? targetBill.dueAmount : customer.totalDue),
    );
    setCollectMode('upi');
    setCollectNote(
      targetBill ? `Payment for ${targetBill.refNumber}` : 'Pending balance payment',
    );
  };

  const handleConfirmCollect = async () => {
    if (!collectTarget) {
      return;
    }
    const num = Number(collectAmt);
    if (!num || num <= 0) {
      Alert.alert('Invalid Amount', 'Enter a valid amount to collect.');
      return;
    }

    const { customer, bill } = collectTarget;
    await recordPayment({
      partyType: 'customer',
      partyId: customer.customerId,
      partyName: customer.customerName,
      saleId: bill?.kind === 'sale' ? bill.id : undefined,
      repairJobId: bill?.kind === 'repair' ? bill.id : undefined,
      amount: num,
      paymentMode: collectMode,
      referenceNote: collectNote,
    });

    setCollectTarget(null);
    setCollectAmt('');
    setCollectNote('');
  };

  const handleManualSave = async () => {
    const num = Number(amount);
    if (!partyName.trim() || !num || num <= 0) {
      Alert.alert('Required', 'Enter party name and valid payment amount.');
      return;
    }
    await recordPayment({
      partyType,
      partyId,
      partyName,
      amount: num,
      paymentMode: mode,
      referenceNote: note,
    });
    setPartyId(undefined);
    setPartyName('');
    setAmount('');
    setNote('');
    setManualOpen(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Payments"
        subtitle={`${pendingOverview.customersWithDueCount} customer(s) due • ${formatINR(pendingOverview.totalPendingAmount)}`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setManualOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color={colors.textInverse} />
            <Text style={[styles.addBtnText, { color: colors.textInverse }]}>
              Entry
            </Text>
          </TouchableOpacity>
        }
      />

      <View
        style={[
          styles.topControls,
          layout.containerStyle,
          { paddingHorizontal: layout.horizontalPadding },
        ]}
      >
        {/* Pending Summary Alert Card */}
        <View
          style={[
            styles.alertBanner,
            {
              backgroundColor:
                pendingOverview.customersWithDueCount > 0
                  ? colors.dangerSoft
                  : colors.successSoft,
              borderColor:
                pendingOverview.customersWithDueCount > 0
                  ? colors.danger
                  : colors.success,
            },
          ]}
        >
          {pendingOverview.customersWithDueCount > 0 ? (
            <AlertTriangle size={22} color={colors.danger} />
          ) : (
            <CheckCircle2 size={22} color={colors.success} />
          )}
          <View style={styles.flex}>
            <Text
              style={[
                styles.alertTitle,
                {
                  color:
                    pendingOverview.customersWithDueCount > 0
                      ? colors.danger
                      : colors.success,
                },
              ]}
            >
              {pendingOverview.customersWithDueCount > 0
                ? `${pendingOverview.customersWithDueCount} Customer(s) Payment Pending`
                : 'No Pending Customer Dues'}
            </Text>
            <Text style={[styles.alertSub, { color: colors.textPrimary }]}>
              Total Baki Amount:{' '}
              {formatINR(pendingOverview.totalPendingAmount)}
            </Text>
          </View>
        </View>

        {/* Segmented Switch: Pending List vs History */}
        <View
          style={[
            styles.segmentWrap,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => setActiveTab('pending')}
            style={[
              styles.segmentBtn,
              activeTab === 'pending' && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={[
                styles.segmentText,
                {
                  color:
                    activeTab === 'pending'
                      ? colors.textInverse
                      : colors.textSecondary,
                },
              ]}
            >
              Pending List ({pendingOverview.customersWithDueCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('history')}
            style={[
              styles.segmentBtn,
              activeTab === 'history' && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={[
                styles.segmentText,
                {
                  color:
                    activeTab === 'history'
                      ? colors.textInverse
                      : colors.textSecondary,
                },
              ]}
            >
              Payment History ({payments.length})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'pending' ? (
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search pending customer or mobile..."
          />
        ) : null}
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
        {activeTab === 'pending' ? (
          filteredPendingCustomers.length === 0 ? (
            <EmptyState
              title="Zero Pending Payments!"
              description="Sabhi customers ka payment clear hai. Jab kisi bill ya repair mein baki rahega to woh customer yahan dikhega."
              icon={<CheckCircle2 size={26} color={colors.success} />}
            />
          ) : (
            filteredPendingCustomers.map(cust => (
              <View
                key={cust.key}
                style={[
                  styles.card,
                  shadows.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex}>
                    <Text
                      style={[styles.title, { color: colors.textPrimary }]}
                    >
                      {cust.customerName}
                    </Text>
                    {cust.customerMobile ? (
                      <View style={styles.phoneRow}>
                        <Phone size={12} color={colors.textSecondary} />
                        <Text
                          style={[
                            styles.meta,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {cust.customerMobile}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.rightCol}>
                    <Text
                      style={[styles.dueTotal, { color: colors.danger }]}
                    >
                      {formatINR(cust.totalDue)}
                    </Text>
                    <StatusBadge
                      label={`${cust.items.length} Pending`}
                      variant="danger"
                    />
                  </View>
                </View>

                <View
                  style={[
                    styles.divider,
                    { backgroundColor: colors.borderSubtle },
                  ]}
                />

                {cust.items.map(bill => (
                  <View key={`${bill.kind}-${bill.id}`} style={styles.billRow}>
                    <View style={styles.flex}>
                      <Text
                        style={[
                          styles.billTitle,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {bill.title}
                      </Text>
                      <Text
                        style={[styles.meta, { color: colors.textMuted }]}
                      >
                        {formatDisplayDate(bill.date)} • Baki:{' '}
                        {formatINR(bill.dueAmount)}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => openCollectModal(cust, bill)}
                      style={[
                        styles.collectBtn,
                        { backgroundColor: colors.success },
                      ]}
                    >
                      <Text
                        style={[
                          styles.collectBtnText,
                          { color: colors.textInverse },
                        ]}
                      >
                        Collect
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ))
          )
        ) : payments.length === 0 ? (
          <EmptyState
            title="No Payment History"
            description="Collected customer receipts and supplier payouts will appear here."
            icon={<CreditCard size={26} color={colors.primary} />}
          />
        ) : (
          payments.map(p => (
            <View
              key={p.id}
              style={[
                styles.card,
                shadows.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    {p.partyName}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {p.referenceNumber} • {formatDisplayDate(p.paymentDate)} •{' '}
                    {p.paymentMode.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <Text
                    style={[
                      styles.dueTotal,
                      {
                        color:
                          p.direction === 'in' ? colors.success : colors.danger,
                      },
                    ]}
                  >
                    {p.direction === 'in' ? '+' : '-'}
                    {formatINR(p.amount)}
                  </Text>
                  <StatusBadge
                    label={p.direction === 'in' ? 'Received' : 'Paid Out'}
                    variant={p.direction === 'in' ? 'success' : 'warning'}
                  />
                </View>
              </View>
              <TouchableOpacity
                onPress={() =>
                  sharePrintableDocument(
                    `Payment Receipt ${p.referenceNumber}`,
                    `Receipt: ${p.referenceNumber}\nParty: ${p.partyName}\nAmount: ${formatINR(p.amount)}\nMode: ${p.paymentMode.toUpperCase()}\nDate: ${formatDisplayDate(p.paymentDate)}\nNote: ${p.referenceNote}`,
                  )
                }
                style={styles.shareLink}
              >
                <Share2 size={14} color={colors.primary} />
                <Text style={[styles.shareText, { color: colors.primary }]}>
                  Share Receipt
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Quick Collect Pending Payment Modal */}
      <CustomModal
        visible={Boolean(collectTarget)}
        onClose={() => setCollectTarget(null)}
        title={`Collect from ${collectTarget?.customer.customerName ?? ''}`}
        subtitle={collectTarget?.bill?.title}
        footer={
          <PrimaryButton
            title="Confirm Payment Received"
            variant="success"
            onPress={handleConfirmCollect}
          />
        }
      >
        <CustomInput
          label="Amount Received (₹)"
          required
          value={collectAmt}
          onChangeText={setCollectAmt}
          keyboardType="numeric"
        />

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Payment Mode
        </Text>
        <View style={styles.chipRow}>
          {(
            [
              { key: 'cash', label: 'Cash' },
              { key: 'upi', label: 'UPI' },
              { key: 'bank_transfer', label: 'Bank Transfer' },
            ] as const
          ).map(m => (
            <TouchableOpacity
              key={m.key}
              onPress={() => setCollectMode(m.key)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    collectMode === m.key ? colors.primary : colors.background,
                  borderColor:
                    collectMode === m.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.chipText,
                  {
                    color:
                      collectMode === m.key
                        ? colors.textInverse
                        : colors.textPrimary,
                  },
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <CustomInput
          label="Note / Reference"
          value={collectNote}
          onChangeText={setCollectNote}
          placeholder="UPI Ref / Cash received"
        />
      </CustomModal>

      {/* Manual Payment Entry Modal */}
      <CustomModal
        visible={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Record Payment Entry"
        footer={
          <PrimaryButton
            title="Save Payment Entry"
            onPress={handleManualSave}
          />
        }
      >
        <View style={styles.row}>
          {(['customer', 'supplier'] as const).map(t => (
            <TouchableOpacity
              key={t}
              onPress={() => {
                setPartyType(t);
                setPartyId(undefined);
                setPartyName('');
              }}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor:
                    partyType === t ? colors.primary : colors.background,
                  borderColor:
                    partyType === t ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color:
                      partyType === t ? colors.textInverse : colors.textPrimary,
                  },
                ]}
              >
                {t === 'customer' ? 'Customer In (+)' : 'Supplier Out (-)'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(partyType === 'customer' ? customers : suppliers).map(p => (
            <TouchableOpacity
              key={p.id}
              onPress={() => {
                setPartyId(p.id);
                setPartyName(p.name);
              }}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    partyId === p.id ? colors.primarySoft : colors.background,
                  borderColor: partyId === p.id ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.primary }]}>
                {p.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <CustomInput
          label="Party Name"
          required
          value={partyName}
          onChangeText={setPartyName}
        />
        <CustomInput
          label="Amount (₹)"
          required
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
        />

        <View style={styles.chipRow}>
          {(
            [
              { key: 'cash', label: 'Cash' },
              { key: 'upi', label: 'UPI' },
              { key: 'bank_transfer', label: 'Bank Transfer' },
            ] as const
          ).map(m => (
            <TouchableOpacity
              key={m.key}
              onPress={() => setMode(m.key)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    mode === m.key ? colors.primary : colors.background,
                  borderColor: mode === m.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.chipText,
                  {
                    color:
                      mode === m.key ? colors.textInverse : colors.textPrimary,
                  },
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <CustomInput
          label="Reference / UTR Note"
          value={note}
          onChangeText={setNote}
          placeholder="UPI Ref / Bank Txn ID"
        />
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
  addBtnText: { ...typography.caption, fontWeight: '700' },
  topControls: {
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
  },
  alertTitle: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  alertSub: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: 2,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    borderWidth: 1,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  segmentText: {
    ...typography.caption,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { ...typography.subtitle, fontWeight: '700' },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  meta: { ...typography.caption },
  rightCol: { alignItems: 'flex-end', gap: 4, flexShrink: 0 },
  dueTotal: { ...typography.h3, fontWeight: '800' },
  divider: { height: 1 },
  billRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  billTitle: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  collectBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  collectBtnText: {
    ...typography.caption,
    fontWeight: '700',
  },
  shareLink: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  shareText: { ...typography.caption, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.sm },
  label: { ...typography.caption, fontWeight: '700' },
  toggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: { ...typography.micro },
});
