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
import { CreditCard, Plus, Share2 } from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useBusinessStore } from '../../store/useBusinessStore';
import type { PaymentMode } from '../../types/models';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { sharePrintableDocument } from '../../services/bluetoothPrinter';

export function PaymentsScreen() {
  const { colors } = useAppTheme();
  const navigation = useNavigation();
  const { payments, customers, suppliers, recordPayment } = useBusinessStore();

  const [open, setOpen] = useState(false);
  const [partyType, setPartyType] = useState<'customer' | 'supplier'>('customer');
  const [partyId, setPartyId] = useState<string | undefined>();
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('upi');
  const [note, setNote] = useState('');

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const p of payments) {
      if (p.direction === 'in') {
        totalIn += p.amount;
      } else {
        totalOut += p.amount;
      }
    }
    return { totalIn, totalOut };
  }, [payments]);

  const handleSave = async () => {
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
    setOpen(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Payments & Receipts"
        subtitle={`In: ${formatINR(summary.totalIn)} • Out: ${formatINR(summary.totalOut)}`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Record</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.listContent}>
        {payments.length === 0 ? (
          <EmptyState
            title="No Payments Recorded"
            description="Collect customer dues or record supplier payouts via Cash, UPI, or Bank Transfer."
            icon={<CreditCard size={26} color={colors.primary} />}
            actionLabel="Record Payment"
            onAction={() => setOpen(true)}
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
                    {p.referenceNumber} • {formatDisplayDate(p.paymentDate)} • {p.paymentMode.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <Text
                    style={[
                      styles.amount,
                      { color: p.direction === 'in' ? colors.success : colors.danger },
                    ]}
                  >
                    {p.direction === 'in' ? '+' : '-'}{formatINR(p.amount)}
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
                <Text style={[styles.shareText, { color: colors.primary }]}>Share Receipt</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      <CustomModal
        visible={open}
        onClose={() => setOpen(false)}
        title="Record Payment"
        footer={<PrimaryButton title="Save Payment Entry" onPress={handleSave} />}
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
                  backgroundColor: partyType === t ? colors.primary : colors.background,
                  borderColor: partyType === t ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: partyType === t ? colors.textInverse : colors.textPrimary }]}>
                {t === 'customer' ? 'Customer In (+)' : 'Supplier Out (-)'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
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
                  backgroundColor: partyId === p.id ? colors.primarySoft : colors.background,
                  borderColor: partyId === p.id ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.primary }]}>{p.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <CustomInput label="Party Name" required value={partyName} onChangeText={setPartyName} />
        <CustomInput label="Amount (₹)" required value={amount} onChangeText={setAmount} keyboardType="numeric" />

        <View style={styles.chipRow}>
          {(['cash', 'upi', 'bank_transfer'] as PaymentMode[]).map(m => (
            <TouchableOpacity
              key={m}
              onPress={() => setMode(m)}
              style={[
                styles.chip,
                {
                  backgroundColor: mode === m ? colors.primary : colors.background,
                  borderColor: mode === m ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: mode === m ? colors.textInverse : colors.textPrimary }]}>
                {m.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <CustomInput label="Reference / UTR Note" value={note} onChangeText={setNote} placeholder="UPI Ref / Bank Txn ID" />
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  addBtnText: { ...typography.caption, color: '#FFFFFF', fontWeight: '700' },
  listContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.subtitle },
  meta: { ...typography.caption },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  amount: { ...typography.h3, fontWeight: '700' },
  shareLink: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  shareText: { ...typography.caption, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.sm },
  toggleBtn: { flex: 1, paddingVertical: spacing.sm + 2, borderRadius: radius.md, borderWidth: 1, alignItems: 'center' },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radius.pill, borderWidth: 1 },
  chipText: { ...typography.micro },
});
