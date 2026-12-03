import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import {
  Ban,
  Plus,
  Printer,
  Share2,
  Trash2,
  Wrench,
} from 'lucide-react-native';
import {
  CustomHeader,
  CustomInput,
  CustomModal,
  EmptyState,
  InvoiceCard,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
  StatusBadge,
} from '../../components/ui';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, shadows, spacing, typography } from '../../theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { useBusinessStore } from '../../store/useBusinessStore';
import type {
  InvoiceType,
  PaymentMode,
  SaleInvoice,
} from '../../types/models';
import {
  calculateInvoiceTotals,
  type BillLineInput,
} from '../../utils/billingCalculations';
import { formatDisplayDate, formatINR, generateUuid } from '../../utils/formatters';
import {
  buildA4InvoiceHtml,
  buildThermalReceiptText,
} from '../../services/invoiceTemplates';
import {
  printThermalText,
  sharePrintableDocument,
} from '../../services/bluetoothPrinter';
import type { MainTabParamList } from '../../navigation/types';

const PAYMENT_MODES: Array<{ key: PaymentMode; label: string }> = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'bank_transfer', label: 'Bank' },
  { key: 'credit', label: 'Credit' },
  { key: 'partial', label: 'Partial' },
];

export function BillingScreen() {
  const { colors } = useAppTheme();
  const route = useRoute<RouteProp<MainTabParamList, 'Billing'>>();
  const { business } = useAuthStore();
  const {
    sales,
    products,
    customers,
    repairs,
    settings,
    finalizeSale,
    cancelSale,
    recordPayment,
  } = useBusinessStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [newBillOpen, setNewBillOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SaleInvoice | null>(
    null,
  );

  // New Bill form state
  const [selectedCustomerId, setSelectedCustomerId] = useState<
    string | undefined
  >(undefined);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>(
    settings.defaultInvoiceType,
  );
  const [isInterstate, setIsInterstate] = useState(false);
  const [items, setItems] = useState<BillLineInput[]>([]);
  const [invoiceDiscount, setInvoiceDiscount] = useState('0');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [notes, setNotes] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [serviceDesc, setServiceDesc] = useState('');
  const [servicePrice, setServicePrice] = useState('');
  const [billError, setBillError] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  useEffect(() => {
    if (route.params?.openNewBill) {
      setNewBillOpen(true);
    }
  }, [route.params?.openNewBill]);

  const filteredSales = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sales.filter(inv => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'cancelled' && inv.status !== 'cancelled' && inv.status !== 'refunded') {
          return false;
        }
        if (
          statusFilter !== 'cancelled' &&
          (inv.status !== 'finalized' || inv.paymentStatus !== statusFilter)
        ) {
          return false;
        }
      }
      if (!q) {
        return true;
      }
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerMobile.includes(q)
      );
    });
  }, [sales, query, statusFilter]);

  const calc = useMemo(() => {
    const receivedNum =
      amountReceived.trim() === ''
        ? paymentMode === 'credit'
          ? 0
          : Number.MAX_SAFE_INTEGER
        : Number(amountReceived) || 0;

    return calculateInvoiceTotals({
      items,
      invoiceType,
      isInterstate,
      invoiceDiscount: Number(invoiceDiscount) || 0,
      additionalCharges: Number(additionalCharges) || 0,
      amountReceived: receivedNum,
    });
  }, [
    items,
    invoiceType,
    isInterstate,
    invoiceDiscount,
    additionalCharges,
    amountReceived,
    paymentMode,
  ]);

  const matchingProducts = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return products
      .filter(p => p.isActive)
      .filter(p =>
        !q
          ? true
          : p.name.toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [products, itemSearch]);

  const readyRepairs = useMemo(
    () =>
      repairs.filter(
        r => r.status === 'ready' || r.status === 'in_repair',
      ),
    [repairs],
  );

  const addProductLine = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) {
      return;
    }
    setItems(prev => {
      const existing = prev.find(
        i => i.itemType === 'product' && i.productId === productId,
      );
      if (existing) {
        return prev.map(i =>
          i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [
        ...prev,
        {
          id: generateUuid(),
          itemType: 'product',
          productId: product.id,
          description: product.name,
          hsnSacCode: product.hsnCode,
          quantity: 1,
          unitPrice: product.sellingPrice,
          costPrice: product.purchasePrice,
          discountAmount: 0,
          gstRate: product.gstRate,
        },
      ];
    });
  };

  const addCustomServiceLine = () => {
    const price = Number(servicePrice) || 0;
    if (!serviceDesc.trim() || price <= 0) {
      Alert.alert('Invalid Service', 'Enter service description and price.');
      return;
    }
    setItems(prev => [
      ...prev,
      {
        id: generateUuid(),
        itemType: 'service',
        description: serviceDesc.trim(),
        hsnSacCode: '998716',
        quantity: 1,
        unitPrice: price,
        costPrice: 0,
        discountAmount: 0,
        gstRate: settings.defaultGstRate,
      },
    ]);
    setServiceDesc('');
    setServicePrice('');
  };

  const addRepairJobToBill = (jobId: string) => {
    const job = repairs.find(r => r.id === jobId);
    if (!job) {
      return;
    }
    if (items.some(i => i.repairJobId === job.id)) {
      return;
    }
    setItems(prev => [
      ...prev,
      {
        id: generateUuid(),
        itemType: 'repair',
        repairJobId: job.id,
        description: `Repair ${job.jobNumber} (${job.printerBrand} ${job.printerModel})`,
        hsnSacCode: '998716',
        quantity: 1,
        unitPrice: job.remainingPayment > 0 ? job.remainingPayment : job.finalCost,
        costPrice: 0,
        discountAmount: 0,
        gstRate: settings.defaultGstRate,
      },
    ]);
    if (!selectedCustomerId && job.customerName) {
      setSelectedCustomerId(job.customerId);
      setCustomerName(job.customerName);
      setCustomerMobile(job.customerMobile);
    }
  };

  const resetBillForm = () => {
    setSelectedCustomerId(undefined);
    setCustomerName('Walk-in Customer');
    setCustomerMobile('');
    setCustomerGstin('');
    setInvoiceType(settings.defaultInvoiceType);
    setIsInterstate(false);
    setItems([]);
    setInvoiceDiscount('0');
    setAdditionalCharges('0');
    setPaymentMode('cash');
    setAmountReceived('');
    setNotes('');
    setBillError(null);
  };

  const handleFinalize = async () => {
    setBillError(null);
    const res = await finalizeSale({
      customerId: selectedCustomerId,
      customerName,
      customerMobile,
      customerGstin,
      businessGstin: business?.gstin ?? '',
      invoiceType,
      isInterstate,
      items,
      invoiceDiscount: Number(invoiceDiscount) || 0,
      additionalCharges: Number(additionalCharges) || 0,
      amountReceived:
        amountReceived.trim() === ''
          ? paymentMode === 'credit'
            ? 0
            : calc.grandTotal
          : Number(amountReceived) || 0,
      paymentMode,
      notes,
      terms: settings.termsAndConditions,
    });

    if (!res.ok) {
      setBillError(res.error ?? 'Could not finalize invoice.');
      return;
    }

    resetBillForm();
    setNewBillOpen(false);
    if (res.invoice) {
      setSelectedInvoice(res.invoice);
    }
  };

  const handleShareThermal = async (inv: SaleInvoice) => {
    if (!business) {
      return;
    }
    const text = buildThermalReceiptText(
      inv,
      business,
      settings,
      settings.printerPaperSize === '58mm' ? '58mm' : '80mm',
    );
    await sharePrintableDocument(`Receipt ${inv.invoiceNumber}`, text);
  };

  const handleThermalPrint = async (inv: SaleInvoice) => {
    if (!business) {
      return;
    }
    const text = buildThermalReceiptText(
      inv,
      business,
      settings,
      settings.printerPaperSize === '58mm' ? '58mm' : '80mm',
    );
    const res = await printThermalText(settings.bluetoothPrinterAddress, text);
    if (!res.ok) {
      Alert.alert('Thermal Printer', res.error ?? 'Printing failed.');
      return;
    }
    Alert.alert('Printed', `Invoice ${inv.invoiceNumber} sent to printer.`);
  };

  const handleShareA4 = async (inv: SaleInvoice) => {
    if (!business) {
      return;
    }
    const html = buildA4InvoiceHtml(inv, business, settings);
    await sharePrintableDocument(`A4 Tax Invoice ${inv.invoiceNumber}`, html);
  };

  const handleCollectDue = async (inv: SaleInvoice) => {
    if (inv.balanceDue <= 0) {
      return;
    }
    await recordPayment({
      partyType: 'customer',
      partyId: inv.customerId,
      partyName: inv.customerName,
      saleId: inv.id,
      amount: inv.balanceDue,
      paymentMode: 'upi',
      referenceNote: `Balance settlement for ${inv.invoiceNumber}`,
    });
    const updated = useBusinessStore
      .getState()
      .sales.find(s => s.id === inv.id);
    setSelectedInvoice(updated ?? null);
  };

  const handleConfirmCancel = async () => {
    if (!selectedInvoice) {
      return;
    }
    const res = await cancelSale(
      selectedInvoice.id,
      cancelReason || 'Cancelled by owner',
      selectedInvoice.amountReceived,
    );
    if (!res.ok) {
      Alert.alert('Cancel Failed', res.error ?? 'Error cancelling invoice');
      return;
    }
    setCancelReason('');
    setCancelModalOpen(false);
    const updated = useBusinessStore
      .getState()
      .sales.find(s => s.id === selectedInvoice.id);
    setSelectedInvoice(updated ?? null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <CustomHeader
        title="Sales & POS Billing"
        subtitle={`${sales.length} total invoice(s)`}
        rightAccessory={
          <TouchableOpacity
            onPress={() => {
              resetBillForm();
              setNewBillOpen(true);
            }}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>New Bill</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.controls}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search invoice no, customer, mobile..."
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {['all', 'paid', 'partial', 'unpaid', 'cancelled'].map(key => {
            const active = statusFilter === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setStatusFilter(key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.textInverse : colors.textSecondary },
                  ]}
                >
                  {key.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {filteredSales.length === 0 ? (
          <EmptyState
            title="No Invoices Found"
            description="Generate GST or Non-GST invoices with products and repair services combined."
            actionLabel="Create New Bill"
            onAction={() => {
              resetBillForm();
              setNewBillOpen(true);
            }}
          />
        ) : (
          filteredSales.map(inv => (
            <InvoiceCard
              key={inv.id}
              invoice={inv}
              onPress={() => setSelectedInvoice(inv)}
            />
          ))
        )}
      </ScrollView>

      {/* New Bill POS Modal */}
      <CustomModal
        visible={newBillOpen}
        onClose={() => setNewBillOpen(false)}
        title="New POS Invoice"
        subtitle={`Next Invoice: ${settings.invoicePrefix}${String(settings.nextInvoiceNumber).padStart(4, '0')}`}
        footer={
          <PrimaryButton
            title={`Finalize Bill • ${formatINR(calc.grandTotal)}`}
            onPress={handleFinalize}
          />
        }
      >
        {billError ? (
          <View style={[styles.errBox, { backgroundColor: colors.dangerSoft }]}>
            <Text style={[styles.errText, { color: colors.danger }]}>
              {billError}
            </Text>
          </View>
        ) : null}

        {/* Invoice Type & GST Mode */}
        <View style={styles.toggleRow}>
          {(['gst', 'non_gst'] as InvoiceType[]).map(t => (
            <TouchableOpacity
              key={t}
              onPress={() => setInvoiceType(t)}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor:
                    invoiceType === t ? colors.primary : colors.background,
                  borderColor:
                    invoiceType === t ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  {
                    color: invoiceType === t ? colors.textInverse : colors.textPrimary,
                  },
                ]}
              >
                {t === 'gst' ? 'GST Invoice' : 'Non-GST Bill'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {invoiceType === 'gst' ? (
          <View style={styles.toggleRow}>
            <TouchableOpacity
              onPress={() => setIsInterstate(false)}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor: !isInterstate
                    ? colors.primarySoft
                    : colors.background,
                  borderColor: !isInterstate ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.toggleText, { color: colors.primary }]}>
                CGST + SGST
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setIsInterstate(true)}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor: isInterstate
                    ? colors.primarySoft
                    : colors.background,
                  borderColor: isInterstate ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.toggleText, { color: colors.primary }]}>
                IGST (Inter-State)
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Quick Customer Picker */}
        {customers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {customers
              .filter(c => !c.isArchived)
              .slice(0, 8)
              .map(c => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => {
                    setSelectedCustomerId(c.id);
                    setCustomerName(c.name);
                    setCustomerMobile(c.mobile);
                    setCustomerGstin(c.gstin);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        selectedCustomerId === c.id
                          ? colors.primarySoft
                          : colors.background,
                      borderColor:
                        selectedCustomerId === c.id
                          ? colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color:
                          selectedCustomerId === c.id
                            ? colors.primary
                            : colors.textPrimary,
                      },
                    ]}
                  >
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
          </ScrollView>
        ) : null}

        <CustomInput
          label="Customer Name"
          required
          value={customerName}
          onChangeText={setCustomerName}
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Mobile"
              value={customerMobile}
              onChangeText={setCustomerMobile}
              keyboardType="phone-pad"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Customer GSTIN"
              value={customerGstin}
              onChangeText={setCustomerGstin}
              autoCapitalize="characters"
            />
          </View>
        </View>

        {/* Add Product from Inventory */}
        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Add Products (Search Name / SKU / Barcode)
        </Text>
        <SearchBar
          value={itemSearch}
          onChangeText={setItemSearch}
          placeholder="Search stock or barcode..."
        />
        <View style={styles.pickerList}>
          {matchingProducts.map(p => (
            <TouchableOpacity
              key={p.id}
              onPress={() => addProductLine(p.id)}
              style={[
                styles.pickRow,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.flex}>
                <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                  {p.name}
                </Text>
                <Text style={[styles.pickMeta, { color: colors.textSecondary }]}>
                  {formatINR(p.sellingPrice)} • Stock: {p.currentStock} • GST{' '}
                  {p.gstRate}%
                </Text>
              </View>
              <Plus size={18} color={colors.primary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Add Repair Job or Service */}
        {readyRepairs.length > 0 ? (
          <View style={styles.sectionGap}>
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Attach Active/Ready Repair Job
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {readyRepairs.map(job => (
                <TouchableOpacity
                  key={job.id}
                  onPress={() => addRepairJobToBill(job.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: colors.purpleSoft,
                      borderColor: colors.purple,
                    },
                  ]}
                >
                  <Wrench size={12} color={colors.purple} />
                  <Text style={[styles.chipText, { color: colors.purple }]}>
                    {job.jobNumber} • {formatINR(job.remainingPayment || job.finalCost)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={styles.flexWide}>
            <CustomInput
              label="Add Service / Labor"
              value={serviceDesc}
              onChangeText={setServiceDesc}
              placeholder="Head cleaning / AMC"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Price (₹)"
              value={servicePrice}
              onChangeText={setServicePrice}
              keyboardType="numeric"
              placeholder="500"
            />
          </View>
        </View>
        <SecondaryButton
          title="+ Add Service to Bill"
          onPress={addCustomServiceLine}
        />

        {/* Cart Items */}
        {items.length > 0 ? (
          <View style={styles.cartBox}>
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Bill Items ({items.length})
            </Text>
            {calc.items.map(line => (
              <View
                key={line.id}
                style={[
                  styles.cartRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                    {line.description}
                  </Text>
                  <Text
                    style={[styles.pickMeta, { color: colors.textSecondary }]}
                  >
                    {line.quantity} × {formatINR(line.unitPrice)} • GST{' '}
                    {line.gstRate}% = {formatINR(line.lineTotal)}
                  </Text>
                </View>
                <View style={styles.qtyActions}>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(prev =>
                        prev
                          .map(i =>
                            i.id === line.id
                              ? { ...i, quantity: i.quantity - 1 }
                              : i,
                          )
                          .filter(i => i.quantity > 0),
                      )
                    }
                    style={[styles.qtyBtn, { borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.textPrimary }}>-</Text>
                  </TouchableOpacity>
                  <Text style={[styles.qtyText, { color: colors.textPrimary }]}>
                    {line.quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(prev =>
                        prev.map(i =>
                          i.id === line.id
                            ? { ...i, quantity: i.quantity + 1 }
                            : i,
                        ),
                      )
                    }
                    style={[styles.qtyBtn, { borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.textPrimary }}>+</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      setItems(prev => prev.filter(i => i.id !== line.id))
                    }
                  >
                    <Trash2 size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* Discounts, Charges & Payment */}
        <View style={styles.row}>
          <View style={styles.flex}>
            <CustomInput
              label="Invoice Discount (₹)"
              value={invoiceDiscount}
              onChangeText={setInvoiceDiscount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.flex}>
            <CustomInput
              label="Additional Charges (₹)"
              value={additionalCharges}
              onChangeText={setAdditionalCharges}
              keyboardType="numeric"
            />
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
          Payment Mode
        </Text>
        <View style={styles.modeRow}>
          {PAYMENT_MODES.map(m => (
            <TouchableOpacity
              key={m.key}
              onPress={() => {
                setPaymentMode(m.key);
                if (m.key === 'credit') {
                  setAmountReceived('0');
                }
              }}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    paymentMode === m.key ? colors.primary : colors.background,
                  borderColor:
                    paymentMode === m.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: paymentMode === m.key ? colors.textInverse : colors.textPrimary,
                  },
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <CustomInput
          label="Amount Received (leave blank for full payment)"
          value={amountReceived}
          onChangeText={setAmountReceived}
          keyboardType="numeric"
          placeholder={String(calc.grandTotal)}
        />

        <CustomInput
          label="Invoice Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional delivery or warranty notes"
        />

        {/* Calculation Summary Box */}
        <View
          style={[
            styles.summaryBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <SummaryLine label="Subtotal" value={formatINR(calc.subtotal)} />
          <SummaryLine
            label="Discount"
            value={`-${formatINR(calc.itemDiscountTotal + calc.invoiceDiscount)}`}
          />
          <SummaryLine
            label="Taxable Amount"
            value={formatINR(calc.taxableAmount)}
          />
          {invoiceType === 'gst' ? (
            isInterstate ? (
              <SummaryLine label="IGST" value={formatINR(calc.igstAmount)} />
            ) : (
              <>
                <SummaryLine label="CGST" value={formatINR(calc.cgstAmount)} />
                <SummaryLine label="SGST" value={formatINR(calc.sgstAmount)} />
              </>
            )
          ) : null}
          {calc.additionalCharges > 0 ? (
            <SummaryLine
              label="Additional Charges"
              value={formatINR(calc.additionalCharges)}
            />
          ) : null}
          <SummaryLine
            label="Grand Total"
            value={formatINR(calc.grandTotal)}
            bold
          />
          <SummaryLine
            label="Balance Due"
            value={formatINR(calc.balanceDue)}
            highlightDanger={calc.balanceDue > 0}
          />
        </View>
      </CustomModal>

      {/* Invoice Detail Modal */}
      <CustomModal
        visible={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice?.invoiceNumber ?? 'Invoice'}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.customerName} • ${formatDisplayDate(selectedInvoice.saleDate)}`
            : undefined
        }
      >
        {selectedInvoice ? (
          <View style={styles.detailWrap}>
            <View style={styles.detailBadges}>
              <StatusBadge
                label={selectedInvoice.status.toUpperCase()}
                variant={
                  selectedInvoice.status === 'finalized' ? 'success' : 'danger'
                }
              />
              <StatusBadge
                label={selectedInvoice.invoiceType === 'gst' ? 'GST Invoice' : 'Non-GST'}
                variant="primary"
              />
              <StatusBadge
                label={selectedInvoice.paymentMode.toUpperCase()}
                variant="neutral"
              />
            </View>

            {selectedInvoice.items.map(line => (
              <View
                key={line.id}
                style={[
                  styles.detailItem,
                  { borderBottomColor: colors.borderSubtle },
                ]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                    {line.description}
                  </Text>
                  <Text
                    style={[styles.pickMeta, { color: colors.textSecondary }]}
                  >
                    Qty {line.quantity} × {formatINR(line.unitPrice)} (GST{' '}
                    {line.gstRate}%)
                  </Text>
                </View>
                <Text style={[styles.pickName, { color: colors.textPrimary }]}>
                  {formatINR(line.lineTotal)}
                </Text>
              </View>
            ))}

            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <SummaryLine
                label="Taxable Amount"
                value={formatINR(selectedInvoice.taxableAmount)}
              />
              <SummaryLine
                label="Total Tax"
                value={formatINR(selectedInvoice.totalTax)}
              />
              <SummaryLine
                label="Grand Total"
                value={formatINR(selectedInvoice.grandTotal)}
                bold
              />
              <SummaryLine
                label="Amount Received"
                value={formatINR(selectedInvoice.amountReceived)}
              />
              <SummaryLine
                label="Balance Due"
                value={formatINR(selectedInvoice.balanceDue)}
                highlightDanger={selectedInvoice.balanceDue > 0}
              />
            </View>

            <View style={styles.actionStack}>
              <PrimaryButton
                title="Print Thermal Receipt (80mm/58mm)"
                leftIcon={<Printer size={17} color="#FFFFFF" />}
                onPress={() => handleThermalPrint(selectedInvoice)}
              />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SecondaryButton
                    title="Share Receipt"
                    leftIcon={<Share2 size={16} color={colors.primary} />}
                    onPress={() => handleShareThermal(selectedInvoice)}
                  />
                </View>
                <View style={styles.flex}>
                  <SecondaryButton
                    title="Share A4 HTML"
                    onPress={() => handleShareA4(selectedInvoice)}
                  />
                </View>
              </View>

              {selectedInvoice.status === 'finalized' &&
              selectedInvoice.balanceDue > 0 ? (
                <PrimaryButton
                  title={`Collect Remaining ${formatINR(selectedInvoice.balanceDue)}`}
                  variant="success"
                  onPress={() => handleCollectDue(selectedInvoice)}
                />
              ) : null}

              {selectedInvoice.status === 'finalized' ? (
                <SecondaryButton
                  title="Cancel / Refund Invoice"
                  tone="danger"
                  leftIcon={<Ban size={16} color={colors.danger} />}
                  onPress={() => setCancelModalOpen(true)}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </CustomModal>

      {/* Authorized Cancel / Refund Confirmation */}
      <CustomModal
        visible={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel & Restore Stock"
        subtitle="Finalized invoices remain immutable and are reversed via cancellation."
        variant="dialog"
        footer={
          <PrimaryButton
            title="Confirm Cancellation"
            variant="danger"
            onPress={handleConfirmCancel}
          />
        }
      >
        <CustomInput
          label="Cancellation / Refund Reason"
          required
          value={cancelReason}
          onChangeText={setCancelReason}
          placeholder="Customer returned printer / billing error"
        />
      </CustomModal>
    </View>
  );
}

function SummaryLine({
  label,
  value,
  bold,
  highlightDanger,
}: {
  label: string;
  value: string;
  bold?: boolean;
  highlightDanger?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.sumRow}>
      <Text
        style={[
          bold ? styles.sumBold : styles.sumText,
          { color: bold ? colors.textPrimary : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          bold ? styles.sumBold : styles.sumText,
          {
            color: highlightDanger
              ? colors.danger
              : bold
              ? colors.primary
              : colors.textPrimary,
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  flexWide: { flex: 1.6 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  addBtnText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  controls: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: {
    ...typography.micro,
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  errBox: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
  errText: { ...typography.caption },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  toggleText: {
    ...typography.caption,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
  },
  sectionGap: {
    gap: spacing.xs,
  },
  pickerList: {
    gap: spacing.xs,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  pickName: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  pickMeta: {
    ...typography.caption,
  },
  cartBox: {
    gap: spacing.sm,
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.sm,
  },
  qtyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    ...typography.bodyMedium,
    minWidth: 18,
    textAlign: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  summaryBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sumText: {
    ...typography.body,
  },
  sumBold: {
    ...typography.subtitle,
    fontWeight: '700',
  },
  detailWrap: {
    gap: spacing.md,
  },
  detailBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  actionStack: {
    gap: spacing.sm,
    ...shadows.card,
  },
});
