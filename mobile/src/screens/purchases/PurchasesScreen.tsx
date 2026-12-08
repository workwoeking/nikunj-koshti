import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Plus, ShoppingBag } from 'lucide-react-native';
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
import { formatDateISO, formatDisplayDate, formatINR } from '../../utils/formatters';
import { useResponsiveLayout } from '../../utils/responsive';

export function PurchasesScreen() {
  const { colors } = useAppTheme();
  const layout = useResponsiveLayout();
  const navigation = useNavigation();
  const { purchases, suppliers, products, createPurchase } = useBusinessStore();

  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [gstRate, setGstRate] = useState('18');
  const [paidAmount, setPaidAmount] = useState('0');
  const [notes, setNotes] = useState('');

  const handleSave = async () => {
    if (!supplierId || !productId) {
      Alert.alert(
        'Required',
        'Please add & select a supplier and a product first.',
      );
      return;
    }
    const res = await createPurchase({
      supplierId,
      purchaseInvoiceNumber: invoiceNo || `PUR-${Date.now().toString().slice(-4)}`,
      purchaseDate: formatDateISO(),
      items: [
        {
          productId,
          quantity: Math.max(1, Number(qty) || 1),
          unitPrice: Number(unitPrice) || 0,
          discountAmount: 0,
          gstRate: Number(gstRate) || 0,
        },
      ],
      paidAmount: Number(paidAmount) || 0,
      paymentMode: 'bank_transfer',
      notes,
    });
    if (!res.ok) {
      Alert.alert('Purchase Failed', res.error ?? 'Error recording purchase.');
      return;
    }
    setInvoiceNo('');
    setQty('1');
    setUnitPrice('');
    setPaidAmount('0');
    setNotes('');
    setOpen(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Purchases"
        subtitle="Auto-increases stock on save"
        onBack={() => navigation.goBack()}
        rightAccessory={
          <TouchableOpacity
            onPress={() => setOpen(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>New</Text>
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
        {purchases.length === 0 ? (
          <EmptyState
            title="No Purchases Recorded"
            description="Record supplier stock purchases to automatically update product inventory and vendor payables."
            icon={<ShoppingBag size={26} color={colors.primary} />}
            actionLabel="Record Purchase"
            onAction={() => setOpen(true)}
          />
        ) : (
          purchases.map(p => (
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
                    {p.purchaseInvoiceNumber} • {p.supplierName}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {formatDisplayDate(p.purchaseDate)} • {p.items.length} item(s)
                  </Text>
                </View>
                <StatusBadge
                  label={p.paymentStatus.toUpperCase()}
                  variant={
                    p.paymentStatus === 'paid'
                      ? 'success'
                      : p.paymentStatus === 'partial'
                      ? 'warning'
                      : 'danger'
                  }
                />
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  Paid: {formatINR(p.paidAmount)} | Due: {formatINR(p.dueAmount)}
                </Text>
                <Text style={[styles.amount, { color: colors.primary }]}>
                  {formatINR(p.totalAmount)}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <CustomModal
        visible={open}
        onClose={() => setOpen(false)}
        title="New Stock Purchase"
        footer={<PrimaryButton title="Finalize Purchase & Add Stock" onPress={handleSave} />}
      >
        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Select Supplier
        </Text>
        {suppliers.length === 0 ? (
          <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
            No suppliers added yet — add a vendor in Suppliers first.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {suppliers.map(s => (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSupplierId(s.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      supplierId === s.id ? colors.primary : colors.background,
                    borderColor:
                      supplierId === s.id ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.chipText,
                    {
                      color:
                        supplierId === s.id
                          ? colors.textInverse
                          : colors.textPrimary,
                    },
                  ]}
                >
                  {s.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Select Product
        </Text>
        {products.length === 0 ? (
          <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
            No items in Menu yet — create items in Menu first.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {products.map(p => (
              <TouchableOpacity
                key={p.id}
                onPress={() => {
                  setProductId(p.id);
                  setUnitPrice(String(p.purchasePrice));
                  setGstRate(String(p.gstRate));
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      productId === p.id ? colors.primary : colors.background,
                    borderColor:
                      productId === p.id ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.chipText,
                    {
                      color:
                        productId === p.id
                          ? colors.textInverse
                          : colors.textPrimary,
                    },
                  ]}
                >
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <CustomInput label="Supplier Invoice Number" value={invoiceNo} onChangeText={setInvoiceNo} placeholder="SUP-INV-204" />
        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput label="Quantity" value={qty} onChangeText={setQty} keyboardType="numeric" />
          </View>
          <View style={styles.flex}>
            <CustomInput label="Purchase Price (₹)" value={unitPrice} onChangeText={setUnitPrice} keyboardType="numeric" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput label="GST (%)" value={gstRate} onChangeText={setGstRate} keyboardType="numeric" />
          </View>
          <View style={styles.flex}>
            <CustomInput label="Amount Paid (₹)" value={paidAmount} onChangeText={setPaidAmount} keyboardType="numeric" />
          </View>
        </View>
        <CustomInput label="Notes" value={notes} onChangeText={setNotes} />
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
  listContent: { paddingTop: spacing.lg, gap: spacing.md },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.subtitle },
  meta: { ...typography.caption },
  amount: { ...typography.h3, fontWeight: '700' },
  label: { ...typography.caption, fontWeight: '700' },
  emptyHint: { ...typography.caption, fontStyle: 'italic' },
  chipRow: { flexDirection: 'row', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 3, borderRadius: radius.pill, borderWidth: 1, flexShrink: 0 },
  chipText: { ...typography.micro, flexShrink: 0 },
  row: { flexDirection: 'row', gap: spacing.md },
});
