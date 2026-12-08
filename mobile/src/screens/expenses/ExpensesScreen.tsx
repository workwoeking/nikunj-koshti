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
import { Plus, Receipt } from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  PrimaryButton,
  StatusBadge,
} from '../../components/ui';
import { BarChartCard } from '../../components/charts/BarChartCard';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import {
  EXPENSE_CATEGORIES,
  useBusinessStore,
} from '../../store/useBusinessStore';
import type { ExpenseCategory } from '../../types/models';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';

export function ExpensesScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const { expenses, addExpense } = useBusinessStore();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('shop_rent');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'bank_transfer'>('upi');
  const [description, setDescription] = useState('');

  const totalExpense = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses],
  );

  const chartData = useMemo(
    () =>
      EXPENSE_CATEGORIES.map(c => ({
        label: c.label.split(' ')[0],
        value: expenses
          .filter(e => e.category === c.key)
          .reduce((sum, e) => sum + e.amount, 0),
        color: colors.warning,
      })).filter(d => d.value > 0),
    [expenses, colors.warning],
  );

  const handleSave = async () => {
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) {
      Alert.alert('Required', 'Expense title and positive amount are required.');
      return;
    }
    await addExpense({
      title,
      category,
      amount: num,
      paymentMode,
      description,
    });
    setTitle('');
    setAmount('');
    setDescription('');
    setOpen(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Expenses"
        subtitle={`Total: ${formatINR(totalExpense)}`}
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />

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
        <BarChartCard
          title="Expense Breakdown"
          subtitle="Category-wise operating costs"
          data={chartData}
          emptyMessage="Add shop expenses to visualize monthly cost breakdown."
        />

        {expenses.length === 0 ? (
          <EmptyState
            title="No Expenses Logged"
            description="Track shop rent, electricity, technician salary, transport, and repair tools for accurate Profit & Loss."
            icon={<Receipt size={26} color={colors.warning} />}
            actionLabel="Add Expense"
            onAction={() => setOpen(true)}
          />
        ) : (
          expenses.map(exp => (
            <View
              key={exp.id}
              style={[
                styles.card,
                shadows.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    {exp.title}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {formatDisplayDate(exp.expenseDate)} • {exp.paymentMode.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <Text style={[styles.amount, { color: colors.danger }]}>
                    {formatINR(exp.amount)}
                  </Text>
                  <StatusBadge
                    label={
                      EXPENSE_CATEGORIES.find(c => c.key === exp.category)
                        ?.label ?? exp.category
                    }
                    variant="warning"
                  />
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <CustomModal
        visible={open}
        onClose={() => setOpen(false)}
        title="Add Business Expense"
        footer={<PrimaryButton title="Save Expense" onPress={handleSave} />}
      >
        <CustomInput label="Expense Title" required value={title} onChangeText={setTitle} placeholder="March Shop Electricity Bill" />
        <Text style={[styles.label, { color: colors.textPrimary }]}>Category</Text>
        <View style={styles.chipWrap}>
          {EXPENSE_CATEGORIES.map(c => (
            <TouchableOpacity
              key={c.key}
              onPress={() => setCategory(c.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: category === c.key ? colors.primary : colors.background,
                  borderColor: category === c.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text numberOfLines={1} style={[styles.chipText, { color: category === c.key ? colors.textInverse : colors.textPrimary }]}>
                {c.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <CustomInput label="Amount (₹)" required value={amount} onChangeText={setAmount} keyboardType="numeric" />
        <View style={styles.chipWrap}>
          {(
            [
              { key: 'cash', label: 'Cash' },
              { key: 'upi', label: 'UPI' },
              { key: 'bank_transfer', label: 'Bank Transfer' },
            ] as const
          ).map(m => (
            <TouchableOpacity
              key={m.key}
              onPress={() => setPaymentMode(m.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: paymentMode === m.key ? colors.primary : colors.background,
                  borderColor: paymentMode === m.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.chipText,
                  {
                    color:
                      paymentMode === m.key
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
        <CustomInput label="Description" multiline value={description} onChangeText={setDescription} />
      </CustomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  addBtnText: { ...typography.caption, color: '#FFFFFF', fontWeight: '700' },
  listContent: { paddingTop: spacing.lg, gap: spacing.md },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.subtitle },
  meta: { ...typography.caption },
  rightCol: { alignItems: 'flex-end', gap: 4 },
  amount: { ...typography.h3, fontWeight: '700' },
  label: { ...typography.caption, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 3, borderRadius: radius.pill, borderWidth: 1, flexShrink: 0 },
  chipText: { ...typography.micro, flexShrink: 0 },
});
